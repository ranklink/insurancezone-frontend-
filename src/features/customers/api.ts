// @refresh reset
import { sessionGeneration, isCurrentCacheSession } from "@/lib/session-cache";
import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { CustomerInput } from "@/lib/workspace-types";
import { withCustomerDefaults } from "@/features/customers/model";
import { nestApiList, nestApiRequest } from "@/lib/nestjs-api";
import {
  normalizeApiCustomer,
  type ApiCustomer,
} from "@/features/customers/normalize-api-customer";

export const customersQuery = queryOptions({
  queryKey: ["customers"],
  queryFn: async ({ signal }) =>
    (await nestApiList<ApiCustomer>("/customers", signal)).map(normalizeApiCustomer),
  staleTime: 60_000,
  retry: false,
  refetchOnWindowFocus: false,
});
export function useSaveCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ input, id }: { input: CustomerInput; id?: string }) =>
      nestApiRequest<ApiCustomer>(id ? `/customers/${encodeURIComponent(id)}` : "/customers", {
        method: id ? "PATCH" : "POST",
        body: JSON.stringify(input),
      }).then(normalizeApiCustomer),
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
