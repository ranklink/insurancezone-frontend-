import { useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { EmptyState, PageHeader } from "@/components/app/Layout";
import { QueueList, QueueSkeleton } from "@/features/renewals/QueueList";
import { agentsQuery, meQuery, policiesQuery } from "@/features/renewals/api";
import { toISODate } from "@/lib/format";
import { byUrgency, inTab, type QueueTab } from "@/lib/urgency";

type Search = { tab?: QueueTab; type?: string; insurer?: string; agent?: string; from?: string; to?: string };
const TABS: { id: QueueTab; label: string }[] = [
  { id: "overdue", label: "Overdue" },
  { id: "today", label: "Today" },
  { id: "next7", label: "Next 7 days" },
  { id: "next30", label: "Next 30 days" },
];
const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);

export const Route = createFileRoute("/_authenticated/renewals")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const out: Search = {};
    if (TABS.some((t) => t.id === s["tab"])) out.tab = s["tab"] as QueueTab;
    for (const k of ["type", "insurer", "agent", "from", "to"] as const) {
      const v = str(s[k]);
      if (v) out[k] = v;
    }
    return out;
  },
  component: Renewals,
  head: () => ({
    meta: [
      { title: "Renewals · RenewDesk" },
      { name: "description", content: "Your renewal call queue, sorted by urgency." },
      { property: "og:title", content: "Renewals · RenewDesk" },
      { property: "og:description", content: "Your renewal call queue, sorted by urgency." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const ALL = "__all";

function Renewals() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const today = toISODate(new Date());
  const tab: QueueTab = search.tab ?? "today";
  const policies = useQuery(policiesQuery);
  const me = useQuery(meQuery);
  const agents = useQuery({ ...agentsQuery, enabled: !!me.data?.isAdmin });

  const set = (patch: { [K in keyof Search]?: Search[K] | undefined }) =>
    navigate({ to: ".", search: (prev) => {
      const next: Record<string, string | undefined> = { ...prev, ...patch };
      for (const k of Object.keys(next)) if (next[k] === undefined || next[k] === ALL) delete next[k];
      return next as Search;
    }, replace: true });

  const all = policies.data ?? [];
  const insurers = useMemo(() => [...new Set(all.map((p) => p.insurer_name))].sort(), [all]);
  const types = useMemo(() => [...new Set(all.map((p) => p.policy_type))].sort(), [all]);
  const agentNames = useMemo(() => Object.fromEntries((agents.data ?? []).map((a) => [a.id, a.name])), [agents.data]);

  const filtered = useMemo(
    () =>
      all.filter(
        (p) =>
          (!search.type || p.policy_type === search.type) &&
          (!search.insurer || p.insurer_name === search.insurer) &&
          (!search.agent || (search.agent === "none" ? !p.customer.assigned_agent_id : p.customer.assigned_agent_id === search.agent)) &&
          (!search.from || p.renewal_date >= search.from) &&
          (!search.to || p.renewal_date <= search.to),
      ),
    [all, search],
  );
  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t.id, filtered.filter((p) => inTab(p, t.id, today)).length])), [filtered, today]);
  const items = useMemo(() => filtered.filter((p) => inTab(p, tab, today)).sort(byUrgency), [filtered, tab, today]);
  const activeFilters = ["type", "insurer", "agent", "from", "to"].filter((k) => search[k as keyof Search]).length;

  const filters = (
    <>
      <FilterSelect label="Policy type" value={search.type} options={types.map((t) => [t, t])} onChange={(v) => set({ type: v })} />
      <FilterSelect label="Insurer" value={search.insurer} options={insurers.map((t) => [t, t])} onChange={(v) => set({ insurer: v })} />
      {me.data?.isAdmin ? (
        <FilterSelect label="Agent" value={search.agent} options={[["none", "Unassigned"], ...(agents.data ?? []).map((a) => [a.id, a.name] as [string, string])]} onChange={(v) => set({ agent: v })} />
      ) : null}
      <div className="space-y-1">
        <Label htmlFor="from" className="text-xs text-muted-foreground">Renewal date from</Label>
        <Input id="from" type="date" value={search.from ?? ""} onChange={(e) => set({ from: e.target.value || undefined })} className="h-11 md:h-9" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="to" className="text-xs text-muted-foreground">Renewal date to</Label>
        <Input id="to" type="date" value={search.to ?? ""} onChange={(e) => set({ to: e.target.value || undefined })} className="h-11 md:h-9" />
      </div>
    </>
  );

  return (
    <>
      <PageHeader
        title="Renewals"
        description="Most urgent first, then highest premium."
        action={
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" className="h-11 md:hidden"><SlidersHorizontal /> Filters{activeFilters ? ` (${activeFilters})` : ""}</Button>
            </SheetTrigger>
            <SheetContent side="bottom" className="rounded-t-xl">
              <SheetHeader className="text-left"><SheetTitle>Filters</SheetTitle></SheetHeader>
              <div className="grid gap-3 px-4 pb-6">{filters}</div>
            </SheetContent>
          </Sheet>
        }
      />

      <div className="hidden grid-cols-5 items-end gap-3 md:grid">
        {filters}
      </div>
      {activeFilters ? (
        <Button variant="link" className="mt-1 h-auto px-0" onClick={() => set({ type: undefined, insurer: undefined, agent: undefined, from: undefined, to: undefined })}>Clear filters</Button>
      ) : null}

      <div role="tablist" aria-label="Renewal queue" className="mt-4 flex gap-1 overflow-x-auto border-b">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => set({ tab: t.id })}
            className={cn("min-h-11 shrink-0 border-b-2 px-3 text-sm font-medium transition-colors",
              tab === t.id ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}>
            {t.label} <span className="tabular-nums">({policies.isPending ? "–" : counts[t.id] ?? 0})</span>
          </button>
        ))}
      </div>

      <div className="mt-4">
        {policies.isPending ? (
          <QueueSkeleton />
        ) : policies.isError ? (
          <EmptyState title="Couldn't load renewals" description={policies.error.message} />
        ) : items.length === 0 ? (
          <EmptyState
            title={tab === "overdue" ? "Nothing overdue" : tab === "today" ? "No calls due today" : "No renewals in this period"}
            description={activeFilters ? "Try clearing the filters." : "Policies will show up here as their renewal date gets closer."}
          />
        ) : (
          <QueueList items={items} {...(me.data?.isAdmin ? { showAgent: agentNames } : {})} />
        )}
      </div>
    </>
  );
}

function FilterSelect({ label, value, options, onChange }: { label: string; value: string | undefined; options: [string, string][]; onChange: (v: string | undefined) => void }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Select value={value ?? ALL} onValueChange={(v) => onChange(v === ALL ? undefined : v)}>
        <SelectTrigger className="h-11 md:h-9" aria-label={label}><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>All</SelectItem>
          {options.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}
