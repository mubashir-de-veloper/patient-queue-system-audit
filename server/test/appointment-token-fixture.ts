import { randomUUID } from "node:crypto";
import { atomic, one, type Database, type UserRow } from "../db/database.ts";
import { appointmentToken } from "../services/appointment-tokens.ts";
import { clinicDayKey } from "../../src/domain/clinic-date.js";

/** Legacy token fixture for tests verifying historical token-linked appointments and visits. */
export async function bookedToken(
  db: Database,
  patient: UserRow,
  clinicId = "northstar",
  reason = "",
  reuse = true,
) {
  return atomic(db, async () => {
    const day = clinicDayKey();
    const existing = reuse
      ? await one<{ id: string }>(
          db,
          "SELECT a.id FROM appointments a JOIN tokens t ON t.appointment_id=a.id WHERE a.patient_id=? AND a.clinic_id=? AND substr(a.scheduled_at,1,10)=? AND a.status='scheduled' AND t.status IN ('waiting','serving','skipped') ORDER BY a.scheduled_at LIMIT 1",
          patient.id,
          clinicId,
          day,
        )
      : undefined;
    const id = existing?.id ?? randomUUID();
    if (!existing) {
      const n = (await one<{ n: number }>(
        db,
        "SELECT COUNT(*) n FROM appointments WHERE substr(scheduled_at,1,10)=?",
        day,
      ))!.n;
      const time =
          String(9 + Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0"),
        stamp = new Date().toISOString();
      await db
        .prepare("INSERT INTO appointments VALUES (?,?,?,?,?,?,?,?,?)")
        .run(
          id,
          clinicId,
          patient.id,
          day + "T" + time,
          "scheduled",
          reason,
          patient.id,
          stamp,
          stamp,
        );
    }
    const token = await appointmentToken(db, id);
    const row = await one<Record<string, any>>(
      db,
      "SELECT t.*,a.scheduled_at,u.full_name,u.phone,q.queue_date,q.clinic_id,c.name clinic_name FROM tokens t JOIN users u ON u.id=t.patient_id JOIN daily_queues q ON q.id=t.queue_id JOIN clinics c ON c.id=q.clinic_id LEFT JOIN appointments a ON a.id=t.appointment_id WHERE t.id=?",
      token.id,
    );
    return {
      id: row!["id"],
      appointmentId: row!["appointment_id"],
      scheduledAt: row!["scheduled_at"],
      clinicId: row!["clinic_id"],
      clinicName: row!["clinic_name"],
      patientId: row!["patient_id"],
      patientName: row!["full_name"],
      phone: row!["phone"],
      tokenNumber: row!["token_number"],
      tokenCode: row!["token_code"],
      queueOrder: row!["queue_order"],
      department: row!["department"],
      reasonForVisit: row!["reason_for_visit"],
      status: row!["status"],
      queueDate: row!["queue_date"],
      joinedAt: row!["joined_at"],
      calledAt: row!["called_at"],
      lastCalledAt: row!["last_called_at"],
      callCount: row!["call_count"],
      completedAt: row!["completed_at"],
      skippedAt: row!["skipped_at"],
      cancelledAt: row!["cancelled_at"],
    };
  });
}
