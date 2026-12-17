// @refresh reset
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { customersQuery } from "@/features/customers/api";
import { policiesQuery, type QueueItem } from "@/features/renewals/api";
import { policyValues, type ReportImport } from "@/lib/business-report";
import { importReport } from "@/lib/renewdesk.functions";
import type { Customer } from "@/lib/temporary-workspace";
import { withCustomerDefaults } from "@/features/customers/model";
import { nestApiEnabled } from "@/lib/nestjs-api";
import { isCurrentCacheSession, sessionGeneration } from "@/lib/session-cache";

export function useImportReport() {
  const save = useServerFn(importReport);
  const client = useQueryClient();
  return useMutation({
    mutationKey: ["policy-report-import"],
    mutationFn: (data: ReportImport) =>
      nestApiEnabled
        ? Promise.reject(new Error("Report import is not available in the NestJS API yet."))
        : save({ data: { authorized: true, report: data } }),
    retry: false,
    gcTime: 0,
    onMutate: async ({ rows, insurer }) => {
      const generation = sessionGeneration(client);
      const prefix = "pending-import-" + crypto.randomUUID() + "-";
      await Promise.all([
        client.cancelQueries(customersQuery),
        client.cancelQueries(policiesQuery),
      ]);
      if (!isCurrentCacheSession(client, generation)) throw new Error("Session ended.");
      const pending: { customer: Customer; item: QueueItem }[] = rows.map((row, i) => {
        const { policy, customerName } = policyValues(row, insurer);
        const id = prefix + i;
        const customer = withCustomerDefaults({
          id,
          full_name: customerName,
          phone: "",
          email: "",
          address: "",
          notes: "",
          vehicle_type: row.vehicle_type,
          vehicle_registration: row.regn_no,
          vehicle_make: row.vehicle_make,
          vehicle_model: row.vehicle_model,
          expiry_date: policy.renewal_date,
          ncb_percent: row.ncb_percent,
          od_premium: row.od_prem,
          tp_premium: row.tp_prem,
          total_premium: row.premium_amount,
        });
        const item: QueueItem = {
          id,
          policy_number: policy.policy_number,
          policy_type: policy.policy_type,
          insurer_name: insurer,
          start_date: policy.start_date,
          renewal_date: policy.renewal_date,
          status: policy.status,
          premium_amount: Number(policy.premium_amount),
          customer: { ...customer, assigned_agent_id: null },
          last_call: null,
          next_followup_date: null,
        };
        return { customer, item };
      });
      client.setQueryData(customersQuery.queryKey, (old) =>
        old?.concat(pending.map((p) => p.customer)),
      );
      client.setQueryData(policiesQuery.queryKey, (old) => old?.concat(pending.map((p) => p.item)));
      return { generation, prefix };
    },
    onSettled: async (_, error, _input, ctx) => {
      if (!ctx || !isCurrentCacheSession(client, ctx.generation)) return;
      // Remove only this batch, keeping any concurrent edits intact.
      const keep = (record: { id: string }) => !record.id.startsWith(ctx.prefix);
      client.setQueryData(customersQuery.queryKey, (old) => old?.filter(keep));
      client.setQueryData(policiesQuery.queryKey, (old) => old?.filter(keep));
      if (!error)
        await Promise.all([
          client.invalidateQueries({ queryKey: customersQuery.queryKey, refetchType: "all" }),
          client.invalidateQueries({ queryKey: policiesQuery.queryKey, refetchType: "all" }),
        ]);
    },
  });
}
