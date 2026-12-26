import { Router } from "express";
import { z } from "zod";
import { many, type Database, type UserRow } from "../db/database.ts";
import { requireRole } from "../middleware/auth.ts";
import { cancelPatientAppointment } from "../services/appointment-tokens.ts";
import {
  listClinics,
  saveClinic,
  clinicRemoval,
  allClinicsState,
  appointments,
  createAppointment,
} from "../services/clinics.ts";
import { audit } from "../services/operations.ts";
import { adminState } from "../services/queueService.ts";
import { clinicDayKey } from "../../src/domain/queue.js";

export type Notify = (event: string) => void;

export function queueRoutes(db: Database, notify: Notify) {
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

  router.get("/admin/clinics", requireRole(db, "admin"), async (_req, res) =>
    res.json({ success: true, data: await listClinics(db, true) }),
  );

  router.delete("/admin/clinics/:id", requireRole(db, "admin"), async (req, res) => {
    const data = await clinicRemoval(
      db,
      z.string().min(1).max(100).parse(req.params["id"]),
      (res.locals["user"] as UserRow).id,
      req.query["archive"] === "1",
    );
    notify("clinics:updated");
    res.json({ success: true, data });
  });

  router.post("/patient/appointments/:id/cancel", requireRole(db, "patient"), async (req, res) => {
    z.object({})
      .strict()
      .parse(req.body ?? {});
    const data = await cancelPatientAppointment(
      db,
      (res.locals["user"] as UserRow).id,
      z.string().min(1).max(100).parse(req.params["id"]),
    );
    notify("appointment:updated");
    res.json({ success: true, data });
  });

  router.get("/admin/clinics/summary", requireRole(db, "admin"), async (_req, res) =>
    res.json({ success: true, data: await allClinicsState(db) }),
  );

  router.post("/admin/clinics", requireRole(db, "admin"), async (req, res) => {
    const data = await saveClinic(db, req.body);
    await audit(db, (res.locals["user"] as UserRow).id, "clinic.saved", "clinic", data.id, data.id);
    notify("clinics:updated");
    res.status(201).json({ success: true, data });
  });

  router.put("/admin/clinics/:id", requireRole(db, "admin"), async (req, res) => {
    const data = await saveClinic(db, req.body, z.string().min(1).max(100).parse(req.params["id"]));
    notify("clinics:updated");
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
    notify("appointments:updated");
    res.status(201).json({ success: true, data });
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

  router.get("/admin/patients", requireRole(db, "admin"), async (req, res) =>
    res.json({ success: true, data: (await adminState(db, clinicDayKey(), scope(req))).patients }),
  );

  return router;
}
