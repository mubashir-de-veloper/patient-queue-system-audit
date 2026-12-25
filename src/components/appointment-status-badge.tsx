const STATUS_BADGE_MAP: Record<string, { label: string; cls: string }> = {
  scheduled: {
    label: "Scheduled",
    cls: "border border-primary/25 bg-primary-soft text-primary",
  },
  confirmed: {
    label: "Confirmed",
    cls: "border border-success/25 bg-success-soft text-success",
  },
  checked_in: {
    label: "Checked in",
    cls: "border border-info/25 bg-info-soft text-info",
  },
  completed: {
    label: "Completed",
    cls: "border border-success/25 bg-success-soft text-success",
  },
  cancelled: {
    label: "Cancelled",
    cls: "border border-destructive/25 bg-destructive/10 text-destructive",
  },
  no_show: {
    label: "No-show",
    cls: "border border-warning/30 bg-warning-soft text-warning",
  },
};

export function AppointmentStatusBadge({ status }: { status: string }) {
  const s = STATUS_BADGE_MAP[status] ?? {
    label: status.replaceAll("_", " "),
    cls: "border border-border bg-muted text-muted-foreground",
  };
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${s.cls}`}>
      {s.label}
    </span>
  );
}
