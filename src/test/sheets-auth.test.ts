import { beforeEach, describe, expect, it, vi } from "vitest";
import { exampleRow } from "./report-fixture";

const state = vi.hoisted(() => ({ signedIn: false, work: vi.fn() }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({
  requireSupabaseAuth: () => {
    if (!state.signedIn) throw new Error("Unauthorized");
  },
}));
vi.mock("@/lib/sheets.server", () => ({
  readTabs: (...args: unknown[]) => state.work(...args),
  appendRow: (...args: unknown[]) => state.work(...args),
  updateCells: (...args: unknown[]) => state.work(...args),
  appendImport: (...args: unknown[]) => state.work(...args),
  TABS: {
    customers: { name: "Customers", cols: ["id", "full_name"] },
    policies: { name: "Policies", cols: ["id", "customer_id", "policy_number"] },
  },
  SPREADSHEET_ID: "connected-workspace",
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let guards: (() => void)[] = [];
    let validate: ((data: unknown) => unknown) | undefined;
    const builder = {
      middleware: (items: (() => void)[]) => {
        guards = items;
        return builder;
      },
      validator: (fn: (data: unknown) => unknown) => {
        validate = fn;
        return builder;
      },
      handler:
        (fn: (input: { data: unknown; context: unknown }) => unknown) =>
        async (input?: { data: unknown }) => {
          for (const guard of guards) guard();
          const context = {
            userId: "user-1",
            supabase: {
              from: () => ({
                select: () => ({
                  eq: () => ({ maybeSingle: async () => ({ data: { name: "Agent" } }) }),
                }),
              }),
            },
          };
          return fn({ data: validate ? validate(input?.data) : input?.data, context });
        },
    };
    return builder;
  },
}));

import {
  getQueue,
  getRenewedThisMonth,
  getCustomers,
  saveCustomerRecord,
  savePolicyRecord,
  logCall,
  markRenewed,
  importReport,
} from "@/lib/renewdesk.functions";

const emptyData = () => ({
  customers: [],
  policies: [],
  callLogs: [],
  policyTerms: [],
  numbers: [],
});
beforeEach(() => {
  state.signedIn = false;
  state.work.mockReset().mockImplementation((keys: unknown, _id?: unknown, mode?: unknown) => {
    if (mode === "import") {
      const grid = (sheetId: number, title: string, headers: string[]) => ({
        properties: { sheetId, title, gridProperties: { columnCount: 26 } },
        data: [{ rowData: [{ values: headers.map((formattedValue) => ({ formattedValue })) }] }],
      });
      return {
        spreadsheetId: "connected-workspace",
        customers: grid(1, "Customers", ["id", "full_name"]),
        policies: grid(2, "Policies", ["id", "customer_id", "policy_number"]),
        numbers: [],
      };
    }
    if (Array.isArray(keys))
      return Object.fromEntries(
        keys.map((key) => [
          key,
          key === "customers"
            ? [{ id: "C-1", full_name: "Customer", _row: "2" }]
            : key === "policies"
              ? [
                  {
                    id: "P-1",
                    customer_id: "C-1",
                    policy_number: "P-1",
                    renewal_date: "2026-12-15",
                    start_date: "2026-01-01",
                    premium_amount: "100",
                    _row: "2",
                  },
                ]
              : [],
        ]),
      );
    return emptyData();
  });
});

const customer = {
  full_name: "Fictional Customer",
  phone: "9876543210",
  email: "",
  address: "",
  notes: "",
};
const policy = {
  customer_id: "C-1",
  policy_number: "P-2",
  insurer_name: "Example",
  policy_type: "Motor",
  premium_amount: 1000,
  start_date: "2026-01-01",
  renewal_date: "2027-01-01",
  status: "Active",
};
const calls: Record<string, () => Promise<unknown>> = {
  queue: () => getQueue(),
  customers: () => getCustomers(),
  renewedCount: () => getRenewedThisMonth(),
  customerSave: () => saveCustomerRecord({ data: { input: customer } }),
  policySave: () => savePolicyRecord({ data: { input: policy } }),
  callSave: () =>
    logCall({
      data: {
        policy_id: "P-1",
        customer_id: "C-1",
        outcome: "No Answer",
        response: null,
        next_followup_date: null,
        notes: "",
      },
    }),
  renewalSave: () =>
    markRenewed({ data: { policy_id: "P-1", new_renewal_date: "2027-12-15", new_premium: 1000 } }),
  reportImport: () =>
    importReport({
      data: { authorized: true, report: { rows: [exampleRow()], insurer: "Example" } },
    }),
};

describe("Production Google Sheet authentication", () => {
  for (const [name, call] of Object.entries(calls)) {
    it(`rejects anonymous ${name} before touching Sheets`, async () => {
      await expect(call()).rejects.toThrow("Unauthorized");
      expect(state.work).not.toHaveBeenCalled();
    });
    it(`permits authenticated ${name}`, async () => {
      state.signedIn = true;
      await expect(call()).resolves.toBeDefined();
      expect(state.work).toHaveBeenCalled();
    });
  }
});
