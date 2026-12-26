import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Mail } from "lucide-react";
import {
  AuthGoogleButton,
  AuthInput,
  AuthModeTabs,
  AuthPasswordInput,
  AuthShell,
  AuthSubmitButton,
} from "@/components/auth-shell";
import { login } from "@/services/auth";
import { friendlyError } from "@/services/errors";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Log in — Neuro Spine Care Center" },
      {
        name: "description",
        content: "Log in to Neuro Spine Care Center to book appointments and view your visits.",
      },
      { property: "og:title", content: "Log in — Neuro Spine Care Center" },
      {
        property: "og:description",
        content: "Log in to Neuro Spine Care Center to book appointments and view your visits.",
      },
    ],
  }),
  component: Login,
});

function Login() {
  const nav = useNavigate();
  const [role, setRole] = useState<"patient" | "admin">("patient");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(() =>
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("error") === "google"
      ? "Google sign-in could not be completed. Use a verified patient Google account or sign in with email and password."
      : "",
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError("Email is required.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    if (!password) {
      setError("Password is required.");
      return;
    }
    setLoading(true);
    try {
      setError("");
      const profile = await login(cleanEmail, password, role);
      await nav({
        to: profile.role === "admin" ? "/admin" : "/patient/dashboard",
      });
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell variant="login">
      <AuthModeTabs active="login" />

      <h2 className="nscc-auth-heading m-0 mb-2 text-[clamp(26px,2.6vw,34px)] font-semibold leading-[1.15] tracking-[-0.025em]">
        Welcome back
      </h2>
      <p className="m-0 mb-6 text-[15px]" style={{ color: "var(--auth-muted)" }}>
        {role === "admin"
          ? "Log in to manage clinics, schedules and patient visits."
          : "Log in to book appointments and view your visits."}
      </p>

      {/* Existing Patient / Admin switch inside Log in */}
      <div
        role="group"
        aria-label="Portal role"
        className="mb-6 grid grid-cols-2 rounded-xl p-1 text-sm"
        style={{ background: "var(--auth-line)" }}
      >
        {(["patient", "admin"] as const).map((r) => {
          const active = role === r;
          return (
            <button
              key={r}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setRole(r);
                setError("");
              }}
              className="min-h-10 rounded-[9px] font-semibold capitalize transition-all focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#2DD4BF]"
              style={
                active
                  ? {
                      background: "var(--auth-surface)",
                      color: "var(--auth-ink)",
                      boxShadow: "0 1px 2px rgba(15,23,42,0.14)",
                    }
                  : { color: "var(--auth-muted)" }
              }
            >
              {r === "admin" ? "Admin" : "Patient"}
            </button>
          );
        })}
      </div>

      {role === "patient" && (
        <AuthGoogleButton label="Continue with Google" dividerLabel="or log in with email" />
      )}

      <form onSubmit={submit} noValidate>
        <AuthInput
          label="Email"
          icon={<Mail className="size-5" strokeWidth={1.8} />}
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (error) setError("");
          }}
          key={role}
          required
        />

        <AuthPasswordInput
          label="Password"
          name="password"
          autoComplete="current-password"
          placeholder="Your password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (error) setError("");
          }}
          required
        />

        <div className="mb-[22px] flex flex-wrap items-center justify-end gap-3 text-[14px]">
          <Link
            to="/forgot-password"
            className="inline-flex min-h-9 items-center font-semibold hover:underline"
            style={{ color: "var(--auth-link)" }}
          >
            Forgot password?
          </Link>
        </div>

        {error && (
          <p
            role="alert"
            aria-live="assertive"
            className="mb-4 text-[13px] font-medium"
            style={{ color: "var(--auth-danger)" }}
          >
            {error}
          </p>
        )}

        <AuthSubmitButton loading={loading}>
          {loading ? "Logging in…" : "Log in"}
        </AuthSubmitButton>
      </form>

      {role === "patient" && (
        <p className="m-0 mt-[22px] text-center text-[15px]" style={{ color: "var(--auth-muted)" }}>
          New patient?{" "}
          <Link
            to="/register"
            className="font-semibold hover:underline"
            style={{ color: "var(--auth-link)" }}
          >
            Create an account
          </Link>
        </p>
      )}
    </AuthShell>
  );
}
