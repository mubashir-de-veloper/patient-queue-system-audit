import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";
import { AppointmentSlotPicker } from "@/components/appointment-slot-picker";
import { clearClinicalCache } from "@/components/clinical";

const fixture = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock("@/api/client", () => ({ api: fixture.api }));

beforeEach(() => {
  clearClinicalCache();
  fixture.api.mockReset();
});
afterEach(cleanup);

it("loads the clinic schedule once per clinic and anchors scheduledAt to clinic opening time", async () => {
  fixture.api.mockResolvedValue({
    workingDays: [0, 1, 2, 3, 4, 5, 6],
    openingTime: "09:00",
    closingTime: "13:00",
    timezone: "Asia/Karachi",
  });
  const { container } = render(
    <form>
      <AppointmentSlotPicker clinicId="northstar" defaultValue="2030-01-07" />
    </form>,
  );
  await waitFor(() =>
    expect(new FormData(container.querySelector("form")!).get("scheduledAt")).toBe(
      "2030-01-07T09:00",
    ),
  );
  expect(fixture.api).toHaveBeenCalledTimes(1);
  expect(fixture.api).toHaveBeenCalledWith(
    "/clinics/northstar/schedule",
    expect.objectContaining({ signal: expect.any(AbortSignal) }),
  );
});
