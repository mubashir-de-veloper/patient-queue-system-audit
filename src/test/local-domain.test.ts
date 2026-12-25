import { expect, it } from "vitest";
import { clinicDayKey } from "../domain/clinic-date.js";

it("uses Karachi's day at the UTC boundary", () => {
  expect(clinicDayKey(new Date("2026-10-05T20:30:00Z"))).toBe("2026-10-06");
});
