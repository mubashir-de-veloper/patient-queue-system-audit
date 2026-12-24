import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { UserProfile } from "@/types/local";
vi.unmock("@/providers/auth-provider");
const fixture = vi.hoisted(() => ({
  api: vi.fn(),
}));
vi.mock("@/api/client", () => ({ api: fixture.api }));
import { AuthProvider, useAuth } from "@/providers/auth-provider";
import { login, logout, register, restoreSession } from "@/services/auth";
const profile: UserProfile = {
  id: "local-patient",
  uid: "local-patient",
  fullName: "Real Registered Patient",
  email: "local@example.com",
  phone: "123456789",
  role: "patient",
  clinicId: "northstar",
};
beforeEach(async () => {
  fixture.api.mockReset();
  fixture.api.mockResolvedValue(null);
  await restoreSession();
});
afterEach(cleanup);
it("restores the server session and publishes login/register before route navigation", async () => {
  fixture.api.mockImplementation(async (path: string) => (path === "/auth/me" ? null : profile));
  const { result } = renderHook(() => useAuth(), {
    wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
  });
  await waitFor(() => expect(result.current.loading).toBe(false));
  await act(async () => {
    const user = await login(profile.email, "PatientPass123!", "patient");
    expect(user.id).toBe(profile.id);
  });
  expect(result.current.profile?.id).toBe(profile.id);
  expect(fixture.api).toHaveBeenCalledWith("/auth/login", {
    method: "POST",
    body: { email: profile.email, password: "PatientPass123!", portal: "patient" },
  });
  await act(async () => {
    await logout();
  });
  expect(result.current.profile).toBeNull();
  await act(async () => {
    await register(profile.fullName, profile.email, profile.phone, "PatientPass123!");
  });
  expect(result.current.profile?.role).toBe("patient");
});
it("keeps an authenticated identity through transient restore errors and restores on remount", async () => {
  fixture.api.mockResolvedValue(profile);
  await act(async () => {
    await login(profile.email, "TestPassword123!", "patient");
  });
  const { result, unmount } = renderHook(() => useAuth(), {
    wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
  });
  await waitFor(() => expect(result.current.profile?.id).toBe(profile.id));
  fixture.api.mockRejectedValueOnce(new Error("Temporary API timeout"));
  await act(async () => {
    await restoreSession();
  });
  expect(result.current.profile?.id).toBe(profile.id);
  unmount();
  fixture.api.mockResolvedValue(profile);
  const reopened = renderHook(() => useAuth(), {
    wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
  });
  await waitFor(() => expect(reopened.result.current.error).toBe(""));
  expect(reopened.result.current.profile?.id).toBe(profile.id);
  fixture.api.mockResolvedValue(null);
  await act(async () => {
    await restoreSession();
  });
  expect(reopened.result.current.profile).toBeNull();
});
