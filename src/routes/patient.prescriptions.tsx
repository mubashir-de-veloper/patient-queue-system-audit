import { formatDateOnly } from "@/domain/date-format";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/qc";
import { useClinicalData, ClinicalLoading } from "@/components/clinical";
import type { PatientVisit } from "@/types/clinical";

export const Route = createFileRoute("/patient/prescriptions")({ component: Prescriptions });

function Prescriptions() {
  const remote = useClinicalData<PatientVisit[]>("/patient/prescriptions");
  if (!remote.data) return <ClinicalLoading error={remote.error} retry={remote.reload} />;
  return (
    <>
      <PageHeader title="My prescriptions" sub="Prescriptions from your completed consultations." />
      <div className="surface divide-y divide-border">
        {remote.data.length ? (
          remote.data.map((v) => (
            <a
              key={v.id}
              href={`/api/patient/visits/${encodeURIComponent(v.id)}/prescription-pdf`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-wrap items-center justify-between gap-3 p-5 hover:bg-muted/40"
            >
              <div>
                <p className="font-medium">{v.clinicName}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {formatDateOnly(v.visitAt)} · {v.doctorName} · {v.prescription.items.length}{" "}
                  medicine(s)
                </p>
              </div>
              <span className="text-xs font-semibold text-primary">Download PDF</span>
            </a>
          ))
        ) : (
          <p className="p-8 text-sm text-muted-foreground">No prescriptions yet.</p>
        )}
      </div>
    </>
  );
}
