import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { AppointmentSlotPicker } from "@/components/appointment-slot-picker";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("lets users change months and select future dates inside a Radix Dialog modal", async () => {
  const payload = {
    success: true,
    data: {
      slots: [{ value: "09:00", label: "9:00 AM" }],
      workingDays: [0, 1, 2, 3, 4, 5, 6],
      openingTime: "09:00",
      closingTime: "17:00",
    },
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
      text: async () => JSON.stringify(payload),
      json: async () => payload,
    })),
  );

  render(
    <Dialog open>
      <DialogContent>
        <DialogTitle>Book Appointment</DialogTitle>
        <DialogDescription>Select a date</DialogDescription>
        <form>
          <AppointmentSlotPicker clinicId="northstar" variant="portal" />
        </form>
      </DialogContent>
    </Dialog>,
  );

  await waitFor(() => {
    expect(screen.getByText(/9:00 AM/)).toBeTruthy();
  });

  // Open the inline calendar inside the Radix Dialog
  const dateTrigger = screen.getByRole("button", { name: /^\d{2}\/\d{2}\/\d{4}$/ });
  fireEvent.click(dateTrigger);

  // Calendar renders inside DialogContent (not portaled to document.body outside focus trap)
  const dialog = screen.getByRole("dialog", { name: "Book Appointment" });
  const calendar = screen.getByRole("dialog", { name: "Choose appointment date" });
  expect(dialog.contains(calendar)).toBe(true);

  // Previous month is disabled at current month
  const prevBtn = screen.getByRole("button", { name: "Previous month" });
  expect((prevBtn as HTMLButtonElement).disabled).toBe(true);

  // Advance to next month
  const nextBtn = screen.getByRole("button", { name: "Next month" });
  fireEvent.click(nextBtn);
  expect((prevBtn as HTMLButtonElement).disabled).toBe(false);

  // Select the 15th of next month
  const futureDayBtn = screen.getByRole("button", { name: /^\d{2}\/15\/\d{4}$/ });
  const expectedLabel = futureDayBtn.getAttribute("aria-label")!;
  const [mm, dd, yyyy] = expectedLabel.split("/");
  fireEvent.click(futureDayBtn);

  // Calendar closes and hidden scheduledAt input reflects the selected future date
  await waitFor(() => {
    expect(screen.queryByRole("dialog", { name: "Choose appointment date" })).toBeNull();
  });
  const hiddenInput = dialog.querySelector('input[name="scheduledAt"]') as HTMLInputElement;
  expect(hiddenInput.value).toBe(`${yyyy}-${mm}-${dd}T09:00`);
});
