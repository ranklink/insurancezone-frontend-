import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Pencil, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState, PageHeader } from "@/components/app/Layout";
import { StatusBadge } from "@/components/app/StatusBadge";
import { customersQuery } from "@/features/customers/api";
import { policiesQuery, useSavePolicy } from "@/features/renewals/api";
import type { QueueItem } from "@/features/renewals/api";
import type { PolicyInput } from "@/lib/temporary-workspace";
import { formatDate, formatINR, toISODate } from "@/lib/format";
import { statusFor, type PolicyStatus } from "@/lib/urgency";

const STATUSES: PolicyStatus[] = [
  "Active",
  "Renewal Due",
  "Overdue",
  "Renewed",
  "Lapsed",
  "Cancelled",
];
const EMPTY_POLICIES: QueueItem[] = [];
const blank: PolicyInput = {
  customer_id: "",
  policy_number: "",
  insurer_name: "",
  policy_type: "",
  premium_amount: 0,
  start_date: "",
  renewal_date: "",
  status: "Active",
};

export const Route = createFileRoute("/_authenticated/policies")({
  component: Policies,
  head: () => ({
    meta: [
      { title: "Policies · RenewDesk" },
      { name: "description", content: "Manage customer policies and coverage details." },
    ],
  }),
});

function Policies() {
  const policiesQueryResult = useQuery(policiesQuery);
  const customers = useQuery(customersQuery);
  const policies = policiesQueryResult.data ?? EMPTY_POLICIES;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [editing, setEditing] = useState<QueueItem | "new" | null>(null);
  const [form, setForm] = useState<PolicyInput>(blank);
  const save = useSavePolicy();
  const today = toISODate(new Date());

  const filtered = useMemo(
    () =>
      policies.filter((policy) => {
        const query = search.trim().toLowerCase();
        const matchesSearch =
          !query ||
          `${policy.policy_number} ${policy.customer.full_name} ${policy.insurer_name} ${policy.policy_type}`
            .toLowerCase()
            .includes(query);
        return matchesSearch && (status === "all" || statusFor(policy, today) === status);
      }),
    [policies, search, status, today],
  );

  const begin = (policy: QueueItem | "new") => {
    save.reset();
    setEditing(policy);
    setForm(
      policy === "new"
        ? {
            ...blank,
            customer_id: customers.data?.[0]?.id ?? "",
            start_date: today,
            renewal_date: today,
          }
        : {
            customer_id: policy.customer.id,
            policy_number: policy.policy_number,
            insurer_name: policy.insurer_name,
            policy_type: policy.policy_type,
            premium_amount: policy.premium_amount,
            start_date: policy.start_date,
            renewal_date: policy.renewal_date,
            status: policy.status,
          },
    );
  };
  const update = <K extends keyof PolicyInput>(key: K, value: PolicyInput[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  if (editing)
    return (
      <>
        <PageHeader
          title={editing === "new" ? "Add policy" : "Edit policy"}
          description="Keep policy and renewal details up to date."
        />
        <form
          className="max-w-3xl space-y-5"
          onSubmit={async (event) => {
            event.preventDefault();
            try {
              await save.mutateAsync({
                input: {
                  ...form,
                  policy_number: form.policy_number.trim(),
                  insurer_name: form.insurer_name.trim(),
                  policy_type: form.policy_type.trim(),
                },
                ...(editing === "new" ? {} : { id: editing.id }),
              });
              setEditing(null);
            } catch {
              /* Mutation reports the failure. */
            }
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="policy-customer">Customer</Label>
              <Select
                value={form.customer_id}
                onValueChange={(value) => update("customer_id", value)}
              >
                <SelectTrigger id="policy-customer" className="h-11">
                  <SelectValue placeholder="Choose a customer" />
                </SelectTrigger>
                <SelectContent>
                  {(customers.data ?? []).map((customer) => (
                    <SelectItem key={customer.id} value={customer.id}>
                      {customer.full_name} · {customer.phone || "No phone"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {customers.isError ? (
                <p role="alert" className="text-sm text-destructive">
                  Customers could not be loaded. {customers.error.message}
                </p>
              ) : null}
              {customers.data?.length === 0 && !customers.isError ? (
                <p className="text-sm text-muted-foreground">
                  Add a customer before creating a policy.
                </p>
              ) : null}
            </div>
            <Field
              id="policy-number"
              label="Policy number"
              required
              value={form.policy_number}
              maxLength={100}
              onChange={(value) => update("policy_number", value)}
            />
            <Field
              id="insurer"
              label="Insurer"
              required
              value={form.insurer_name}
              maxLength={120}
              onChange={(value) => update("insurer_name", value)}
            />
            <Field
              id="policy-type"
              label="Policy type"
              required
              value={form.policy_type}
              maxLength={100}
              onChange={(value) => update("policy_type", value)}
            />
            <Field
              id="premium"
              label="Premium (₹)"
              required
              type="number"
              min="0.01"
              step="0.01"
              value={form.premium_amount || ""}
              onChange={(value) => update("premium_amount", Number(value))}
            />
            <Field
              id="start-date"
              label="Start date"
              required
              type="date"
              value={form.start_date}
              onChange={(value) => update("start_date", value)}
            />
            <Field
              id="renewal-date"
              label="Renewal date"
              required
              type="date"
              min={form.start_date}
              value={form.renewal_date}
              onChange={(value) => update("renewal_date", value)}
            />
            <div className="space-y-2">
              <Label htmlFor="policy-status">Status</Label>
              <Select
                value={form.status}
                onValueChange={(value) => update("status", value as PolicyStatus)}
              >
                <SelectTrigger id="policy-status" className="h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUSES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {value}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {save.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {save.error.message}
            </p>
          ) : null}
          <div className="flex gap-3 border-t pt-5">
            <Button
              type="submit"
              className="h-11"
              disabled={save.isPending || !customers.data?.length}
            >
              {save.isPending ? "Saving…" : "Save policy"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={save.isPending}
              onClick={() => setEditing(null)}
            >
              Cancel
            </Button>
          </div>
        </form>
      </>
    );

  return (
    <>
      <PageHeader
        title="Policies"
        description={`${policies.length} ${policies.length === 1 ? "policy" : "policies"}`}
        action={
          <Button className="h-11" onClick={() => begin("new")} disabled={!customers.data?.length}>
            <Plus />
            Add policy
          </Button>
        }
      />
      {!customers.data?.length && !customers.isPending ? (
        <p className="mb-4 text-sm text-muted-foreground">
          Add a customer before creating a policy.
        </p>
      ) : null}
      {customers.isError ? (
        <p
          role="alert"
          className="mb-4 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
        >
          Customer API error. {customers.error.message}
        </p>
      ) : null}
      <div className="mb-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted-foreground" />
          <Input
            aria-label="Search policies"
            placeholder="Search policy, customer, insurer"
            className="h-11 pl-10"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger aria-label="Filter by status" className="h-11">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUSES.map((value) => (
              <SelectItem key={value} value={value}>
                {value}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {policiesQueryResult.isPending ? (
        <p role="status" className="py-12 text-center text-sm text-muted-foreground">
          Loading policies…
        </p>
      ) : policiesQueryResult.isError ? (
        <div role="alert" className="rounded-xl border border-destructive/30 p-6 text-center">
          <h2 className="font-semibold">Policies could not be loaded</h2>
          <p className="mt-2 text-sm text-muted-foreground">{policiesQueryResult.error.message}</p>
          <Button
            className="mt-4 h-11"
            variant="outline"
            onClick={() => void policiesQueryResult.refetch()}
          >
            Try again
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={search || status !== "all" ? "No matching policies" : "No policies yet"}
          description={
            search || status !== "all"
              ? "Try changing your search or status filter."
              : "Add a policy or import a business report to get started."
          }
        />
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-y bg-muted text-muted-foreground">
                <tr>
                  <th className="p-3 font-medium">Policy</th>
                  <th className="p-3 font-medium">Customer</th>
                  <th className="p-3 font-medium">Premium</th>
                  <th className="p-3 font-medium">Renewal</th>
                  <th className="p-3 font-medium">Status</th>
                  <th className="p-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((policy) => (
                  <tr key={policy.id} className="border-b">
                    <td className="p-3">
                      <div className="font-medium">{policy.policy_number}</div>
                      <div className="text-xs text-muted-foreground">
                        {policy.policy_type} · {policy.insurer_name}
                      </div>
                    </td>
                    <td className="p-3">{policy.customer.full_name}</td>
                    <td className="whitespace-nowrap p-3 tabular-nums">
                      {formatINR(policy.premium_amount)}
                    </td>
                    <td className="whitespace-nowrap p-3 tabular-nums">
                      {formatDate(policy.renewal_date)}
                    </td>
                    <td className="p-3">
                      <StatusBadge policy={policy} today={today} />
                    </td>
                    <td className="p-3">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-11"
                        aria-label={`Edit ${policy.policy_number}`}
                        onClick={() => begin(policy)}
                      >
                        <Pencil className="size-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="space-y-3 md:hidden">
            {filtered.map((policy) => (
              <article key={policy.id} className="rounded-xl border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="break-all font-semibold">{policy.policy_number}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {policy.policy_type} · {policy.insurer_name}
                    </p>
                  </div>
                  <StatusBadge policy={policy} today={today} />
                </div>
                <p className="mt-3 text-sm">{policy.customer.full_name}</p>
                <div className="mt-1 flex justify-between text-sm">
                  <span className="text-muted-foreground">Premium</span>
                  <span className="tabular-nums">{formatINR(policy.premium_amount)}</span>
                </div>
                <div className="mt-1 flex justify-between text-sm">
                  <span className="text-muted-foreground">Renewal</span>
                  <span className="tabular-nums">{formatDate(policy.renewal_date)}</span>
                </div>
                <Button
                  variant="outline"
                  className="mt-4 h-11 w-full"
                  onClick={() => begin(policy)}
                >
                  <Pencil />
                  Edit policy
                </Button>
              </article>
            ))}
          </div>
        </>
      )}
    </>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  required,
  maxLength,
  type = "text",
  min,
  step,
}: {
  id: string;
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  required?: boolean;
  maxLength?: number;
  type?: string;
  min?: string;
  step?: string;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        required={required}
        maxLength={maxLength}
        type={type}
        min={min}
        step={step}
        className="h-11"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
