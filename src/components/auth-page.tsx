import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";

export function AuthPage({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <AuthShell variant="login">
      <Link
        to="/login"
        className="mb-[18px] inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold hover:underline"
        style={{ color: "var(--auth-link)" }}
      >
        <ChevronLeft className="size-5" aria-hidden="true" />
        Back to sign in
      </Link>
      <h2 className="nscc-auth-heading m-0 mb-2 text-[clamp(26px,2.6vw,34px)] font-semibold leading-[1.15] tracking-[-0.025em]">
        {title}
      </h2>
      <p className="m-0 mb-7 text-[15px]" style={{ color: "var(--auth-muted)" }}>
        {description}
      </p>
      {children}
    </AuthShell>
  );
}
