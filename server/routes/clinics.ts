import { Router } from "express";
import { z } from "zod";
import { many, type Database, type UserRow } from "../db/database.ts";
import { requireRole } from "../middleware/auth.ts";
import { cancelPatientAppointment } from "../services/appointment-tokens.ts";
import {
  allClinicsState,
  appointments,
  clinicRemoval,
  clinicSchedule,
  clinicValue,
  createAppointment,
  listClinics,
  saveClinic,
} from "../services/clinics.ts";
import { audit, idValue } from "../services/operations.ts";

export function clinicRoutes(db: Database) {
  const router = Router();
  const scope = (req: import("express").Request) =>
    z
      .string()
      .min(1)
      .max(100)
      .regex(/^[a-zA-Z0-9-]+$/)
      .parse(req.query["clinicId"] ?? "northstar");

  router.get("/clinics", async (_req, res) =>
    res.json({
      success: true,
      data: (await listClinics(db)).map((c) => ({
        id: c.id,
        name: c.name,
        city: c.city,
        area: c.area,
        department: c.department,
        address: c.address,
        phone: c.phone,
        openingTime: c.openingTime,
        closingTime: c.closingTime,
        doctorName: c.doctorName,
      })),
    }),
  );

  // Authoritative lightweight clinic schedule (fetched once per clinic change, not per date).
  router.get("/clinics/:id/schedule", requireRole(db), async (req, res) => {
    const clinicId = idValue.parse(req.params["id"]);
    res.json({ success: true, data: await clinicSchedule(db, clinicId) });
  });

  router.get("/clinic", requireRole(db), async (req, res) =>
    res.json({ success: true, data: await clinicValue(db, scope(req)) }),
  );

  router.get("/admin/clinics", requireRole(db, "admin"), async (_req, res) =>
    res.json({ success: true, data: await listClinics(db, true) }),
  );

  router.get("/admin/clinics/summary", requireRole(db, "admin"), async (_req, res) =>
    res.json({ success: true, data: await allClinicsState(db) }),
  );

  router.post("/admin/clinics", requireRole(db, "admin"), async (req, res) => {
    const data = await saveClinic(db, req.body);
    await audit(db, (res.locals["user"] as UserRow).id, "clinic.saved", "clinic", data.id, data.id);
    res.status(201).json({ success: true, data });
  });

  router.put("/admin/clinics/:id", requireRole(db, "admin"), async (req, res) => {
    const data = await saveClinic(db, req.body, idValue.parse(req.params["id"]));
    res.json({ success: true, data });
  });

  router.delete("/admin/clinics/:id", requireRole(db, "admin"), async (req, res) => {
    const data = await clinicRemoval(
      db,
      idValue.parse(req.params["id"]),
      (res.locals["user"] as UserRow).id,
      req.query["archive"] === "1",
    );
    res.json({ success: true, data });
  });

  router.get("/admin/appointments", requireRole(db, "admin"), async (req, res) =>
    res.json({
      success: true,
      data: await appointments(db, scope(req) === "all" ? undefined : scope(req)),
    }),
  );

  router.post("/admin/appointments", requireRole(db, "admin"), async (req, res) => {
    const data = await createAppointment(
      db,
      scope(req),
      (res.locals["user"] as UserRow).id,
      req.body,
    );
    res.status(201).json({ success: true, data });
  });

  router.post("/patient/appointments", requireRole(db, "patient"), async (req, res) => {
    const c = z
      .object({
        clinicId: idValue,
        scheduledAt: z.string(),
        patientName: z.string().trim().max(120).optional(),
        patientAge: z.number().int().min(0).max(120).optional(),
        patientNotes: z.string().trim().max(2000).optional(),
        reason: z.string().trim().max(300).default(""),
      })
      .strict()
      .parse(req.body);
    const data = await createAppointment(db, c.clinicId, (res.locals["user"] as UserRow).id, {
      patientId: (res.locals["user"] as UserRow).id,
      patientName: c.patientName,
      patientAge: c.patientAge,
      scheduledAt: c.scheduledAt,
      reason: c.reason,
      patientNotes: c.patientNotes,
    });
    res.status(201).json({ success: true, data });
  });

  router.post("/patient/appointments/:id/cancel", requireRole(db, "patient"), async (req, res) => {
    z.object({})
      .strict()
      .parse(req.body ?? {});
    const data = await cancelPatientAppointment(
      db,
      (res.locals["user"] as UserRow).id,
      idValue.parse(req.params["id"]),
    );
    res.json({ success: true, data });
  });

  router.get("/admin/patient-options", requireRole(db, "admin"), async (_req, res) =>
    res.json({
      success: true,
      data: await many(
        db,
        "SELECT id,full_name AS name FROM users WHERE role='patient' AND NOT EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.user_id=users.id) ORDER BY full_name LIMIT 500",
      ),
    }),
  );

  router.get("/admin/patients", requireRole(db, "admin"), async (req, res) => {
    const clinic = scope(req);
    const rows = await many(
      db,
      `SELECT u.id,u.full_name name,u.phone,u.email
       FROM users u
       WHERE u.role='patient'
         AND NOT EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.user_id=u.id)
         AND (?='all'
           OR EXISTS (SELECT 1 FROM appointments a WHERE a.patient_id=u.id AND a.clinic_id=?)
           OR EXISTS (SELECT 1 FROM encounters e WHERE e.patient_id=u.id AND e.clinic_id=?)
           OR EXISTS (SELECT 1 FROM tokens t JOIN daily_queues q ON q.id=t.queue_id WHERE t.patient_id=u.id AND q.clinic_id=?))
       ORDER BY u.full_name LIMIT 500`,
      clinic,
      clinic,
      clinic,
      clinic,
    );
    res.json({ success: true, data: rows });
  });

  return router;
}
