import { useEffect, useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, Loader2, Lock } from "lucide-react";
import { beginGoogleLogin } from "@/services/auth";
import { friendlyError } from "@/services/errors";

const AUTH_THEME_KEY = "nscc-auth-theme";

type AuthTheme = "light" | "dark";

function readInitialTheme(): AuthTheme {
  if (typeof window === "undefined") return "light";
  try {
    const saved = window.localStorage.getItem(AUTH_THEME_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // ignore storage access issues
  }
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function AuthShell({
  variant = "login",
  children,
}: {
  variant?: "login" | "register";
  children: ReactNode;
}) {
  const [theme, setTheme] = useState<AuthTheme>("light");

  useEffect(() => {
    setTheme(readInitialTheme());
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next: AuthTheme = prev === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem(AUTH_THEME_KEY, next);
      } catch {
        // ignore storage access issues
      }
      return next;
    });
  };

  return (
    <div
      data-auth-theme={theme}
      className="nscc-auth grid min-h-screen grid-cols-1 gap-0 p-2.5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-2 lg:p-3.5"
    >
      {/* Inset dark teal brand panel */}
      <aside
        className="relative flex flex-row flex-wrap items-center justify-between gap-3 overflow-hidden rounded-[20px] px-5 py-5 lg:sticky lg:top-3.5 lg:min-h-[calc(100vh-28px)] lg:flex-col lg:flex-nowrap lg:items-stretch lg:justify-between lg:gap-8 lg:self-start lg:rounded-[28px] lg:p-[clamp(28px,4vw,56px)]"
        style={{ background: "var(--auth-panel)", color: "var(--auth-panel-ink)" }}
      >
        <Link
          to="/login"
          className="nscc-auth-heading flex items-center gap-3 text-[19px] font-semibold tracking-[-0.01em] text-white"
        >
          <svg
            width="38"
            height="38"
            viewBox="0 0 38 38"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="38" height="38" rx="11" fill="#2DD4BF" />
            <path
              d="M19 11v16M11 19h16"
              stroke="#0B3B36"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </svg>
          <span>Neuro Spine Care Center</span>
        </Link>

        {variant === "login" ? (
          <>
            <div className="hidden lg:block">
              <h1 className="nscc-auth-heading m-0 mb-3.5 max-w-[12ch] text-[clamp(32px,3.6vw,50px)] font-semibold leading-[1.06] tracking-[-0.03em] text-white">
                Your care, all in one place.
              </h1>
              <p
                className="m-0 max-w-[40ch] text-[17px] leading-[1.5]"
                style={{ color: "var(--auth-panel-muted)" }}
              >
                Book appointments, check your visit status and view your past prescriptions.
              </p>
            </div>

            <div
              className="mx-auto hidden w-full max-w-[400px] flex-col gap-3 lg:flex"
              role="img"
              aria-label="Example booking status and appointment cards"
            >
              <div className="flex items-center justify-start gap-3.5 rounded-[18px] border border-white/15 bg-white/13 px-[18px] py-4">
                <span
                  className="grid size-[46px] shrink-0 place-items-center rounded-[14px]"
                  style={{ background: "var(--auth-accent)", color: "#04211D" }}
                >
                  <CheckCircle2 className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <small
                    className="block text-[13px] font-semibold"
                    style={{ color: "var(--auth-accent)" }}
                  >
                    Booking status
                  </small>
                  <strong className="nscc-auth-heading block text-[16px] font-semibold text-white">
                    Your appointment is booked
                  </strong>
                  <span className="text-[14px]" style={{ color: "var(--auth-panel-muted)" }}>
                    Clinic timing: 10:00 AM to 9:00 PM
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3.5 rounded-[18px] border border-white/15 bg-white/8 px-[18px] py-4">
                <div className="min-w-0">
                  <strong className="nscc-auth-heading block text-[16px] font-semibold text-white">
                    Upcoming appointment
                  </strong>
                  <span className="text-[14px]" style={{ color: "var(--auth-panel-muted)" }}>
                    View details
                  </span>
                </div>
                <em
                  className="whitespace-nowrap rounded-full px-3 py-1 text-[13px] font-semibold not-italic"
                  style={{ background: "rgba(45,212,191,0.2)", color: "#7FF0DF" }}
                >
                  Scheduled
                </em>
              </div>

              <div className="flex items-center justify-between gap-3.5 rounded-[18px] border border-white/15 bg-white/8 px-[18px] py-4">
                <div className="min-w-0">
                  <strong className="nscc-auth-heading block text-[16px] font-semibold text-white">
                    Past visit
                  </strong>
                  <span className="text-[14px]" style={{ color: "var(--auth-panel-muted)" }}>
                    Prescription available
                  </span>
                </div>
                <em
                  className="whitespace-nowrap rounded-full bg-white/12 px-3 py-1 text-[13px] font-semibold not-italic"
                  style={{ color: "var(--auth-panel-muted)" }}
                >
                  Completed
                </em>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="hidden lg:block">
              <h1 className="nscc-auth-heading m-0 mb-3.5 max-w-[12ch] text-[clamp(32px,3.6vw,50px)] font-semibold leading-[1.06] tracking-[-0.03em] text-white">
                Create your account in a minute.
              </h1>
              <p
                className="m-0 max-w-[40ch] text-[17px] leading-[1.5]"
                style={{ color: "var(--auth-panel-muted)" }}
              >
                One account for booking and your visit history.
              </p>
            </div>

            <div className="hidden lg:block">
              <ol className="mx-auto m-0 w-full max-w-[380px] list-none p-0">
                <li className="nscc-auth-step-line relative flex gap-4 pb-[30px]">
                  <span
                    className="nscc-auth-heading grid size-10 shrink-0 place-items-center rounded-full text-[16px] font-semibold"
                    style={{
                      background: "var(--auth-accent)",
                      border: "1.5px solid var(--auth-accent)",
                      color: "#04211D",
                      boxShadow: "0 0 0 6px rgba(45,212,191,0.18)",
                    }}
                  >
                    1
                  </span>
                  <div>
                    <strong className="nscc-auth-heading mt-1.5 block text-[17px] font-semibold text-white">
                      Create your account
                    </strong>
                    <p
                      className="m-0 mt-0.5 text-[15px]"
                      style={{ color: "var(--auth-panel-muted)" }}
                    >
                      Your name, email, phone and a password.
                    </p>
                  </div>
                </li>

                <li className="nscc-auth-step-line relative flex gap-4 pb-[30px]">
                  <span className="nscc-auth-heading grid size-10 shrink-0 place-items-center rounded-full border-[1.5px] border-white/35 text-[16px] font-semibold text-white">
                    2
                  </span>
                  <div>
                    <strong className="nscc-auth-heading mt-1.5 block text-[17px] font-semibold text-white">
                      Book an appointment
                    </strong>
                    <p
                      className="m-0 mt-0.5 text-[15px]"
                      style={{ color: "var(--auth-panel-muted)" }}
                    >
                      Pick a time that suits you.
                    </p>
                  </div>
                </li>

                <li className="nscc-auth-step-line relative flex gap-4">
                  <span className="nscc-auth-heading grid size-10 shrink-0 place-items-center rounded-full border-[1.5px] border-white/35 text-[16px] font-semibold text-white">
                    3
                  </span>
                  <div>
                    <strong className="nscc-auth-heading mt-1.5 block text-[17px] font-semibold text-white">
                      Visit and follow up
                    </strong>
                    <p
                      className="m-0 mt-0.5 text-[15px]"
                      style={{ color: "var(--auth-panel-muted)" }}
                    >
                      See your visit status and past prescriptions.
                    </p>
                  </div>
                </li>
              </ol>

              <div
                className="mx-auto mt-7 flex w-full max-w-[380px] items-center gap-3 rounded-[14px] bg-white/7 px-4 py-3 text-[14px]"
                style={{ color: "var(--auth-panel-muted)" }}
              >
                <Lock className="size-5 shrink-0" aria-hidden="true" />
                <span>Your details are encrypted and kept private.</span>
              </div>
            </div>
          </>
        )}
      </aside>

      {/* Form panel */}
      <main
        id="main-content"
        className="flex flex-col px-1.5 pt-3 pb-5 lg:px-[clamp(16px,4vw,64px)] lg:pt-3 lg:pb-5"
      >
        <div className="flex justify-end">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Switch colour theme"
            className="min-h-11 rounded-[10px] px-3 text-[14px] font-medium transition-colors hover:opacity-80 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#2DD4BF]"
            style={{ color: "var(--auth-muted)" }}
          >
            {theme === "dark" ? "Light mode" : "Dark mode"}
          </button>
        </div>

        <div className="flex flex-1 items-center justify-center py-4">
          <div className="w-full max-w-[430px]">{children}</div>
        </div>

        <p
          className="m-0 pt-2 text-center text-[13px]"
          style={{ color: "var(--auth-muted)" }}
        >
          Your details are encrypted and used only for your care at Neuro Spine Care Center.
        </p>
      </main>
    </div>
  );
}

export function AuthModeTabs({ active }: { active: "login" | "register" }) {
  return (
    <div
      role="tablist"
      aria-label="Account"
      className="mb-8 grid grid-cols-2 rounded-full p-1"
      style={{ background: "var(--auth-line)" }}
    >
      <Link
        to="/login"
        role="tab"
        aria-selected={active === "login"}
        className="grid min-h-11 place-items-center rounded-full text-[15px] font-semibold transition-all focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#2DD4BF]"
        style={
          active === "login"
            ? {
                background: "var(--auth-surface)",
                color: "var(--auth-ink)",
                boxShadow: "0 1px 3px rgba(15,23,42,0.18)",
              }
            : { color: "var(--auth-muted)" }
        }
      >
        Log in
      </Link>
      <Link
        to="/register"
        role="tab"
        aria-selected={active === "register"}
        className="grid min-h-11 place-items-center rounded-full text-[15px] font-semibold transition-all focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#2DD4BF]"
        style={
          active === "register"
            ? {
                background: "var(--auth-surface)",
                color: "var(--auth-ink)",
                boxShadow: "0 1px 3px rgba(15,23,42,0.18)",
              }
            : { color: "var(--auth-muted)" }
        }
      >
        Create account
      </Link>
    </div>
  );
}

export function AuthInput({
  label,
  icon,
  prefix,
  error,
  className = "",
  ...props
}: {
  label: string;
  icon: ReactNode;
  prefix?: string;
  error?: string;
} & InputHTMLAttributes<HTMLInputElement>) {
  const generatedId = useId();
  const id = props.id ?? generatedId;

  return (
    <div className="mb-[18px]">
      <label
        htmlFor={id}
        className="mb-[7px] block text-[14px] font-semibold"
        style={{ color: "var(--auth-ink)" }}
      >
        {label}
      </label>
      <div className="relative flex items-center">
        <span
          className="pointer-events-none absolute left-4 flex items-center"
          style={{ color: "var(--auth-muted)" }}
          aria-hidden="true"
        >
          {icon}
        </span>
        {prefix && (
          <span
            className="pointer-events-none absolute left-[46px] text-[15px] font-semibold"
            style={{ color: "var(--auth-ink)" }}
          >
            {prefix}
          </span>
        )}
        <input
          {...props}
          id={id}
          aria-invalid={error ? "true" : props["aria-invalid"]}
          className={`nscc-auth-input pr-4 ${prefix ? "pl-[88px]" : "pl-[46px]"} ${className}`}
        />
      </div>
      {error && (
        <span
          role="alert"
          aria-live="polite"
          className="mt-1.5 block text-[13px]"
          style={{ color: "var(--auth-danger)" }}
        >
          {error}
        </span>
      )}
    </div>
  );
}

function getPasswordStrength(value: string): { score: number; label: string } {
  if (!value) return { score: 0, label: "" };
  let score = 0;
  if (value.length >= 8) score += 1;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1;
  if (/\d/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value)) score += 1;
  const labels = ["", "Weak", "Fair", "Good", "Strong"];
  return { score, label: labels[score] ?? "" };
}

export function AuthPasswordInput({
  label,
  error,
  showStrength = false,
  onValueChange,
  ...props
}: {
  label: string;
  error?: string;
  showStrength?: boolean;
  onValueChange?: (value: string) => void;
} & InputHTMLAttributes<HTMLInputElement>) {
  const generatedId = useId();
  const id = props.id ?? generatedId;
  const [visible, setVisible] = useState(false);
  const [internalVal, setInternalVal] = useState("");
  const currentVal = typeof props.value === "string" ? props.value : internalVal;
  const strength = showStrength ? getPasswordStrength(currentVal) : null;

  const barColor = (index: number) => {
    if (!strength || index >= strength.score) return "var(--auth-line)";
    if (strength.score === 1) return "var(--auth-danger)";
    if (strength.score === 2) return "#D97706";
    if (strength.score === 3) return "#2F9E6B";
    return "var(--auth-ok)";
  };

  return (
    <div className="mb-[18px]">
      <label
        htmlFor={id}
        className="mb-[7px] block text-[14px] font-semibold"
        style={{ color: "var(--auth-ink)" }}
      >
        {label}
      </label>
      <div className="relative flex items-center">
        <span
          className="pointer-events-none absolute left-4 flex items-center"
          style={{ color: "var(--auth-muted)" }}
          aria-hidden="true"
        >
          <Lock className="size-5" strokeWidth={1.8} />
        </span>
        <input
          {...props}
          id={id}
          type={visible ? "text" : "password"}
          aria-invalid={error ? "true" : props["aria-invalid"]}
          onChange={(e) => {
            setInternalVal(e.target.value);
            onValueChange?.(e.target.value);
            props.onChange?.(e);
          }}
          className="nscc-auth-input pl-[46px] pr-[72px]"
        />
        {/* Single Show/Hide button only (no duplicate eye icon) */}
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute right-1.5 h-11 min-w-[56px] rounded-[10px] px-2 text-[14px] font-semibold transition-opacity hover:opacity-80 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#2DD4BF]"
          style={{ color: "var(--auth-link)" }}
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
      {strength && (
        <div className="mt-2.5 flex items-center gap-1.5" aria-live="polite">
          {[0, 1, 2, 3].map((idx) => (
            <i
              key={idx}
              className="h-1 flex-1 rounded-full transition-colors"
              style={{ background: barColor(idx) }}
            />
          ))}
          <span
            className="min-w-[48px] text-right text-[13px]"
            style={{ color: "var(--auth-muted)" }}
          >
            {strength.label}
          </span>
        </div>
      )}
      {error && (
        <span
          role="alert"
          aria-live="polite"
          className="mt-1.5 block text-[13px]"
          style={{ color: "var(--auth-danger)" }}
        >
          {error}
        </span>
      )}
    </div>
  );
}

export function AuthSubmitButton({
  loading,
  children,
  disabled,
}: {
  loading?: boolean;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={disabled || loading}
      className="flex h-14 w-full items-center justify-center gap-2 rounded-[14px] text-[16px] font-semibold transition hover:brightness-[1.08] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#2DD4BF]"
      style={{ background: "var(--auth-brand)", color: "var(--auth-on-brand)" }}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function AuthGoogleButton({
  label,
  dividerLabel,
}: {
  label: string;
  dividerLabel: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const reset = () => setBusy(false);
    const onVisibility = () => {
      if (document.visibilityState === "visible") reset();
    };
    window.addEventListener("pageshow", reset);
    window.addEventListener("popstate", reset);
    window.addEventListener("focus", reset);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pageshow", reset);
      window.removeEventListener("popstate", reset);
      window.removeEventListener("focus", reset);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            window.location.assign(await beginGoogleLogin());
          } catch (err) {
            setError(friendlyError(err));
            setBusy(false);
          }
        }}
        className="flex h-14 w-full items-center justify-center gap-3 rounded-[14px] border-[1.5px] text-[16px] font-semibold transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#2DD4BF]"
        style={{
          borderColor: "var(--auth-line)",
          background: "var(--auth-surface)",
          color: "var(--auth-ink)",
        }}
      >
        {busy ? (
          <Loader2 className="size-5 animate-spin" aria-hidden="true" />
        ) : (
          <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"
            />
            <path
              fill="#4285F4"
              d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"
            />
            <path
              fill="#FBBC05"
              d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"
            />
          </svg>
        )}
        <span>{label}</span>
      </button>

      {error && (
        <p role="alert" className="mt-2.5 text-[13px]" style={{ color: "var(--auth-danger)" }}>
          {error}
        </p>
      )}

      <div
        className="my-[22px] flex items-center gap-3.5 text-[13px]"
        style={{ color: "var(--auth-muted)" }}
      >
        <span className="h-px flex-1" style={{ background: "var(--auth-line)" }} />
        <span>{dividerLabel}</span>
        <span className="h-px flex-1" style={{ background: "var(--auth-line)" }} />
      </div>
    </div>
  );
}
