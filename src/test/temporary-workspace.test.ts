import { beforeEach, describe, expect, it } from "vitest";
import { listCustomers, listPolicies, saveCustomer } from "@/lib/temporary-workspace";

beforeEach(() => localStorage.clear());
describe("No-sign-in workspace", () => {
  it("starts empty without reading private Sheet data", async () => {
    expect(await listCustomers()).toEqual([]);
    expect(await listPolicies()).toEqual([]);
  });
  it("persists customer additions and edits in this browser", async () => {
    const customer = await saveCustomer({ full_name: "Test Customer", phone: "9876543210", email: "", address: "", notes: "" });
    expect((await listCustomers())[0]?.full_name).toBe("Test Customer");
    await saveCustomer({ ...customer, full_name: "Updated Customer" }, customer.id);
    expect(await listCustomers()).toEqual([{ ...customer, full_name: "Updated Customer" }]);
  });
});