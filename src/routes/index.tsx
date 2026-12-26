import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Neuro Spine Care Center — Less waiting, better patient flow" },
      {
        name: "description",
        content: "Book a clinic appointment, manage consultations, and view prescriptions online.",
      },
      {
        property: "og:title",
        content: "Neuro Spine Care Center — Less waiting, better patient flow",
      },
      {
        property: "og:description",
        content: "Book a clinic appointment, manage consultations, and view prescriptions online.",
      },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/login" });
  },
});
