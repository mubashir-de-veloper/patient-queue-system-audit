import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Mail, Smartphone, User } from "lucide-react";
import { toast } from "sonner";
import {
  AuthGoogleButton,
  AuthInput,
  AuthModeTabs,
  AuthPasswordInput,
  AuthShell,
  AuthSubmitButton,
} from "@/components/auth-shell";
import { register } from "@/services/auth";
import { friendlyError } from "@/services/errors";
import {
  MAX_PHONE_LENGTH,
  validatePassword,
  validatePersonName,
  validatePhoneNumber,
} from "@/domain/input-validation";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "Create an account — Neuro Spine Care Center" },
      {
        name: "description",
        content: "Create your patient account to book appointments and view prescriptions online.",
      },
      { property: "og:title", content: "Create an account — Neuro Spine Care Center" },
      {
        property: "og:description",
        content: "Create your patient account to book appointments and view prescriptions online.",
      },
    ],
  }),
  component: Register,
});

function normalizePakistaniPhone(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("+") || trimmed.startsWith("0")) return trimmed;
  return `+92 ${trimmed}`;
}

export function Register() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [password, setPassword] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const rawName = String(data.get("name") ?? "");
    const rawEmail = String(data.get("email") ?? "");
    const rawPhone = normalizePakistaniPhone(String(data.get("phone") ?? ""));
    const pw = String(data.get("password") ?? "");
    const confirm = String(data.get("confirm") ?? "");

    const nameCheck = validatePersonName(rawName, "Full name");
    if (!nameCheck.ok) {
      setError(nameCheck.error);
      return;
    }
    const cleanEmail = rawEmail.trim();
    if (!cleanEmail) {
      setError("Email is required.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    const phoneCheck = validatePhoneNumber(rawPhone);
    if (!phoneCheck.ok) {
      setError(phoneCheck.error);
      return;
    }
    const passwordCheck = validatePassword(pw);
    if (!passwordCheck.ok) {
      setError(passwordCheck.error);
      return;
    }
    if (pw !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setError("");
    setLoading(true);
    try {
      await register(nameCheck.value, cleanEmail, phoneCheck.value, pw);
      toast.success("Account created. Welcome to Neuro Spine Care Center.");
      await navigate({ to: "/patient/dashboard" });
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell variant="register">
      <AuthModeTabs active="register" />

      <h2 className="nscc-auth-heading m-0 mb-2 text-[clamp(26px,2.6vw,34px)] font-semibold leading-[1.15] tracking-[-0.025em]">
        Create your account
      </h2>
      <p className="m-0 mb-7 text-[15px]" style={{ color: "var(--auth-muted)" }}>
        Book your first clinic appointment in a minute.
      </p>

      <AuthGoogleButton label="Sign up with Google" dividerLabel="or sign up with email" />

      <form onSubmit={submit} noValidate>
        <AuthInput
          label="Full name"
          icon={<User className="size-5" strokeWidth={1.8} />}
          name="name"
          type="text"
          autoComplete="name"
          placeholder="Your full name"
          onChange={() => error && setError("")}
          required
        />

        <AuthInput
          label="Email"
          icon={<Mail className="size-5" strokeWidth={1.8} />}
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          onChange={() => error && setError("")}
          required
        />

        <AuthInput
          label="Phone number"
          icon={<Smartphone className="size-5" strokeWidth={1.8} />}
          prefix="+92"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          maxLength={MAX_PHONE_LENGTH}
          placeholder="3XX XXXXXXX"
          onChange={() => error && setError("")}
          required
        />

        <AuthPasswordInput
          label="Password"
          name="password"
          minLength={8}
          autoComplete="new-password"
          placeholder="At least 8 characters"
          showStrength
          value={password}
          onValueChange={(val) => {
            setPassword(val);
            if (error) setError("");
          }}
          required
        />

        <AuthPasswordInput
          label="Confirm password"
          name="confirm"
          minLength={8}
          autoComplete="new-password"
          placeholder="Repeat your password"
          onChange={() => error && setError("")}
          required
        />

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
          {loading ? "Creating account…" : "Create account"}
        </AuthSubmitButton>
      </form>

      <p className="m-0 mt-[22px] text-center text-[15px]" style={{ color: "var(--auth-muted)" }}>
        Already have an account?{" "}
        <Link
          to="/login"
          className="font-semibold hover:underline"
          style={{ color: "var(--auth-link)" }}
        >
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}
