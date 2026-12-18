import { describe, expect, it } from "vitest";
import { collectCursorPages } from "@/lib/nestjs-api";
import { normalizeApiPolicy } from "@/features/renewals/normalize-api-policy";
import type { Customer } from "@/lib/workspace-types";
import { normalizeApiCustomer } from "@/features/customers/normalize-api-customer";

describe("NestJS API adapters", () => {
  it("rejects repeated cursors instead of loading indefinitely", async () => {
    await expect(
      collectCursorPages(async () => ({ items: [1], nextCursor: "same" })),
    ).rejects.toThrow("repeated page cursor");
  });
  it("collects every cursor page in order", async () => {
    const cursors: (string | null)[] = [];
    const items = await collectCursorPages(async (cursor) => {
      cursors.push(cursor);
      if (cursor === null) return { items: [1, 2], nextCursor: "next / page" };
      return { items: [3], nextCursor: null };
    });

    expect(items).toEqual([1, 2, 3]);
    expect(cursors).toEqual([null, "next / page"]);
  });

  it("normalizes nullable customer contact and profile fields", () => {
    expect(
      normalizeApiCustomer({
        id: "customer-2",
        full_name: "No details",
        phone: null,
        whatsapp: null,
        email: null,
        address: null,
        notes: null,
        vehicle_type: null,
        vehicle_registration: null,
        vehicle_make: null,
        vehicle_model: null,
        expiry_date: null,
        ncb_percent: null,
        od_premium: null,
        tp_premium: null,
        total_premium: null,
        add_on_covers: null,
      }),
    ).toEqual({
      id: "customer-2",
      full_name: "No details",
      phone: "",
      whatsapp: "",
      email: "",
      address: "",
      notes: "",
      vehicle_type: "",
      vehicle_registration: "",
      vehicle_make: "",
      vehicle_model: "",
      expiry_date: "",
      ncb_percent: "",
      od_premium: "",
      tp_premium: "",
      total_premium: "",
      add_on_covers: "",
    });
  });

  it("normalizes flat policy rows and links customers", () => {
    const customer: Customer = {
      id: "customer-1",
      full_name: "Kiran",
      phone: "9876543210",
      whatsapp: undefined,
      email: "",
      address: "",
      notes: "",
      vehicle_type: "",
      vehicle_registration: "",
      vehicle_make: "",
      vehicle_model: "",
      expiry_date: "",
      ncb_percent: "",
      od_premium: "",
      tp_premium: "",
      total_premium: "",
      add_on_covers: "",
    };
    const policy = normalizeApiPolicy(
      {
        id: "policy-1",
        customer_id: customer.id,
        policy_number: "P-1",
        insurer_name: "ABC",
        policy_type: "Health",
        premium_amount: "1234.50",
        start_date: null,
        renewal_date: "2027-01-01",
        status: null,
      },
      new Map([[customer.id, customer]]),
    );

    expect(policy.premium_amount).toBe(1234.5);
    expect(policy.start_date).toBe("");
    expect(policy.status).toBe("Active");
    expect(policy.customer).toEqual({ ...customer, assigned_agent_id: null });
    expect(policy.last_call).toBeNull();
    expect(policy.next_followup_date).toBeNull();
  });

  it("fails clearly when a policy customer was not loaded", () => {
    expect(() =>
      normalizeApiPolicy(
        {
          id: "policy-1",
          customer_id: "missing",
          policy_number: "P-1",
          insurer_name: "ABC",
          policy_type: "Health",
          premium_amount: "100",
          start_date: null,
          renewal_date: "2027-01-01",
        },
        new Map(),
      ),
    ).toThrow("Customer data is missing for policy P-1.");
  });
});
