import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { createLocalApp } from "../app.ts";
import { one } from "../db/database.ts";
import { clinicDayKey } from "../../src/domain/queue.js";
import { pruneStaleUnrespondedAppointments } from "../services/clinics.ts";
import { visitDetail } from "../services/clinical.ts";
import { testDoctorHours } from "./availability-fixture.ts";

function addDays(dayKey: string, delta: number): string {
  const d = new Date(dayKey + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

test("appointment states, auto-deletion of past/cancelled appointments, and booked prescription age", async () => {
  const app = createLocalApp({ log: () => {} });
  app.http.listen(0, "127.0.0.1");
  await once(app.http, "listening");
  const addr = app.http.address();
  assert.ok(addr && typeof addr !== "string");
  const base = `http://127.0.0.1:${addr.port}/api`;
  async function req(
    path: string,
    cookie = "",
    body?: unknown,
    method = body === undefined ? "GET" : "POST",
  ) {
    const r = await fetch(base + path, {
      method,
      headers: { Cookie: cookie, "Content-Type": "application/json", "X-QueueCare-Request": "1" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return {
      status: r.status,
      json: (await r.json()) as Record<string, unknown>,
      cookie: r.headers.get("set-cookie")?.split(";")[0] ?? "",
    };
  }
  try {
    const admin = await req("/auth/login", "", {
      email: process.env["QUEUECARE_ADMIN_EMAIL"] ?? "admin@queuecare.local",
      password: process.env["QUEUECARE_ADMIN_PASSWORD"] ?? "QueueCareAdmin123!",
    });
    assert.equal(admin.status, 200);
    await testDoctorHours(app.db, "northstar");

    const p = await req("/auth/register", "", {
      fullName: "Age Test Patient",
      email: `age-${randomUUID()}@example.test`,
      phone: "03001234567",
      password: "StrongPassword123!",
    });
    assert.equal(p.status, 201);
    const patientData = p.json["data"] as { id: string };
    // Deliberately set DOB to today so derived age is 0, proving booked patientAge is used instead
    const today = clinicDayKey();
    await app.db
      .prepare(
        "INSERT INTO patient_profiles(user_id,date_of_birth,gender,updated_at) VALUES (?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET date_of_birth=excluded.date_of_birth,gender=excluded.gender",
      )
      .run(patientData.id, today, "male", new Date().toISOString());

    const yesterday = addDays(today, -1);
    const tomorrow = addDays(today, 1);
    const dayAfter = addDays(today, 2);

    // Book a future appointment with explicit patientAge = 34
    const booked = await req("/patient/appointments", p.cookie, {
      clinicId: "northstar",
      scheduledAt: `${tomorrow}T09:00`,
      patientAge: 34,
      reason: "Back pain",
    });
    assert.equal(booked.status, 201);
    const bookedId = (booked.json["data"] as { id: string }).id;

    // Book another future appointment and cancel it -> must be immediately deleted from DB
    const toCancel = await req("/patient/appointments", p.cookie, {
      clinicId: "northstar",
      scheduledAt: `${dayAfter}T09:00`,
      patientAge: 34,
      reason: "To cancel",
    });
    assert.equal(toCancel.status, 201);
    const toCancelId = (toCancel.json["data"] as { id: string }).id;
    const cancelledRes = await req(`/patient/appointments/${toCancelId}/cancel`, p.cookie, {});
    assert.equal(cancelledRes.status, 200);
    assert.equal(
      await one(app.db, "SELECT id FROM appointments WHERE id=?", toCancelId),
      undefined,
      "cancelled appointment must be deleted immediately",
    );

    // PUT /operations/appointments/:id rejects checked_in / confirmed / no_show
    for (const invalidStatus of ["checked_in", "confirmed", "no_show"]) {
      const bad = await req(
        `/operations/appointments/${bookedId}`,
        admin.cookie,
        { status: invalidStatus, scheduledAt: `${tomorrow}T09:00` },
        "PUT",
      );
      assert.equal(bad.status, 400, `${invalidStatus} must be rejected`);
    }

    // Seed a past uncompleted scheduled appointment and a leftover cancelled appointment
    const pastId = randomUUID();
    const staleCancelledId = randomUUID();
    const stamp = new Date().toISOString();
    await app.db
      .prepare(
        "INSERT INTO appointments(id,clinic_id,patient_id,scheduled_at,status,reason,created_by,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)",
      )
      .run(pastId, "northstar", patientData.id, `${yesterday}T09:00`, "scheduled", "Past uncompleted", patientData.id, stamp, stamp);
    await app.db
      .prepare(
        "INSERT INTO appointments(id,clinic_id,patient_id,scheduled_at,status,reason,created_by,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)",
      )
      .run(staleCancelledId, "northstar", patientData.id, `${dayAfter}T10:00`, "cancelled", "Legacy cancelled", patientData.id, stamp, stamp);

    const pruned = await pruneStaleUnrespondedAppointments(app.db, true);
    assert.ok(pruned >= 2, `expected at least 2 pruned appointments, got ${pruned}`);
    assert.equal(await one(app.db, "SELECT id FROM appointments WHERE id=?", pastId), undefined);
    assert.equal(await one(app.db, "SELECT id FROM appointments WHERE id=?", staleCancelledId), undefined);
    assert.ok(await one(app.db, "SELECT id FROM appointments WHERE id=?", bookedId));

    // Create a completed encounter linked to bookedId and verify visitDetail exposes booked patientAge = 34
    const visitId = randomUUID();
    const adminRow = await one<{ id: string }>(app.db, "SELECT id FROM users WHERE role='admin' LIMIT 1");
    assert.ok(adminRow);
    await app.db
      .prepare(
        "INSERT INTO encounters(id,clinic_id,patient_id,doctor_id,appointment_id,visit_at,status,diagnosis,release_diagnosis,patient_summary,treatment_plan,follow_up_instructions,created_at,updated_at,completed_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      )
      .run(
        visitId,
        "northstar",
        patientData.id,
        adminRow.id,
        bookedId,
        `${tomorrow}T09:30:00.000Z`,
        "completed",
        "Lumbar strain",
        1,
        "Completed visit",
        "",
        "",
        stamp,
        stamp,
        stamp,
      );

    const detail = await visitDetail(app.db, visitId, patientData.id);
    assert.equal(detail.patientAge, 34, "visit prescription must carry the booked patientAge, not DOB-derived 0");

    // Ensure pruning preserves encounter-linked appointments
    await pruneStaleUnrespondedAppointments(app.db, true);
    assert.ok(await one(app.db, "SELECT id FROM appointments WHERE id=?", bookedId));
  } finally {
    await app.close();
  }
});
