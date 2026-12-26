import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Mail } from "lucide-react";
import { AuthPage } from "@/components/auth-page";
import { AuthInput, AuthSubmitButton } from "@/components/auth-shell";
import { requestPasswordReset } from "@/services/auth";
import { friendlyError } from "@/services/errors";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({ meta: [{ title: "Forgot password — Neuro Spine Care Center" }] }),
  component: ForgotPassword,
});

export function ForgotPassword() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  return (
    <AuthPage
      title="Forgot your password?"
      description="Enter your email and we'll send you a secure reset link."
    >
      {sent ? (
        <div
          role="status"
          className="rounded-[14px] border p-4 text-sm"
          style={{
            borderColor: "var(--auth-line)",
            background: "var(--auth-surface)",
            color: "var(--auth-ink)",
          }}
        >
          If an account exists for that email, a password reset link will be sent. Check your inbox
          and spam folder. The link expires in 30 minutes.
        </div>
      ) : (
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            setBusy(true);
            setError("");
            try {
              await requestPasswordReset(String(data.get("email")));
              setSent(true);
            } catch (err) {
              setError(friendlyError(err));
            } finally {
              setBusy(false);
            }
          }}
        >
          <AuthInput
            label="Email"
            icon={<Mail className="size-5" strokeWidth={1.8} />}
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
          />
          {error && (
            <p role="alert" className="mb-4 text-[13px] font-medium" style={{ color: "var(--auth-danger)" }}>
              {error}
            </p>
          )}
          <AuthSubmitButton loading={busy}>
            {busy ? "Sending…" : "Send reset link"}
          </AuthSubmitButton>
        </form>
      )}
    </AuthPage>
  );
}
