import { Router } from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { atomic, one, many, type Database, type UserRow } from "../db/database.ts";
import { ApiError, requireRole } from "../middleware/auth.ts";
import {
  patientInClinic,
  audit,
  notification,
  idValue,
  stamp,
} from "../services/operations.ts";
import {
  SupabaseDocumentStorage,
  actualMime,
  validateFileName,
  type DocumentStorage,
} from "../services/document-storage.ts";
import { clinicDayKey } from "../../src/domain/clinic-date.js";

type Notify = (event: string) => void;

export function operationsRoutes(
  db: Database,
  notify: Notify,
  storage: DocumentStorage = new SupabaseDocumentStorage(),
) {
  const r = Router(),
    user = (res: import("express").Response) => res.locals["user"] as UserRow,
    scope = (req: import("express").Request) => idValue.parse(req.query["clinicId"] ?? "northstar"),
    id = (req: import("express").Request) => idValue.parse(req.params["id"]);
  const send = (res: import("express").Response, data: unknown, status = 200) => {
    notify("operations:updated");
    res.status(status).json({ success: true, data });
  };

  r.get("/patient/appointments", requireRole(db, "patient"), async (_req, res) => {
    const rows = await many<Record<string, unknown>>(
      db,
      `SELECT a.*,
              CASE WHEN a.status='completed' THEN 'completed' ELSE COALESCE(w.status,a.status) END status,
              c.name clinic_name,
              COALESCE(NULLIF(TRIM(ctx.patient_name),''),'') booked_patient_name
       FROM appointments a
       JOIN clinics c ON c.id=a.clinic_id
       LEFT JOIN appointment_workflow w ON w.appointment_id=a.id
       LEFT JOIN appointment_context ctx ON ctx.appointment_id=a.id
       WHERE a.patient_id=?
       ORDER BY
         CASE WHEN (CASE WHEN a.status='completed' THEN 'completed' ELSE COALESCE(w.status,a.status) END) IN ('scheduled','confirmed','checked_in') AND substr(a.scheduled_at,1,10)>=? THEN 0 ELSE 1 END ASC,
         CASE WHEN (CASE WHEN a.status='completed' THEN 'completed' ELSE COALESCE(w.status,a.status) END) IN ('scheduled','confirmed','checked_in') AND substr(a.scheduled_at,1,10)>=? THEN a.scheduled_at ELSE '' END ASC,
         a.scheduled_at DESC
       LIMIT 200`,
      user(res).id,
      clinicDayKey(),
      clinicDayKey(),
    );
    res.json({
      success: true,
      data: rows.map((a) => ({
        id: a["id"],
        token: null,
        clinicId: a["clinic_id"],
        clinicName: a["clinic_name"],
        patientId: a["patient_id"],
        patientName: String(a["booked_patient_name"] || user(res).full_name),
        scheduledAt: a["scheduled_at"],
        status: a["status"],
        reason: a["reason"],
      })),
    });
  });

  const docColumns =
    "d.id,d.patient_id,d.clinic_id,d.visit_id,d.document_type,d.title,d.description,d.original_filename,d.mime_type,d.file_size,d.patient_visible,d.created_at,c.name clinic_name";
  async function document(u: UserRow, docId: string, write = false) {
    const d = await one<Record<string, unknown>>(
      db,
      "SELECT * FROM patient_documents WHERE id=?",
      docId,
    );
    if (!d) throw new ApiError(404, "NOT_FOUND", "Document not found.");
    if (u.role === "patient") {
      if (
        write ||
        d["patient_id"] !== u.id ||
        d["status"] !== "ready" ||
        Number(d["patient_visible"]) !== 1
      )
        throw new ApiError(404, "NOT_FOUND", "Document not found.");
    } else if (u.role !== "admin") {
      throw new ApiError(403, "FORBIDDEN", "Admin access required.");
    }
    return d;
  }

  r.get("/documents", requireRole(db), async (req, res) => {
    const u = user(res),
      clinic = scope(req),
      patient = req.query["patientId"] ? idValue.parse(req.query["patientId"]) : null,
      visit = req.query["visitId"] ? idValue.parse(req.query["visitId"]) : null;
    let where = "d.status='ready'",
      args: string[] = [];
    if (u.role === "patient") {
      where += " AND d.patient_id=? AND d.patient_visible=1";
      args.push(u.id);
    } else if (u.role !== "admin") {
      throw new ApiError(403, "FORBIDDEN", "Admin access required.");
    } else if (clinic !== "all") {
      where += " AND d.clinic_id=?";
      args.push(clinic);
    }
    if (patient) {
      where += " AND d.patient_id=?";
      args.push(patient);
    }
    if (visit) {
      where += " AND d.visit_id=?";
      args.push(visit);
    }
    res.json({
      success: true,
      data: await many(
        db,
        "SELECT " +
          docColumns +
          " FROM patient_documents d JOIN clinics c ON c.id=d.clinic_id WHERE " +
          where +
          " ORDER BY d.created_at DESC LIMIT 200",
        ...args,
      ),
    });
  });

  r.post("/documents/upload", requireRole(db, "admin"), async (req, res) => {
    const u = user(res),
      c = z
        .object({
          patientId: idValue,
          clinicId: idValue,
          visitId: idValue.nullable(),
          documentType: z.enum([
            "lab_report",
            "imaging_report",
            "referral",
            "medical_document",
            "other",
          ]),
          title: z.string().trim().min(1).max(160),
          description: z.string().trim().max(1000),
          filename: z.string().trim().min(1).max(200),
          mimeType: z.enum(["application/pdf", "image/jpeg", "image/png"]),
          fileSize: z.number().int().min(1).max(10485760),
          uploadKey: z.string().uuid().optional(),
        })
        .strict()
        .parse(req.body);
    validateFileName(c.filename, c.mimeType);
    await patientInClinic(db, u, c.patientId, c.clinicId);
    if (
      c.visitId &&
      !(await one(
        db,
        "SELECT id FROM encounters WHERE id=? AND clinic_id=? AND patient_id=?",
        c.visitId,
        c.clinicId,
        c.patientId,
      ))
    )
      throw new ApiError(400, "INVALID_VISIT", "Choose a matching visit.");
    const uid = c.uploadKey ?? randomUUID();
    const prepared = await atomic(db, async () => {
      const previous = await one<Record<string, unknown>>(
        db,
        "SELECT * FROM patient_documents WHERE id=?",
        uid,
      );
      if (previous) {
        if (
          previous["uploaded_by"] !== u.id ||
          previous["patient_id"] !== c.patientId ||
          previous["clinic_id"] !== c.clinicId ||
          previous["visit_id"] !== c.visitId ||
          previous["mime_type"] !== c.mimeType ||
          Number(previous["file_size"]) !== c.fileSize ||
          previous["original_filename"] !== c.filename
        )
          throw new ApiError(409, "UPLOAD_CONFLICT", "Start a new file selection.");
        return { path: String(previous["storage_path"]), ready: previous["status"] === "ready" };
      }
      const path = c.clinicId + "/" + c.patientId + "/" + uid + "/" + randomUUID();
      await db
        .prepare(
          "INSERT INTO patient_documents(id,patient_id,clinic_id,visit_id,uploaded_by,document_type,title,description,storage_path,original_filename,mime_type,file_size,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        )
        .run(
          uid,
          c.patientId,
          c.clinicId,
          c.visitId,
          u.id,
          c.documentType,
          c.title,
          c.description,
          path,
          c.filename,
          c.mimeType,
          c.fileSize,
          stamp(),
          stamp(),
        );
      return { path, ready: false };
    });
    if (prepared.ready) return send(res, { id: uid, ready: true }, 201);
    try {
      send(res, { id: uid, url: await storage.uploadUrl(prepared.path) }, 201);
    } catch (e) {
      await db.prepare("DELETE FROM patient_documents WHERE id=? AND status='pending'").run(uid);
      throw e;
    }
  });

  r.post("/documents/:id/complete", requireRole(db, "admin"), async (req, res) => {
    z.object({}).strict().parse(req.body);
    const u = user(res),
      d = await document(u, id(req), true);
    if (d["status"] === "ready") return send(res, { id: id(req) });
    if (d["uploaded_by"] !== u.id && u.role !== "admin")
      throw new ApiError(403, "FORBIDDEN", "Only the uploader can finish this upload.");
    try {
      const data = await storage.read(String(d["storage_path"]));
      if (
        data.length !== Number(d["file_size"]) ||
        data.length > 10485760 ||
        actualMime(data) !== d["mime_type"]
      )
        throw new ApiError(400, "INVALID_FILE", "File content or size does not match the upload.");
    } catch (e) {
      await storage.remove(String(d["storage_path"]));
      await db
        .prepare("DELETE FROM patient_documents WHERE id=? AND status='pending'")
        .run(id(req));
      throw e;
    }
    await atomic(db, async () => {
      await db
        .prepare("UPDATE patient_documents SET status='ready',updated_at=? WHERE id=?")
        .run(stamp(), id(req));
      await audit(db, u.id, "document.uploaded", "document", id(req), String(d["clinic_id"]));
    });
    send(res, { id: id(req) });
  });

  r.put("/documents/:id/release", requireRole(db, "admin"), async (req, res) => {
    const c = z.object({ patientVisible: z.boolean() }).strict().parse(req.body),
      d = await document(user(res), id(req), true);
    if (d["status"] !== "ready") throw new ApiError(409, "PENDING", "Finish the upload first.");
    await atomic(db, async () => {
      await db
        .prepare("UPDATE patient_documents SET patient_visible=?,updated_at=? WHERE id=?")
        .run(c.patientVisible ? 1 : 0, stamp(), id(req));
      await audit(
        db,
        user(res).id,
        "document.released",
        "document",
        id(req),
        String(d["clinic_id"]),
        c.patientVisible ? "Released to patient." : "Release withdrawn.",
      );
      if (c.patientVisible)
        await notification(
          db,
          String(d["patient_id"]),
          "document.released",
          "Document available",
          "A document has been released to your patient portal.",
          "document",
          id(req),
          String(d["clinic_id"]),
        );
    });
    send(res, { id: id(req) });
  });

  r.get("/documents/:id/download", requireRole(db), async (req, res) => {
    const d = await document(user(res), id(req));
    if (d["status"] !== "ready") throw new ApiError(404, "NOT_FOUND", "Document not found.");
    const url = await storage.signedUrl(String(d["storage_path"]));
    await audit(db, user(res).id, "document.accessed", "document", id(req), String(d["clinic_id"]));
    res.json({ success: true, data: { url, expiresIn: 60 } });
  });

  r.delete("/documents/:id/pending", requireRole(db, "admin"), async (req, res) => {
    const d = await document(user(res), id(req), true);
    if (
      d["status"] !== "pending" ||
      (d["uploaded_by"] !== user(res).id && user(res).role !== "admin")
    )
      throw new ApiError(403, "FORBIDDEN", "Only pending uploads can be discarded.");
    await storage.remove(String(d["storage_path"]));
    await db.prepare("DELETE FROM patient_documents WHERE id=? AND status='pending'").run(id(req));
    send(res, null);
  });

  r.get("/notifications", requireRole(db), async (_req, res) =>
    res.json({
      success: true,
      data: await many(
        db,
        "SELECT id,type,title,message,entity_type,entity_id,clinic_id,read_at,created_at FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 100",
        user(res).id,
      ),
    }),
  );

  r.post("/notifications/read-all", requireRole(db), async (req, res) => {
    z.object({}).strict().parse(req.body);
    await db
      .prepare("UPDATE notifications SET read_at=? WHERE user_id=? AND read_at IS NULL")
      .run(stamp(), user(res).id);
    send(res, null);
  });

  r.post("/notifications/:id/read", requireRole(db), async (req, res) => {
    z.object({}).strict().parse(req.body);
    if (
      !(await one(
        db,
        "SELECT id FROM notifications WHERE id=? AND user_id=?",
        id(req),
        user(res).id,
      ))
    )
      throw new ApiError(404, "NOT_FOUND", "Notification not found.");
    await db
      .prepare("UPDATE notifications SET read_at=COALESCE(read_at,?) WHERE id=? AND user_id=?")
      .run(stamp(), id(req), user(res).id);
    send(res, null);
  });

  r.get("/admin/activity", requireRole(db, "admin"), async (req, res) => {
    const where: string[] = [],
      args: string[] = [];
    for (const [query, column] of [
      ["clinicId", "a.clinic_id"],
      ["staffId", "a.actor_user_id"],
      ["action", "a.action"],
    ] as const)
      if (req.query[query] && req.query[query] !== "all") {
        where.push(column + "=?");
        args.push(idValue.parse(req.query[query]));
      }
    if (req.query["date"]) {
      where.push("a.created_at LIKE ?");
      args.push(
        z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .parse(req.query["date"]) + "%",
      );
    }
    res.json({
      success: true,
      data: await many(
        db,
        "SELECT a.*,u.full_name actor_name,c.name clinic_name FROM audit_logs a JOIN users u ON u.id=a.actor_user_id LEFT JOIN clinics c ON c.id=a.clinic_id " +
          (where.length ? "WHERE " + where.join(" AND ") : "") +
          " ORDER BY a.created_at DESC,a.id DESC LIMIT 200",
        ...args,
      ),
    });
  });

  return r;
}
