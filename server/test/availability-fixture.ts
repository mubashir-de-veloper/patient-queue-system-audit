import { randomUUID } from "node:crypto";
import { one, type Database } from "../db/database.ts";
// Explicit test setup only: writes clinic operating days directly into compatibility storage.
export async function testDoctorHours(db: Database, clinicId: string) {
  const doctor = await one<{ id: string }>(
    db,
    "SELECT id FROM users WHERE role='admin' ORDER BY created_at,id LIMIT 1",
  );
  const clinic = await one<{ opening_time: string; closing_time: string }>(
    db,
    "SELECT opening_time,closing_time FROM clinics WHERE id=?",
    clinicId,
  );
  if (!doctor || !clinic) throw new Error("Test clinic/doctor missing");
  const stamp = new Date().toISOString();
  await db
    .prepare("DELETE FROM doctor_availability WHERE doctor_user_id=? AND clinic_id=?")
    .run(doctor.id, clinicId);
  for (let weekday = 0; weekday < 7; weekday++) {
    await db
      .prepare(
        "INSERT INTO doctor_availability (id,doctor_user_id,clinic_id,weekday,start_time,end_time,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)",
      )
      .run(
        randomUUID(),
        doctor.id,
        clinicId,
        weekday,
        clinic.opening_time,
        clinic.closing_time,
        stamp,
        stamp,
      );
  }
}
