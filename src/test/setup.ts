import { vi } from "vitest";
import type { ReactNode } from "react";
vi.mock("@/providers/auth-provider", () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => children,
  useAuth: () => ({
    profile: {
      id: "test-patient",
      uid: "test-patient",
      fullName: "Zain",
      email: "test@example.com",
      phone: "123456789",
      role: "patient",
      clinicId: "northstar",
    },
    loading: false,
    error: "",
    retry: () => {},
  }),
}));
import "@testing-library/jest-dom/vitest";

Object.defineProperty(window, "scrollTo", {
  writable: true,
  value: () => {},
});

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});

import { afterEach } from "vitest";
afterEach(() => {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("queuecare:clear-cache"));
  }
});

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
