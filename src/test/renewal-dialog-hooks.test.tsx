import { StrictMode, useCallback } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CallLogDialog } from "@/features/renewals/CallLogDialog";
import { RenewalDialog } from "@/features/renewals/RenewalDialog";
import type { QueueItem } from "@/features/renewals/api";

vi.mock("@tanstack/react-start", () => ({
  useServerFn: (fn: (...args: unknown[]) => unknown) => useCallback(fn, [fn]),
}));
vi.mock("@/lib/renewdesk.functions", () => ({
  getQueue: vi.fn(),
  getRenewedThisMonth: vi.fn(),
  logCall: vi.fn(),
  markRenewed: vi.fn(),
  savePolicyRecord: vi.fn(),
}));

afterEach(cleanup);

const policy: QueueItem = {
  id: "policy-1",
  policy_number: "TEST-1",
  insurer_name: "Test insurer",
  policy_type: "Motor",
  premium_amount: 10000,
  start_date: "2026-01-01",
  renewal_date: "2027-01-01",
  status: "Active",
  customer: {
    id: "customer-1",
    full_name: "Test customer",
    phone: "9876543210",
    assigned_agent_id: null,
  },
  last_call: null,
  next_followup_date: null,
};

describe("Renewal dialog hook lifecycle", () => {
  for (const Dialog of [CallLogDialog, RenewalDialog]) {
    it(`${Dialog.name} keeps hook order stable when selecting, clearing and changing a policy`, () => {
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      const onOpenChange = vi.fn();
      const view = (selected: QueueItem | null) => (
        <StrictMode>
          <QueryClientProvider client={client}>
            <Dialog policy={selected} open={selected !== null} onOpenChange={onOpenChange} />
          </QueryClientProvider>
        </StrictMode>
      );
      const { rerender } = render(view(null));
      expect(() => {
        rerender(view(policy));
        rerender(view(null));
        rerender(view({ ...policy, id: "policy-2" }));
        rerender(view(null));
      }).not.toThrow();
      client.clear();
    });
  }
});
