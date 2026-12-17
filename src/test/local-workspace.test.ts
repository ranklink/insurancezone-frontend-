import { whatsappNumber } from "@/lib/format";
import { expect, it } from "vitest";
import { exampleRow } from "./report-fixture";
import { listPolicies, saveCustomer, importLocalReport } from "@/lib/temporary-workspace";
import { listCustomers } from "@/lib/temporary-workspace";

it("loads imported customers and policies without a Sheet session", async () => {
  localStorage.clear();
  const input = {
    rows: [
      exampleRow({
        vehicle_type: "Private Car",
        regn_no: "KA01AB1234",
        vehicle_make: "Example Make",
        vehicle_model: "Example Model",
        ncb_percent: "25",
        od_prem: "500",
        tp_prem: "300",
      }),
    ],
    insurer: "Demo",
  };
  expect((await importLocalReport(input)).imported).toBe(1);
  expect((await importLocalReport(input)).imported).toBe(0);
  const customers = await listCustomers();
  const policies = await listPolicies();
  expect(customers).toHaveLength(1);
  expect(customers[0]).toMatchObject({
    vehicle_type: "Private Car",
    vehicle_registration: "KA01AB1234",
    vehicle_make: "Example Make",
    vehicle_model: "Example Model",
    expiry_date: "2026-07-09",
    ncb_percent: "25",
    od_premium: "500",
    tp_premium: "300",
    total_premium: "1000",
    add_on_covers: "",
  });
  expect(policies).toHaveLength(1);
  expect(policies[0]?.customer.id).toBe(customers[0]?.id);
  const customer = customers[0]!;
  const inputWithPhones = { ...customer, phone: "9876543210", whatsapp: "8765432109" };
  await saveCustomer(inputWithPhones, customer.id);
  const contact = (await listPolicies())[0]!.customer;
  expect(contact.phone).toBe(inputWithPhones.phone);
  expect(whatsappNumber(contact)).toBe(inputWithPhones.whatsapp);
  await saveCustomer({ ...inputWithPhones, whatsapp: "" }, customer.id);
  expect(whatsappNumber((await listPolicies())[0]!.customer)).toBe(inputWithPhones.phone);
  await expect(
    saveCustomer({ ...inputWithPhones, whatsapp: "invalid" }, customer.id),
  ).rejects.toThrow();
  localStorage.clear();
});
