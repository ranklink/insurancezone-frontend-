import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/dashboard" });
  },
  head: () => ({
    meta: [
      { title: "RenewDesk" },
      { name: "description", content: "Policy renewal and call tracking for insurance agencies." },
      { property: "og:title", content: "RenewDesk" },
      { property: "og:description", content: "Policy renewal and call tracking for insurance agencies." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});
