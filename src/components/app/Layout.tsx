import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
      <div className="min-w-0">
        <h1 className="truncate text-2xl font-semibold">{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function StatCard({ label, value, hint, tone, to, search }: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "overdue" | "soon" | "due" | "renewed";
  to?: "/renewals";
  search?: { tab: "overdue" | "today" | "next7" | "next30" };
}) {
  const dot = tone ? { overdue: "bg-overdue-foreground", soon: "bg-soon-foreground", due: "bg-due-foreground", renewed: "bg-renewed-foreground" }[tone] : null;
  const body = (
    <>
      <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        {dot ? <span className={`size-2 shrink-0 rounded-full ${dot}`} aria-hidden /> : null}
        <span className="min-w-0 truncate">{label}</span>
      </div>
      <div className="mt-2 text-2xl font-semibold tabular-nums">{value}</div>
      {hint ? <div className="mt-1 text-xs text-muted-foreground">{hint}</div> : null}
    </>
  );
  const cls = "block rounded-xl border bg-card p-4 transition-colors";
  return to ? (
    <Link to={to} search={search ?? {}} className={`${cls} hover:border-primary`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: { label: string; to: "/renewals" | "/dashboard" } }) {
  return (
    <div className="rounded-xl border border-dashed bg-card px-6 py-10 text-center">
      <Inbox className="mx-auto size-8 text-muted-foreground" aria-hidden />
      <p className="mt-3 font-medium">{title}</p>
      {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      {action ? (
        <Button asChild variant="outline" className="mt-4">
          <Link to={action.to}>{action.label}</Link>
        </Button>
      ) : null}
    </div>
  );
}
