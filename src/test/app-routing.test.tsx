import { describe, expect, it } from "vitest";
import { createRouter } from "@tanstack/react-router";
import { QueryClient } from "@tanstack/react-query";
import { routeTree } from "@/routeTree.gen";

const activeRoutes = [
  "/",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/complete-profile",
  "/account",
  "/patient/dashboard",
  "/patient/appointments",
  "/patient/appointment/apt-1",
  "/patient/prescriptions",
  "/patient/profile",
  "/admin",
  "/admin/clinics",
  "/admin/patients",
  "/admin/analytics",
  "/admin/account",
];

const retiredRoutes = [
  "/staff",
  "/patient/billing",
  "/admin/billing",
  "/admin/staff",
  "/admin/queue",
  "/admin/live-queue",
  "/public-display",
  "/patient/get-token",
  "/patient/join-queue",
];


describe("App routing", () => {
  it.each(activeRoutes)("registers active route %s", (path) => {
    const router = createRouter({
      routeTree,
      context: { queryClient: new QueryClient() },
    });
    expect(router.routesByPath).toBeTruthy();
    const keys = Object.keys(router.routesByPath);
    const matches = keys.some((k) => {
      if (k === path) return true;
      if (k === path + "/") return true;
      const re = new RegExp("^" + k.replace(/\$[^/]+/g, "[^/]+").replace(/\/$/, "") + "/?$");
      return re.test(path);
    });
    expect(matches).toBe(true);
  });

  it.each(retiredRoutes)("does not register retired route %s", (path) => {
    const router = createRouter({
      routeTree,
      context: { queryClient: new QueryClient() },
    });
    const keys = Object.keys(router.routesByPath);
    expect(keys).not.toContain(path);
  });
});
