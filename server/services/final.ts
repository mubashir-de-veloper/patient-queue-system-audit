import { validateClinicDate } from "./clinics.ts";
import { z } from "zod";
import { ApiError } from "../middleware/auth.ts";
import { many, type Database } from "../db/database.ts";
import { clinicDayKey } from "../../src/domain/clinic-date.js";
export type DataRow = Record<
  | "id"
  | "clinic_id"
  | "patient_id"
  | "scheduled_at"
  | "status"
  | "visit_at"
  | "paid_at"
  | "created_at"
  | "called_at"
  | "joined_at"
  | "amount"
  | "balance"
  | "follow_up_date",
  any
> &
  Record<string, any>;
export const wallTime = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
  .refine((s) => {
    const d = new Date(s + ":00Z");
    return !isNaN(+d) && d.toISOString().slice(0, 16) === s;
  }, "Choose a valid date and time.");
export async function validateSlot(db: Database, clinicId: string, time: string, _exclude = "") {
  wallTime.parse(time);
  return validateClinicDate(db, clinicId, time);
}
export function dateRange(input: Record<string, unknown>) {
  const day = clinicDayKey(),
    date = z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .refine((s) => {
        const d = new Date(s + "T12:00:00Z");
        return !isNaN(+d) && d.toISOString().slice(0, 10) === s;
      });
  const from = date.parse(input["from"] ?? day),
    to = date.parse(input["to"] ?? day);
  if (from > to || +new Date(to) - +new Date(from) > 366 * 86400000)
    throw new ApiError(400, "DATE_RANGE", "Choose a date range up to one year.");
  return { from, to };
}
export async function reportRows(
  db: Database,
  clinicId: string | undefined,
  from: string,
  to: string,
  status = "",
) {
  const args = clinicId ? [clinicId] : [],
    filter = clinicId ? " WHERE clinic_id=?" : "";
  const [clinics, appointments, visits, documents, followups, reschedules] =
    await Promise.all([
      many<DataRow>(
        db,
        "SELECT id,name,COALESCE(consultation_fee,0) consultation_fee FROM clinics" +
          (clinicId ? " WHERE id=?" : ""),
        ...args,
      ),
      many<DataRow>(
        db,
        `SELECT a.id,a.clinic_id,a.patient_id,u.full_name patient_name,a.scheduled_at,CASE WHEN a.status='completed' THEN 'completed' ELSE COALESCE(w.status,a.status) END status,a.reason FROM appointments a JOIN users u ON u.id=a.patient_id LEFT JOIN appointment_workflow w ON w.appointment_id=a.id${clinicId ? " WHERE a.clinic_id=?" : ""}`,
        ...args,
      ),
      many<DataRow>(
        db,
        "SELECT id,patient_id,clinic_id,visit_at,status FROM encounters" + filter,
        ...args,
      ),
      many<DataRow>(
        db,
        "SELECT id,clinic_id,created_at FROM patient_documents WHERE status='ready'" +
          (clinicId ? " AND clinic_id=?" : ""),
        ...args,
      ),
      many<DataRow>(
        db,
        "SELECT e.id,e.clinic_id,COALESCE(f.follow_up_date,CAST(e.follow_up_date AS TEXT)) follow_up_date,COALESCE(f.status,'pending') status FROM encounters e LEFT JOIN follow_up_actions f ON f.encounter_id=e.id WHERE e.status='completed' AND e.follow_up_date IS NOT NULL" +
          (clinicId ? " AND e.clinic_id=?" : ""),
        ...args,
      ),
      many<DataRow>(
        db,
        "SELECT id,clinic_id,created_at FROM audit_logs WHERE action='appointment.rescheduled'" +
          (clinicId ? " AND clinic_id=?" : ""),
        ...args,
      ),
    ]);
  const feeByClinic = new Map<string, number>(
    clinics.map((c) => [String(c.id), Number(c.consultation_fee ?? 0)]),
  );
  const day = (x: unknown) =>
    x instanceof Date || (/[TZ]/.test(String(x)) && String(x).includes("Z"))
      ? new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Karachi",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date(String(x)))
      : String(x).slice(0, 10);
  const inRange = (x: unknown) => day(x) >= from && day(x) <= to;
  const a = appointments.filter((x) => inRange(x.scheduled_at) && (!status || x.status === status));
  const v = visits.filter((x) => inRange(x.visit_at) && (!status || x.status === status));
  const completedVisits = v.filter((x) => x.status === "completed");
  const r = reschedules.filter((x) => inRange(x.created_at));
  const summary = (id?: string) => {
    const scoped = (rows: DataRow[]) => (id ? rows.filter((x) => x.clinic_id === id) : rows);
    const vs = scoped(v),
      cvs = scoped(completedVisits),
      aps = scoped(a),
      rs = scoped(r);
    // Revenue model: completed/prescribed encounters × clinic's configured consultation_fee.
    const feeRevenue = cvs.reduce((s, x) => s + (feeByClinic.get(String(x.clinic_id)) ?? 0), 0);
    return {
      patients: new Set([
        ...vs.map((x) => x.patient_id),
        ...aps.map((x) => x.patient_id),
      ]).size,
      appointments: aps.length,
      waiting: 0,
      completed: cvs.length,
      rescheduled: rs.length,
      cancelled: aps.filter((x) => ["cancelled", "no_show"].includes(x.status)).length,
      revenue: feeRevenue,
      outstanding: 0,
      documents: scoped(documents).filter((x) => inRange(x.created_at)).length,
      followups: scoped(followups).filter(
        (x) => x.status !== "completed" && day(x.follow_up_date) <= to,
      ).length,
      averageWait: 0,
    };
  };
  const trend = new Map<
    string,
    { date: string; visits: number; rescheduled: number; feeRevenue: number }
  >();
  function point(d: string) {
    if (!trend.has(d))
      trend.set(d, { date: d, visits: 0, rescheduled: 0, feeRevenue: 0 });
    return trend.get(d)!;
  }
  completedVisits.forEach((x) => {
    const pt = point(day(x.visit_at));
    pt.visits++;
    pt.feeRevenue += feeByClinic.get(String(x.clinic_id)) ?? 0;
  });
  r.forEach((x) => {
    point(day(x.created_at)).rescheduled++;
  });
  return {
    from,
    to,
    totals: summary(),
    clinics: clinics.map((c) => ({ ...c, ...summary(c.id) })),
    trend: [...trend.values()]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((x) => ({
        date: x.date,
        visits: x.visits,
        rescheduled: x.rescheduled,
        revenue: x.feeRevenue,
        averageWait: 0,
      })),
    statuses: Object.entries(
      a.reduce(
        (s, x) => {
          s[x.status] = (s[x.status] ?? 0) + 1;
          return s;
        },
        {} as Record<string, number>,
      ),
    ).map(([status, count]) => ({ status, count })),
    appointments: a,
    visits: v,
  };
}
export function csv(rows: Record<string, unknown>[]) {
  if (!rows.length) return "No records\r\n";
  const keys = Object.keys(rows[0]!);
  const cell = (v: unknown) => {
    let s = v instanceof Date ? v.toISOString() : String(v ?? "");
    if (/^[\s]*[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  return [keys.map(cell).join(","), ...rows.map((r) => keys.map((k) => cell(r[k])).join(","))].join(
    "\r\n",
  );
}
