import { selectOption } from "./select-option";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { ClinicProvider, ClinicSwitcher, currentCommandClinic } from "@/providers/clinic-provider";
const fixture = vi.hoisted(() => ({ role: "admin", api: vi.fn() }));
vi.mock("@/api/client", () => ({ api: fixture.api }));
vi.mock("@/providers/auth-provider", () => ({
  useAuth: () => ({ profile: { id: "main-admin", role: fixture.role }, loading: false }),
}));
afterEach(() => {
  cleanup();
  localStorage.clear();
  fixture.api.mockReset();
  fixture.role = "admin";
  window.history.replaceState(null, "", "/");
});
it("switches clinics and persists an account-specific preference including All Clinics", async () => {
  fixture.api.mockResolvedValue([
    { id: "northstar", name: "Northstar" },
    { id: "clifton", name: "Clifton" },
  ]);
  render(
    <ClinicProvider>
      <ClinicSwitcher all />
    </ClinicProvider>,
  );
  const chooser = screen.getByLabelText("Current clinic");
  await waitFor(() => expect(screen.getByLabelText("Current clinic")).toHaveTextContent("Northstar"));
  await selectOption(chooser, "Clifton");
  expect(currentCommandClinic()).toBe("clifton");
  expect(localStorage.getItem("queuecare:clinic:main-admin")).toBe("clifton");
  await selectOption(chooser, "All Clinics");
  expect(currentCommandClinic()).toBe("all");
});
it("rejects a stale or unauthorized All Clinics patient preference", async () => {
  fixture.role = "patient";
  localStorage.setItem("queuecare:clinic:main-admin", "all");
  fixture.api.mockResolvedValue([{ id: "northstar", name: "Northstar" }]);
  render(
    <ClinicProvider>
      <ClinicSwitcher />
    </ClinicProvider>,
  );
  await waitFor(() => expect(screen.getByLabelText("Current clinic")).toHaveTextContent("Northstar"));
  expect(screen.queryByRole("option", { name: "All Clinics" })).toBeNull();
});
it("keeps an explicit clinic query param without using the admin preference", async () => {
  localStorage.setItem("queuecare:clinic:main-admin", "northstar");
  window.history.replaceState(null, "", "/?clinicId=clifton");
  fixture.api.mockResolvedValue([
    { id: "northstar", name: "Northstar" },
    { id: "clifton", name: "Clifton" },
  ]);
  render(
    <ClinicProvider publicOnly>
      <ClinicSwitcher />
    </ClinicProvider>,
  );
  await waitFor(() => expect(screen.getByLabelText("Current clinic")).toHaveTextContent("Clifton"));
});
