import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { AuthPage } from "@/components/auth-page";
import { AuthPasswordInput, AuthSubmitButton } from "@/components/auth-shell";
import { resetPassword, verifyPasswordRecovery } from "@/services/auth";
import { friendlyError } from "@/services/errors";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Reset password — Neuro Spine Care Center" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: ResetPassword,
});

export function ResetPassword() {
  const [token, setToken] = useState("");
  const [verifying, setVerifying] = useState(true);
  const verification = useRef<Promise<string> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    let active = true;
    if (!verification.current) {
      const params = new URLSearchParams(window.location.search);
      const code = params.get("code") ?? "";
      const flow = params.get("flow") ?? "";
      window.history.replaceState(null, "", window.location.pathname);
      verification.current =
        code && flow
          ? verifyPasswordRecovery(flow, code)
          : Promise.reject(new Error("This reset link is missing, invalid or expired."));
    }
    verification.current
      .then((value) => {
        if (active) setToken(value);
      })
      .catch((err) => {
        if (active) setError(friendlyError(err));
      })
      .finally(() => {
        if (active) setVerifying(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <AuthPage
      title="Reset your password"
      description="Choose a new password for your Neuro Spine Care Center account."
    >
      {verifying ? (
        <p role="status" className="text-sm" style={{ color: "var(--auth-muted)" }}>
          Verifying your reset link…
        </p>
      ) : done ? (
        <div
          role="status"
          className="rounded-[14px] border p-4 text-sm"
          style={{
            borderColor: "var(--auth-line)",
            background: "var(--auth-surface)",
            color: "var(--auth-ink)",
          }}
        >
          Your password has been updated. Sign in with your new password.
        </div>
      ) : !token ? (
        <p role="alert" className="text-sm" style={{ color: "var(--auth-danger)" }}>
          {error || "This reset link is missing or invalid."}{" "}
          <Link to="/forgot-password" className="font-semibold underline">
            Request a new link
          </Link>
          .
        </p>
      ) : (
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const password = String(data.get("password"));
            const confirm = String(data.get("confirm"));
            if (password !== confirm) {
              setError("Passwords do not match.");
              return;
            }
            setBusy(true);
            setError("");
            try {
              await resetPassword(token, password, confirm);
              setDone(true);
            } catch (err) {
              setError(friendlyError(err));
            } finally {
              setBusy(false);
            }
          }}
        >
          <AuthPasswordInput
            label="New password"
            name="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            minLength={8}
            showStrength
            required
          />
          <AuthPasswordInput
            label="Confirm password"
            name="confirm"
            autoComplete="new-password"
            placeholder="Repeat your password"
            minLength={8}
            required
          />
          {error && (
            <p role="alert" className="mb-4 text-[13px] font-medium" style={{ color: "var(--auth-danger)" }}>
              {error}{" "}
              <Link to="/forgot-password" className="font-semibold underline">
                Request a new link
              </Link>
              .
            </p>
          )}
          <AuthSubmitButton loading={busy}>
            {busy ? "Updating…" : "Update password"}
          </AuthSubmitButton>
        </form>
      )}
    </AuthPage>
  );
}
