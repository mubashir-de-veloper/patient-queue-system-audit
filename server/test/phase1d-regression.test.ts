import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { hashSync } from "bcryptjs";
import { createLocalApp } from "../app.ts";
import { one, many } from "../db/database.ts";
import { appointmentToken } from "../services/appointment-tokens.ts";
import { clinicDayKey } from "../../src/domain/clinic-date.js";

function nextWeekday(targetWeekday: number, minDaysAhead = 2): string {
  const base = new Date(clinicDayKey() + "T12:00:00Z");
  for (let i = minDaysAhead; i <= minDaysAhead + 14; i++) {
    const d = new Date(base.getTime() + i * 86_400_000);
    if (d.getUTCDay() === targetWeekday) return d.toISOString().slice(0, 10);
  }
  throw new Error("Could not find weekday");
}

test("Phase 1D regression: token-free appointments, legacy token trigger reschedule, clinic schedule, revenue model, role/route retirement", async () => {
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
    const res = await fetch(base + path, {
      method,
      headers: {
        Cookie: cookie,
        "Content-Type": "application/json",
        "X-QueueCare-Request": "1",
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return {
      status: res.status,
      data: json?.data,
      error: json?.error,
      raw: res,
      cookie: res.headers.get("set-cookie")?.split(";")[0] ?? "",
    };
  }

  try {
    // Admin & patient login
    const admin = await req("/auth/login", "", {
      email: "admin@queuecare.local",
      password: "QueueCareAdmin123!",
      portal: "staff",
    });
    assert.equal(admin.status, 200);

    const p1 = await req("/auth/register", "", {
      fullName: "Phase 1D Patient",
      email: "phase1d@queuecare.test",
      phone: "03001234567",
      password: "PatientPassword123!",
    });
    assert.equal(p1.status, 201);

    const p2 = await req("/auth/register", "", {
      fullName: "Other Patient",
      email: "phase1d-other@queuecare.test",
      phone: "03009876543",
      password: "PatientPassword123!",
    });
    assert.equal(p2.status, 201);

    // 1. Retired staff account cannot log in or access admin APIs
    const staffId = randomUUID();
    const now = new Date().toISOString();
    await app.db
      .prepare("INSERT INTO users VALUES (?,?,?,?,?,?,?,?)")
      .run(
        staffId,
        "Legacy Nurse",
        "legacy-nurse@queuecare.test",
        "03001112223",
        hashSync("LegacyPass123!", 4),
        "patient",
        now,
        now,
      );
    await app.db
      .prepare("INSERT INTO staff_profiles VALUES (?,?,?,?,?,?)")
      .run(staffId, "nurse", 1, now, now, null);
    const staffLogin = await req("/auth/login", "", {
      email: "legacy-nurse@queuecare.test",
      password: "LegacyPass123!",
      portal: "staff",
    });
    assert.equal(staffLogin.status, 403);
    assert.equal(staffLogin.error.code, "ROLE_DISABLED");

    // 2. All retired endpoints return 404
    for (const [method, path] of [
      ["GET", "/public/queue"],
      ["GET", "/patient/state"],
      ["GET", "/admin/state"],
      ["POST", "/admin/queue/open"],
      ["POST", "/patient/token"],
      ["GET", "/admin/doctor-availability?clinicId=northstar"],
      ["GET", "/appointments/available-slots?clinicId=northstar&date=" + clinicDayKey()],
      ["GET", "/admin/doctor-leave"],
      ["GET", "/admin/staff"],
      ["GET", "/staff/state?clinicId=northstar"],
      ["GET", "/billing/invoices?clinicId=northstar"],
    ] as const) {
      const r = await req(path, admin.cookie, method === "POST" ? {} : undefined, method);
      assert.equal(r.status, 404, `Expected 404 for ${method} ${path}, got ${r.status}`);
    }

    // 3. Create clinic with explicit working days [Mon=1, Wed=3, Fri=5] and fee 2500
    const clinicPayload = {
      city: "Karachi",
      area: "Clifton",
      name: "Test Spine Clinic",
      publicName: "Test Spine Clinic",
      address: "Clifton Block 5",
      phone: "02135550000",
      department: "Neuro Spine",
      doctor: "Dr. Test",
      opening: "10:00",
      closing: "14:00",
      showNext: true,
      active: true,
      consultationFee: 2500,
      workingDays: [1, 3, 5],
    };
    const createdClinic = await req("/admin/clinics", admin.cookie, clinicPayload);
    assert.equal(createdClinic.status, 201);
    const clinicId = createdClinic.data.id;
    assert.deepEqual(createdClinic.data.workingDays, [1, 3, 5]);

    // 4. Updating clinic hours without workingDays preserves [1, 3, 5] (does NOT wipe to 0-6)
    const { workingDays: _omit, ...withoutDays } = clinicPayload;
    const updatedClinic = await req(
      `/admin/clinics/${clinicId}`,
      admin.cookie,
      { ...withoutDays, opening: "09:00", closing: "13:00" },
      "PUT",
    );
    assert.equal(updatedClinic.status, 200);
    assert.deepEqual(updatedClinic.data.workingDays, [1, 3, 5]);

    const sched = await req(`/clinics/${clinicId}/schedule`, p1.cookie);
    assert.equal(sched.status, 200);
    assert.deepEqual(sched.data.workingDays, [1, 3, 5]);
    assert.equal(sched.data.openingTime, "09:00");
    assert.equal(sched.data.closingTime, "13:00");

    // 5. Booking on closed day (Tuesday=2) rejected; open day (Monday=1) succeeds WITHOUT creating token or queue row
    const tuesday = nextWeekday(2);
    const monday = nextWeekday(1);
    const wednesday = nextWeekday(3);
    const closedBook = await req("/patient/appointments", p1.cookie, {
      clinicId,
      scheduledAt: `${tuesday}T09:00`,
      reason: "Back pain",
    });
    assert.equal(closedBook.status, 409);
    assert.equal(closedBook.error.code, "CLINIC_CLOSED");

    const openBook = await req("/patient/appointments", p1.cookie, {
      clinicId,
      scheduledAt: `${monday}T09:00`,
      reason: "Back pain",
    });
    assert.equal(openBook.status, 201);
    assert.equal(openBook.data.token, null);
    assert.equal(
      await one(app.db, "SELECT id FROM tokens WHERE appointment_id=?", openBook.data.id),
      undefined,
    );
    assert.equal(
      await one(app.db, "SELECT id FROM daily_queues WHERE clinic_id=?", clinicId),
      undefined,
    );

    // 6. Rescheduling token-free appointment to closed day fails; to open day succeeds without daily_queues row
    const badResched = await req(
      `/operations/appointments/${openBook.data.id}`,
      admin.cookie,
      { status: "scheduled", scheduledAt: `${tuesday}T09:00` },
      "PUT",
    );
    assert.equal(badResched.status, 409);
    assert.equal(badResched.error.code, "CLINIC_CLOSED");

    const goodResched = await req(
      `/operations/appointments/${openBook.data.id}`,
      admin.cookie,
      { status: "scheduled", scheduledAt: `${wednesday}T09:00` },
      "PUT",
    );
    assert.equal(goodResched.status, 200);
    assert.equal(
      await one(app.db, "SELECT id FROM daily_queues WHERE clinic_id=?", clinicId),
      undefined,
    );

    // Patient cannot reschedule via admin-only endpoint
    const patientResched = await req(
      `/operations/appointments/${openBook.data.id}`,
      p1.cookie,
      { status: "scheduled", scheduledAt: `${monday}T09:00` },
      "PUT",
    );
    assert.equal(patientResched.status, 403);

    // 7. Historical token-linked appointment can STILL be rescheduled safely under DB triggers
    const legacyBook = await req("/patient/appointments", p2.cookie, {
      clinicId,
      scheduledAt: `${monday}T09:00`,
      reason: "Legacy visit",
    });
    assert.equal(legacyBook.status, 201);
    await appointmentToken(app.db, legacyBook.data.id);
    const friday = nextWeekday(5);
    const legacyResched = await req(
      `/operations/appointments/${legacyBook.data.id}`,
      admin.cookie,
      { status: "scheduled", scheduledAt: `${friday}T09:00` },
      "PUT",
    );
    assert.equal(legacyResched.status, 200);
    const movedToken = await one<{ queue_date: string }>(
      app.db,
      "SELECT q.queue_date FROM tokens t JOIN daily_queues q ON q.id=t.queue_id WHERE t.appointment_id=?",
      legacyBook.data.id,
    );
    assert.equal(movedToken?.queue_date, friday);

    // 8. Consultation start & completion work WITHOUT a queue token; prescription PDF accessible to owner & admin only
    const started = await req(`/admin/patients/${p1.data.id}/visits`, admin.cookie, {
      clinicId,
      appointmentId: openBook.data.id,
      reasonForVisit: "Back pain",
    });
    assert.equal(started.status, 200);

    const completed = await req(`/admin/visits/${started.data.id}/complete`, admin.cookie, {
      reasonForVisit: "Back pain",
      chiefComplaint: "Lumbar strain",
      historyNotes: "",
      examinationNotes: "",
      diagnosis: "Lumbar strain",
      releaseDiagnosis: true,
      treatmentPlan: "Physio",
      followUpInstructions: "Follow up in 1 week",
      followUpDate: null,
      privateNotes: "",
      patientSummary: "Lumbar strain",
      vitals: {
        systolic: null,
        diastolic: null,
        pulse: null,
        temperature: null,
        respiratoryRate: null,
        oxygenSaturation: null,
        weight: null,
        height: null,
      },
      prescription: { instructions: "Rest", items: [] },
    });
    assert.equal(completed.status, 200);
    assert.equal(completed.data.status, "completed");

    // Prescription PDF: owner 200, admin 200, other patient 404
    const ownerPdf = await req(`/patient/visits/${started.data.id}/prescription-pdf`, p1.cookie);
    assert.equal(ownerPdf.status, 200);
    assert.match(ownerPdf.raw.headers.get("content-type") ?? "", /application\/pdf/);
    const adminPdf = await req(`/admin/visits/${started.data.id}/prescription-pdf`, admin.cookie);
    assert.equal(adminPdf.status, 200);
    const otherPdf = await req(`/patient/visits/${started.data.id}/prescription-pdf`, p2.cookie);
    assert.equal(otherPdf.status, 404);

    // 9. Revenue analytics uses completed encounters × consultation_fee, ignoring legacy invoices/payments
    const invId = randomUUID();
    await app.db
      .prepare("INSERT INTO invoices VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .run(
        invId,
        "INV-LEGACY-1",
        p1.data.id,
        clinicId,
        started.data.id,
        openBook.data.id,
        "paid",
        999999,
        0,
        999999,
        999999,
        0,
        now,
        null,
        admin.data.id,
        now,
        now,
      );
    await app.db
      .prepare("INSERT INTO payments VALUES (?,?,?,?,?,?,?,?,?)")
      .run(randomUUID(), invId, 999999, "cash", "LEGACY", now, admin.data.id, randomUUID(), now);

    const today = clinicDayKey();
    const analytics = await req(
      `/admin/analytics?clinicId=${clinicId}&from=${today}&to=${today}&status=`,
      admin.cookie,
    );
    assert.equal(analytics.status, 200);
    assert.equal(analytics.data.totals.completed, 1);
    assert.equal(analytics.data.totals.revenue, 2500);
    assert.equal(analytics.data.totals.outstanding, 0);
    assert.equal("invoices" in analytics.data, false);
    assert.equal("payments" in analytics.data, false);

    // 10. GET /patient/summary works (missing pruneStaleUnrespondedAppointments import fixed)
    const summary = await req(`/patient/summary?clinicId=${clinicId}`, p1.cookie);
    assert.equal(summary.status, 200);
    assert.deepEqual(summary.data.bills, { balance: 0, unpaid_count: 0 });
    assert.equal(
      (await many(app.db, "SELECT id FROM encounters WHERE id=?", started.data.id)).length,
      1,
    );

    // 11. /admin/today returns no queue array
    const todayState = await req(`/admin/today?clinicId=${clinicId}`, admin.cookie);
    assert.equal(todayState.status, 200);
    assert.equal("queue" in todayState.data, false);
  } finally {
    await app.close();
  }
});
