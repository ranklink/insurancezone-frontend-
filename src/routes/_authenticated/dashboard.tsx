import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, PageHeader, StatCard } from "@/components/app/Layout";
import { QueueList, QueueSkeleton } from "@/features/renewals/QueueList";
import { policiesQuery, renewedThisMonthQuery } from "@/features/renewals/api";
import { daysBetween, formatINRShort, toISODate } from "@/lib/format";
import { byUrgency, isOpen, needsCallToday } from "@/lib/urgency";
import { nestApiEnabled } from "@/lib/nestjs-api";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: Dashboard,
  head: () => ({
    meta: [
      { title: "Dashboard · RenewDesk" },
      { name: "description", content: "Renewals due, overdue policies and today's call list." },
      { property: "og:title", content: "Dashboard · RenewDesk" },
      {
        property: "og:description",
        content: "Renewals due, overdue policies and today's call list.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function Dashboard() {
  const today = toISODate(new Date());
  const policies = useQuery(policiesQuery);
  const renewed = useQuery(renewedThisMonthQuery);

  const stats = useMemo(() => {
    const list = (policies.data ?? []).filter(isOpen);
    const d = (p: { renewal_date: string }) => daysBetween(today, p.renewal_date);
    const overdue = list.filter((p) => d(p) < 0);
    const in30 = list.filter((p) => d(p) >= 0 && d(p) <= 30);
    return {
      overdue: overdue.length,
      d7: list.filter((p) => d(p) >= 0 && d(p) <= 7).length,
      d15: list.filter((p) => d(p) >= 0 && d(p) <= 15).length,
      d30: in30.length,
      active: list.length,
      atRisk: [...overdue, ...in30].reduce((s, p) => s + p.premium_amount, 0),
      callList: list.filter((p) => needsCallToday(p, today)).sort(byUrgency),
    };
  }, [policies.data, today]);

  const chart = useMemo(() => {
    const now = new Date();
    const buckets = Array.from({ length: 6 }, (_, i) => {
      const dt = new Date(now.getFullYear(), now.getMonth() + i, 1);
      return {
        key: `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`,
        month: `${MONTHS[dt.getMonth()]} ${String(dt.getFullYear()).slice(2)}`,
        renewals: 0,
      };
    });
    for (const p of policies.data ?? []) {
      if (!isOpen(p)) continue;
      const b = buckets.find((x) => x.key === p.renewal_date.slice(0, 7));
      if (b) b.renewals += 1;
    }
    return buckets;
  }, [policies.data]);

  if (policies.isError) {
    return <EmptyState title="Couldn't load your renewals" description={policies.error.message} />;
  }

  return (
    <>
      <PageHeader title="Dashboard" description="Who to call today and what's at risk." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {policies.isPending ? (
          Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-[104px] rounded-xl" />
          ))
        ) : (
          <>
            <StatCard
              label="Overdue"
              value={stats.overdue}
              tone="overdue"
              to="/renewals"
              search={{ tab: "overdue" }}
            />
            <StatCard
              label="Due in 7 days"
              value={stats.d7}
              tone="soon"
              to="/renewals"
              search={{ tab: "next7" }}
            />
            <StatCard
              label="Due in 15 days"
              value={stats.d15}
              tone="due"
              to="/renewals"
              search={{ tab: "next30" }}
            />
            <StatCard
              label="Due in 30 days"
              value={stats.d30}
              tone="due"
              to="/renewals"
              search={{ tab: "next30" }}
            />
            <StatCard
              label="Renewed this month"
              value={renewed.data ?? "Unavailable"}
              {...(nestApiEnabled ? { hint: "Not yet supported by the NestJS API" } : {})}
              tone="renewed"
            />
            <StatCard label="Open policies" value={stats.active} />
            <StatCard
              label="Premium at risk"
              value={formatINRShort(stats.atRisk)}
              hint="Overdue and due in 30 days"
            />
            <StatCard
              label="Calls due today"
              value={stats.callList.length}
              to="/renewals"
              search={{ tab: "today" }}
            />
          </>
        )}
      </div>

      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Today's call list</h2>
          <Link
            to="/renewals"
            search={{ tab: "today" }}
            className="text-sm font-medium text-primary hover:underline"
          >
            View all
          </Link>
        </div>
        {policies.isPending ? (
          <QueueSkeleton />
        ) : stats.callList.length === 0 ? (
          <EmptyState
            title="No calls due today"
            description="Everyone due this week has been called or has a follow-up date later on."
            action={{ label: "Open renewals", to: "/renewals" }}
          />
        ) : (
          <QueueList items={stats.callList.slice(0, 10)} />
        )}
      </section>

      <section className="mt-8 rounded-xl border bg-card p-4">
        <h2 className="mb-4 text-lg font-semibold">Renewals by month</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart} margin={{ left: -20, right: 8 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis
                dataKey="month"
                tickLine={false}
                axisLine={false}
                fontSize={12}
                stroke="var(--muted-foreground)"
              />
              <YAxis
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                fontSize={12}
                stroke="var(--muted-foreground)"
              />
              <Tooltip
                cursor={{ fill: "var(--muted)" }}
                contentStyle={{ borderRadius: 8, border: "1px solid var(--border)", fontSize: 13 }}
              />
              <Bar dataKey="renewals" name="Renewals" fill="var(--primary)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </>
  );
}
