import type { Customer } from "@/lib/workspace-types";
import type { QueueItem } from "@/features/renewals/api";
import type { PolicyStatus } from "@/lib/urgency";

export interface ApiPolicy {
  id: string;
  customer_id: string;
  policy_number: string;
  insurer_name: string;
  policy_type: string;
  premium_amount: number | string;
  start_date: string | null;
  renewal_date: string;
  status?: PolicyStatus | null;
  last_call?: QueueItem["last_call"];
  next_followup_date?: string | null;
}

export function normalizeApiPolicy(
  policy: ApiPolicy,
  customersById: Map<string, Customer>,
): QueueItem {
  const customer = customersById.get(policy.customer_id);
  if (!customer) throw new Error(`Customer data is missing for policy ${policy.policy_number}.`);
  return {
    ...policy,
    start_date: policy.start_date ?? "",
    premium_amount: Number(policy.premium_amount),
    status: policy.status ?? "Active",
    customer: { ...customer, assigned_agent_id: null },
    last_call: policy.last_call ?? null,
    next_followup_date: policy.next_followup_date ?? null,
  };
}
