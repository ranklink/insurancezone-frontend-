// @refresh reset
import { sessionGeneration, isCurrentCacheSession } from "@/lib/session-cache";
// Imported custom hooks can change their internal hook order during an update.
// Remount consumers rather than reusing a mutation's old React hook slots.
import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { customersQuery } from "@/features/customers/api";
import type { PolicyStatus } from "@/lib/urgency";
import { formatDate } from "@/lib/format";
import type { PolicyInput } from "@/lib/workspace-types";
import { supabase } from "@/integrations/supabase/client";
import { nestApiList, nestApiRequest } from "@/lib/nestjs-api";
import { normalizeApiPolicy, type ApiPolicy } from "@/features/renewals/normalize-api-policy";

export type CallOutcome = "Connected" | "No Answer" | "Busy" | "Wrong Number" | "Call Back Later";
export type CallResponse =
  "Will Renew" | "Needs Time" | "Not Interested" | "Switched Insurer" | "Already Renewed";

export const OUTCOME_LABELS: Record<CallOutcome, string> = {
  Connected: "Connected",
  "No Answer": "No answer",
  Busy: "Busy",
  "Wrong Number": "Wrong number",
  "Call Back Later": "Call back later",
};
export const RESPONSE_LABELS: Record<CallResponse, string> = {
  "Will Renew": "Will renew",
  "Needs Time": "Needs time",
  "Not Interested": "Not interested",
  "Switched Insurer": "Switched insurer",
  "Already Renewed": "Already renewed",
};

export interface QueueItem {
  id: string;
  policy_number: string;
  insurer_name: string;
  policy_type: string;
  premium_amount: number;
  start_date: string;
  renewal_date: string;
  status: PolicyStatus;
  customer: {
    id: string;
    full_name: string;
    phone: string;
    whatsapp?: string | undefined;
    assigned_agent_id: string | null;
  };
  last_call: {
    outcome: CallOutcome;
    called_at: string;
    next_followup_date: string | null;
    response: CallResponse | null;
  } | null;
  next_followup_date: string | null;
}

export const policiesQuery = queryOptions({
  queryKey: ["policies", "queue"],
  queryFn: async ({ client, signal }) => {
    const [policies, customers] = await Promise.all([
      nestApiList<ApiPolicy>("/workspace/policies", signal),
      client.fetchQuery(customersQuery),
    ]);
    const customersById = new Map(customers.map((customer) => [customer.id, customer]));
    return policies.map((policy) => normalizeApiPolicy(policy, customersById));
  },
  staleTime: 60_000,
  retry: false,
  refetchOnWindowFocus: false,
});

export const renewedThisMonthQuery = queryOptions({
  queryKey: ["policy_terms", "this-month"],
  queryFn: () => nestApiRequest<number>("/renewals/count-this-month"),
  staleTime: 60_000,
});

export const agentsQuery = queryOptions({
  queryKey: ["profiles"],
  queryFn: () => nestApiRequest<{ id: string; name: string }[]>("/auth/agents"),
});

export const meQuery = queryOptions({
  queryKey: ["me"],
  queryFn: async () => {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error) throw error;
    if (!user) throw new Error("Your session has expired. Sign in again.");
    const account = await nestApiRequest<{ isAdmin: boolean }>("/auth/me");
    return {
      id: user.id,
      email: user.email ?? "",
      name: user.user_metadata["name"] ?? user.email ?? "",
      isAdmin: account.isAdmin,
    };
  },
  staleTime: 60_000,
});

export function useSavePolicy() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ input, id }: { input: PolicyInput; id?: string }) => {
      const saved = await nestApiRequest<ApiPolicy>(
        id ? `/policies/${encodeURIComponent(id)}` : "/policies",
        {
          method: id ? "PATCH" : "POST",
          body: JSON.stringify({ ...input, premium_amount: String(input.premium_amount) }),
        },
      );
      const customers = qc.getQueryData(customersQuery.queryKey) ?? [];
      return normalizeApiPolicy(
        saved,
        new Map(customers.map((customer) => [customer.id, customer])),
      );
    },
    onMutate: async ({ input, id }) => {
      const generation = sessionGeneration(qc);
      await qc.cancelQueries({ queryKey: policiesQuery.queryKey });
      const previous = qc.getQueryData(policiesQuery.queryKey);
      const customer = (qc.getQueryData(customersQuery.queryKey) ?? []).find(
        (item) => item.id === input.customer_id,
      );
      if (customer && isCurrentCacheSession(qc, generation)) {
        const prior = previous?.find((item) => item.id === id);
        const optimistic: QueueItem = {
          ...input,
          id: id ?? `pending-${crypto.randomUUID()}`,
          customer: { ...customer, assigned_agent_id: null },
          last_call: prior?.last_call ?? null,
          next_followup_date: prior?.next_followup_date ?? null,
        };
        qc.setQueryData(policiesQuery.queryKey, (old = []) =>
          id ? old.map((item) => (item.id === id ? optimistic : item)) : [...old, optimistic],
        );
      }
      return { previous, generation };
    },
    onError: (error, _variables, context) => {
      if (!isCurrentCacheSession(qc, context?.generation)) return;
      if (context?.previous) qc.setQueryData(policiesQuery.queryKey, context.previous);
      toast.error(error.message);
    },
    onSuccess: (_data, { id }, context) => {
      if (isCurrentCacheSession(qc, context?.generation))
        toast.success(id ? "Policy updated." : "Policy added.");
    },
    onSettled: (_data, _error, _variables, context) => {
      if (!isCurrentCacheSession(qc, context?.generation)) return;
      void qc.invalidateQueries({ queryKey: policiesQuery.queryKey });
    },
  });
}

export interface LogCallInput {
  policy: QueueItem;
  outcome: CallOutcome;
  response: CallResponse | null;
  next_followup_date: string | null;
  notes: string;
}

export function useLogCall() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: LogCallInput) => {
      await nestApiRequest(`/policies/${encodeURIComponent(input.policy.id)}/calls`, {
        method: "POST",
        body: JSON.stringify({
          outcome: input.outcome,
          response: input.response,
          next_followup_date: input.next_followup_date,
          notes: input.notes,
        }),
      });
    },
    onMutate: async (input) => {
      const generation = sessionGeneration(qc);
      await qc.cancelQueries({ queryKey: policiesQuery.queryKey });
      const prev = qc.getQueryData(policiesQuery.queryKey);
      if (isCurrentCacheSession(qc, generation))
        qc.setQueryData(policiesQuery.queryKey, (old) =>
          old?.map((p) =>
            p.id === input.policy.id
              ? {
                  ...p,
                  next_followup_date: input.next_followup_date,
                  last_call: {
                    outcome: input.outcome,
                    response: input.response,
                    called_at: new Date().toISOString(),
                    next_followup_date: input.next_followup_date,
                  },
                }
              : p,
          ),
        );
      return { prev, generation };
    },
    onError: (err, _i, ctx) => {
      if (!isCurrentCacheSession(qc, ctx?.generation)) return;
      if (ctx?.prev) qc.setQueryData(policiesQuery.queryKey, ctx.prev);
      toast.error(err.message);
    },
    onSuccess: (_d, input, ctx) => {
      if (!isCurrentCacheSession(qc, ctx?.generation)) return;
      toast.success(
        input.next_followup_date
          ? `Call saved. Next follow-up ${formatDate(input.next_followup_date)}.`
          : "Call saved.",
      );
    },
    onSettled: (_data, _error, _input, ctx) => {
      if (isCurrentCacheSession(qc, ctx?.generation))
        return qc.invalidateQueries({ queryKey: policiesQuery.queryKey });
      return undefined;
    },
  });
}

export interface RenewInput {
  policy: QueueItem;
  new_renewal_date: string;
  new_premium: number;
}

export function useMarkRenewed() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: RenewInput) => {
      await nestApiRequest(`/policies/${encodeURIComponent(input.policy.id)}/renewals`, {
        method: "POST",
        body: JSON.stringify({
          new_renewal_date: input.new_renewal_date,
          new_premium: String(input.new_premium),
          expected_renewal_date: input.policy.renewal_date,
        }),
      });
    },
    onMutate: async (input) => {
      const generation = sessionGeneration(qc);
      await qc.cancelQueries({ queryKey: policiesQuery.queryKey });
      const prev = qc.getQueryData(policiesQuery.queryKey);
      if (isCurrentCacheSession(qc, generation))
        qc.setQueryData(policiesQuery.queryKey, (old) =>
          old?.map((p) =>
            p.id === input.policy.id
              ? {
                  ...p,
                  start_date: p.renewal_date,
                  renewal_date: input.new_renewal_date,
                  premium_amount: input.new_premium,
                  status: "Renewed" as const,
                  next_followup_date: null,
                }
              : p,
          ),
        );
      return { prev, generation };
    },
    onError: (err, _i, ctx) => {
      if (!isCurrentCacheSession(qc, ctx?.generation)) return;
      if (ctx?.prev) qc.setQueryData(policiesQuery.queryKey, ctx.prev);
      toast.error(err.message);
    },
    onSuccess: (_d, input, ctx) => {
      if (isCurrentCacheSession(qc, ctx?.generation))
        toast.success(`Renewed. Next renewal ${formatDate(input.new_renewal_date)}.`);
    },
    onSettled: (_data, _error, _input, ctx) => {
      if (!isCurrentCacheSession(qc, ctx?.generation)) return;
      qc.invalidateQueries({ queryKey: policiesQuery.queryKey });
      qc.invalidateQueries({ queryKey: renewedThisMonthQuery.queryKey });
    },
  });
}
