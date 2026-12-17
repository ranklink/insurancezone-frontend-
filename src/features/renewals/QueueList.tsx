import { useState } from "react";
import { CheckCircle2, PhoneCall } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/app/StatusBadge";
import { CallButton, WhatsAppButton } from "@/components/app/ContactButtons";
import { whatsappNumber, formatDate, formatINR, toISODate } from "@/lib/format";
import { OUTCOME_LABELS, type QueueItem } from "./api";
import { CallLogDialog } from "./CallLogDialog";
import { RenewalDialog } from "./RenewalDialog";
import { nestApiEnabled } from "@/lib/nestjs-api";

function LastCall({ p }: { p: QueueItem }) {
  if (!p.last_call) return <span className="text-muted-foreground">Not called yet</span>;
  return (
    <span>
      {OUTCOME_LABELS[p.last_call.outcome]}
      <span className="block text-xs text-muted-foreground tabular-nums">
        {formatDate(p.last_call.called_at.slice(0, 10))}
        {p.next_followup_date ? ` · Follow-up ${formatDate(p.next_followup_date)}` : ""}
      </span>
    </span>
  );
}

export function QueueList({
  items,
  showAgent,
}: {
  items: QueueItem[];
  showAgent?: Record<string, string>;
}) {
  const today = toISODate(new Date());
  const [logFor, setLogFor] = useState<QueueItem | null>(null);
  const [renewFor, setRenewFor] = useState<QueueItem | null>(null);

  const actions = (p: QueueItem) => (
    <>
      <CallButton phone={p.customer.phone} name={p.customer.full_name} />
      <WhatsAppButton
        phone={whatsappNumber(p.customer)}
        name={p.customer.full_name}
        policyType={p.policy_type}
        renewalDate={p.renewal_date}
      />
      <Button
        size="sm"
        variant="outline"
        className="h-11 md:h-8"
        onClick={() => setLogFor(p)}
        disabled={nestApiEnabled}
        title={nestApiEnabled ? "Call logging is not available in the NestJS API yet." : undefined}
      >
        <PhoneCall /> Log call
      </Button>
      <Button
        size="sm"
        variant="outline"
        className="h-11 md:h-8"
        onClick={() => setRenewFor(p)}
        disabled={nestApiEnabled}
        title={
          nestApiEnabled ? "Renewal updates are not available in the NestJS API yet." : undefined
        }
      >
        <CheckCircle2 /> Mark renewed
      </Button>
    </>
  );

  return (
    <>
      {/* Desktop table */}
      <div className="hidden overflow-x-auto rounded-xl border bg-card md:block">
        <table className="w-full text-sm">
          <thead className="border-b bg-muted/50 text-left">
            <tr>
              {[
                "Customer",
                "Policy",
                "Insurer",
                "Renewal date",
                "Premium",
                "Last call",
                "Actions",
              ].map((h) => (
                <th
                  key={h}
                  scope="col"
                  className={`px-3 py-2.5 font-medium text-muted-foreground ${h === "Premium" ? "text-right" : ""}`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((p) => (
              <tr key={p.id} className="border-b align-top last:border-0">
                <td className="px-3 py-3">
                  <div className="font-medium">{p.customer.full_name}</div>
                  {showAgent ? (
                    <div className="text-xs text-muted-foreground">
                      {showAgent[p.customer.assigned_agent_id ?? ""] ?? "Unassigned"}
                    </div>
                  ) : null}
                </td>
                <td className="px-3 py-3">
                  <div>{p.policy_type}</div>
                  <div className="text-xs text-muted-foreground tabular-nums">
                    {p.policy_number}
                  </div>
                </td>
                <td className="px-3 py-3">{p.insurer_name}</td>
                <td className="px-3 py-3">
                  <div className="tabular-nums">{formatDate(p.renewal_date)}</div>
                  <StatusBadge policy={p} today={today} className="mt-1" />
                </td>
                <td className="px-3 py-3 text-right tabular-nums">{formatINR(p.premium_amount)}</td>
                <td className="px-3 py-3">
                  <LastCall p={p} />
                </td>
                <td className="px-3 py-3">
                  <div className="flex flex-wrap gap-1.5">{actions(p)}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <ul className="space-y-3 md:hidden">
        {items.map((p) => (
          <li key={p.id} className="rounded-xl border bg-card p-4">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
              <div className="min-w-0">
                <div className="truncate font-semibold">{p.customer.full_name}</div>
                <div className="truncate text-sm text-muted-foreground">
                  {p.policy_type} · {p.insurer_name}
                </div>
              </div>
              <StatusBadge policy={p} today={today} className="self-start" />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <div>
                <div className="text-xs text-muted-foreground">Premium</div>
                <div className="font-medium tabular-nums">{formatINR(p.premium_amount)}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Last call</div>
                <LastCall p={p} />
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 [&>*]:w-full">{actions(p)}</div>
          </li>
        ))}
      </ul>

      <CallLogDialog policy={logFor} open={!!logFor} onOpenChange={(o) => !o && setLogFor(null)} />
      <RenewalDialog
        policy={renewFor}
        open={!!renewFor}
        onOpenChange={(o) => !o && setRenewFor(null)}
      />
    </>
  );
}

export function QueueSkeleton() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 5 }).map((_, i) => (
        <Skeleton key={i} className="h-16 w-full rounded-xl" />
      ))}
    </div>
  );
}
