import { useEffect, useState, type FormEvent } from "react";
import { Check, Lock } from "lucide-react";
import type { PrintBrandingData } from "@/types/clinical-workflow";
import { api } from "@/api/client";
import { Btn, Field, PageHeader } from "@/components/qc";
import { useClinicalData, ClinicalLoading } from "@/components/clinical";
import { validatePassword } from "@/domain/input-validation";
import { friendlyError } from "@/services/errors";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { beginGoogleLogin } from "@/services/auth";

export function AccountSecurityPanel({ embedded = false }: { embedded?: boolean }) {
  const remote = useClinicalData<{
      profile: { fullName: string; email: string; role: string };
      googleLinked: boolean;
      sessions?: { expiresAt: number; current: boolean }[];
    }>("/account"),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [otpSent, setOtpSent] = useState(false),
    [otpCode, setOtpCode] = useState(""),
    [recoveryToken, setRecoveryToken] = useState(""),
    [googleBusy, setGoogleBusy] = useState(false);

  async function action(path: string, body: unknown, method: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api(path, { body, method });
      setMessage("Password updated successfully.");
      remote.reload();
      return true;
    } catch (e) {
      setError(friendlyError(e));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function linkGoogleAccount() {
    setGoogleBusy(true);
    setError("");
    setMessage("");
    try {
      window.location.assign(await beginGoogleLogin());
    } catch (e) {
      setError(friendlyError(e));
      setGoogleBusy(false);
    }
  }

  async function sendVerificationCode() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await api<{ email: string; message: string }>("/account/password-otp/send", {
        method: "POST",
        body: {},
      });
      setOtpSent(true);
      setMessage(res.message || "A 6-digit verification code has been sent to your email.");
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  async function verifySixDigitCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleaned = otpCode.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setError("Enter the 6-digit verification code sent to your email.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await api<{ verified: boolean; recoveryToken: string }>(
        "/account/password-otp/verify",
        {
          method: "POST",
          body: { code: cleaned },
        },
      );
      setRecoveryToken(res.recoveryToken);
      setOtpCode("");
      setMessage("Email verified. Create your new password below.");
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function submitNewOtpPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const nextPw = String(f.get("newPassword") ?? "");
    const confirmPw = String(f.get("confirm") ?? "");
    const pwCheck = validatePassword(nextPw, 12);
    if (!pwCheck.ok) {
      setError(pwCheck.error);
      return;
    }
    if (nextPw !== confirmPw) {
      setError("New passwords must match.");
      return;
    }
    const ok = await action(
      "/account/password-otp",
      { recoveryToken, newPassword: nextPw },
      "PUT",
    );
    if (ok) {
      form.reset();
      setRecoveryToken("");
      setOtpSent(false);
      setOtpCode("");
    }
  }

  if (!remote.data) return <ClinicalLoading error={remote.error} retry={remote.reload} />;
  const d = remote.data;
  const stepTwoActive = Boolean(recoveryToken);

  const card = (
    <section className="surface space-y-5 p-4 sm:p-6">
      {!embedded && (
        <>
          <p className="break-words [overflow-wrap:anywhere]">
            {d.profile.fullName} · {d.profile.email} · {d.profile.role}
          </p>
          <p className="text-sm text-muted-foreground">
            Google account:{" "}
            <span className="font-medium text-foreground">
              {d.googleLinked ? "Linked" : "Not linked"}
            </span>
          </p>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          {message && (
            <p role="status" className="text-sm text-success">
              {message}
            </p>
          )}
        </>
      )}
      {embedded ? (
        <>
          <div className="border-b border-border pb-4">
            <h2 className="text-xl font-bold tracking-tight text-foreground">Account Security</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Verify your email with a 6-digit code before creating a new password.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0">
                <path
                  fill="#4285F4"
                  d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.51h3.25c1.9-1.75 2.97-4.33 2.97-7.36Z"
                />
                <path
                  fill="#34A853"
                  d="M12 22c2.7 0 4.96-.9 6.62-2.41l-3.25-2.51c-.9.6-2.05.96-3.37.96-2.6 0-4.81-1.76-5.6-4.13H3.05v2.6A10 10 0 0 0 12 22Z"
                />
                <path
                  fill="#FBBC05"
                  d="M6.4 13.91a6 6 0 0 1 0-3.82v-2.6H3.05a10 10 0 0 0 0 9.02l3.35-2.6Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.96c1.47 0 2.79.5 3.83 1.5l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.95 5.49l3.35 2.6C7.19 7.72 9.4 5.96 12 5.96Z"
                />
              </svg>
              <span className="text-sm font-semibold text-foreground">Google Account:</span>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  d.googleLinked
                    ? "bg-success-soft text-success"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {d.googleLinked ? "Linked" : "Not linked"}
              </span>
            </div>
            {!d.googleLinked && (
              <button
                type="button"
                disabled={busy || googleBusy}
                onClick={() => void linkGoogleAccount()}
                className="inline-flex items-center justify-center rounded-full border border-primary/50 bg-card px-4 py-1.5 text-sm font-semibold text-primary transition hover:bg-primary-soft disabled:opacity-50"
              >
                {googleBusy ? "Connecting…" : "Link Google"}
              </button>
            )}
          </div>

          <ol
            className="grid grid-cols-1 gap-2.5 pt-1 sm:flex sm:items-center sm:gap-3"
            aria-label="Password update steps"
          >
            <li className="flex min-w-0 items-center gap-2">
              <span
                className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${
                  stepTwoActive
                    ? "bg-success text-white"
                    : "bg-primary text-primary-foreground ring-2 ring-primary ring-offset-2 ring-offset-card"
                }`}
              >
                {stepTwoActive ? <Check className="size-3.5" aria-hidden="true" /> : "1"}
              </span>
              <span className="text-sm font-semibold text-foreground">Verify Email</span>
            </li>
            <li aria-hidden="true" className="hidden h-px flex-1 bg-primary/35 sm:block" />
            <li className="flex min-w-0 items-center gap-2">
              <span
                className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${
                  stepTwoActive
                    ? "bg-primary text-primary-foreground ring-2 ring-primary ring-offset-2 ring-offset-card"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                2
              </span>
              <Lock
                className={`size-3.5 shrink-0 ${stepTwoActive ? "text-foreground" : "text-muted-foreground"}`}
                aria-hidden="true"
              />
              <span
                className={`text-sm font-medium ${
                  stepTwoActive ? "font-semibold text-foreground" : "text-muted-foreground"
                }`}
              >
                Create Password
              </span>
            </li>
          </ol>

          <div className="space-y-4 rounded-2xl bg-muted/50 p-4 sm:p-6">
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            {message && (
              <p role="status" className="text-sm text-success">
                {message}
              </p>
            )}

            {!stepTwoActive ? (
              !otpSent ? (
                <div className="space-y-4">
                  <p className="text-sm leading-relaxed text-foreground">
                    Send a 6-digit verification code to your email address to unlock password setup.
                  </p>
                  <Btn
                    type="button"
                    disabled={busy}
                    onClick={() => void sendVerificationCode()}
                    className="w-full rounded-full py-3 font-semibold"
                  >
                    {busy ? "Sending…" : "Send 6-digit code"}
                  </Btn>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setOtpSent(true);
                      setError("");
                    }}
                    className="mx-auto block text-center text-sm text-muted-foreground underline underline-offset-4 transition hover:text-foreground"
                  >
                    Already have a code? Enter it here
                  </button>
                </div>
              ) : (
                <form className="space-y-4" onSubmit={(e) => void verifySixDigitCode(e)}>
                  <p className="text-sm text-muted-foreground">
                    Enter the 6-digit code sent to{" "}
                    <span className="break-all font-semibold text-foreground">{d.profile.email}</span>.
                  </p>
                  <Field
                    required
                    label="6-digit verification code"
                    name="otpCode"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="Enter 6-digit code"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  />
                  <Btn disabled={busy} className="w-full rounded-full py-3 font-semibold">
                    {busy ? "Verifying…" : "Verify code"}
                  </Btn>
                  <div className="flex flex-wrap items-center justify-center gap-4 text-sm">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void sendVerificationCode()}
                      className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
                    >
                      Resend 6-digit code
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setOtpSent(false);
                        setOtpCode("");
                        setError("");
                      }}
                      className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )
            ) : (
              <form className="space-y-4" onSubmit={(e) => void submitNewOtpPassword(e)}>
                <p className="text-sm text-muted-foreground">
                  Create a new password for{" "}
                  <span className="font-semibold text-foreground">{d.profile.email}</span>.
                </p>
                <Field
                  required
                  minLength={12}
                  maxLength={72}
                  label="New password"
                  type="password"
                  name="newPassword"
                  autoComplete="new-password"
                />
                <Field
                  required
                  label="Confirm new password"
                  type="password"
                  name="confirm"
                  autoComplete="new-password"
                />
                <Btn disabled={busy} className="w-full rounded-full py-3 font-semibold">
                  {busy ? "Updating…" : "Create new password"}
                </Btn>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setRecoveryToken("");
                    setError("");
                    setMessage("");
                  }}
                  className="mx-auto block text-center text-sm text-muted-foreground underline underline-offset-4 transition hover:text-foreground"
                >
                  Back to Verify Email
                </button>
              </form>
            )}
          </div>
        </>
      ) : (
        <form
          className="max-w-md space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const f = new FormData(form);
            const currentPw = String(f.get("currentPassword") ?? "");
            const nextPw = String(f.get("newPassword") ?? "");
            const pwCheck = validatePassword(nextPw, 12);
            if (!pwCheck.ok) {
              setError(pwCheck.error);
              return;
            }
            if (nextPw === currentPw) {
              setError("New password must be different from the current password.");
              return;
            }
            if (nextPw !== String(f.get("confirm") ?? "")) {
              setError("New passwords must match.");
              return;
            }
            void action(
              "/account/password",
              { currentPassword: currentPw, newPassword: nextPw },
              "PUT",
            ).then((ok) => {
              if (ok) form.reset();
            });
          }}
        >
          <Field
            required
            label="Current password"
            type="password"
            name="currentPassword"
            autoComplete="current-password"
          />
          <Field
            required
            minLength={12}
            maxLength={72}
            label="New password"
            type="password"
            name="newPassword"
            autoComplete="new-password"
          />
          <Field
            required
            label="Confirm new password"
            type="password"
            name="confirm"
            autoComplete="new-password"
          />
          <Btn disabled={busy}>Change password</Btn>
        </form>
      )}
    </section>
  );

  if (embedded) return card;
  return (
    <div className="space-y-6">
      <PageHeader
        title="Account & security"
        sub="Manage your password and sign-in settings."
      />
      {card}
    </div>
  );
}

export function AccountSettings() {
  return <AccountSecurityPanel />;
}

export function PrintBranding({
  clinicId,
  data,
}: {
  clinicId?: string;
  data?: PrintBrandingData | null;
}) {
  const remote = useClinicalData<PrintBrandingData>(
    !data && clinicId ? "/admin/branding?clinicId=" + encodeURIComponent(clinicId) : null,
  );
  const info = data ?? remote.data;
  if (!info?.clinic?.display_name && !info?.doctor?.full_name) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3 text-xs text-muted-foreground">
      <div>
        {info.clinic?.display_name && (
          <p className="text-sm font-semibold text-foreground">{info.clinic.display_name}</p>
        )}
        {info.clinic?.email && <p>{info.clinic.email}</p>}
      </div>
      {info.doctor?.full_name && (
        <div className="text-right">
          <p className="font-semibold text-foreground">{info.doctor.full_name}</p>
          {(info.doctor.title || info.doctor.specialty) && (
            <p>{[info.doctor.title, info.doctor.specialty].filter(Boolean).join(" · ")}</p>
          )}
        </div>
      )}
    </div>
  );
}

export function DoctorSignature({
  data,
}: {
  data?: { signature_url?: string } | null;
}) {
  if (!data?.signature_url) return null;
  return (
    <div className="mt-6 flex justify-end border-t border-border pt-4">
      <div className="text-right">
        <img
          src={data.signature_url}
          alt="Doctor signature"
          className="ml-auto max-h-14 object-contain"
        />
        <p className="mt-1 text-xs text-muted-foreground">Authorized physician signature</p>
      </div>
    </div>
  );
}
