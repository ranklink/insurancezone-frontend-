// @refresh reset
import { sessionGeneration, isCurrentCacheSession } from "@/lib/session-cache";
import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Customer, CustomerInput } from "@/lib/temporary-workspace";
import { withCustomerDefaults } from "@/features/customers/model";
import { useServerFn } from "@tanstack/react-start";
import { getCustomers, saveCustomerRecord } from "@/lib/renewdesk.functions";
import { nestApiEnabled, nestApiList, nestApiRequest } from "@/lib/nestjs-api";
import {
  normalizeApiCustomer,
  type ApiCustomer,
} from "@/features/customers/normalize-api-customer";

export const customersQuery = queryOptions({
  queryKey: ["customers"],
  queryFn: async () =>
    nestApiEnabled
      ? (await nestApiList<ApiCustomer>("/customers")).map(normalizeApiCustomer)
      : getCustomers().then((customers) => customers.map(normalizeApiCustomer)),
  staleTime: 60_000,
  retry: false,
  refetchOnWindowFocus: false,
});
export function useSaveCustomer() {
  const save = useServerFn(saveCustomerRecord);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ input, id }: { input: CustomerInput; id?: string }) =>
      nestApiEnabled
        ? nestApiRequest<ApiCustomer>(id ? `/customers/${id}` : "/customers", {
            method: id ? "PATCH" : "POST",
            body: JSON.stringify(input),
          }).then(normalizeApiCustomer)
        : save({ data: { input, ...(id ? { id } : {}) } }),
    onMutate: async ({ input, id }) => {
      const generation = sessionGeneration(qc);
      await qc.cancelQueries(customersQuery);
      const previous = qc.getQueryData(customersQuery.queryKey);
      const optimistic = withCustomerDefaults({ ...input, id: id ?? "pending" });
      if (isCurrentCacheSession(qc, generation))
        qc.setQueryData(customersQuery.queryKey, (old = []) =>
          id ? old.map((c) => (c.id === id ? optimistic : c)) : [...old, optimistic],
        );
      return { previous, generation };
    },
    onError: (error, _variables, context) => {
      if (!isCurrentCacheSession(qc, context?.generation)) return;
      qc.setQueryData(customersQuery.queryKey, context?.previous ?? []);
      toast.error(error.message);
    },
    onSuccess: (_data, _variables, context) => {
      if (isCurrentCacheSession(qc, context?.generation)) toast.success("Customer saved.");
    },
    onSettled: (_data, _error, _variables, context) => {
      if (!isCurrentCacheSession(qc, context?.generation)) return;
      void qc.invalidateQueries(customersQuery);
      void qc.invalidateQueries({ queryKey: ["policies"] });
    },
  });
}
