import type { Customer } from "@/lib/temporary-workspace";

type ExtendedCustomerField = Exclude<
  keyof Customer,
  "id" | "full_name" | "phone" | "whatsapp" | "email" | "address" | "notes"
>;

export function withCustomerDefaults(
  customer: Omit<Customer, ExtendedCustomerField> & Partial<Pick<Customer, ExtendedCustomerField>>,
): Customer {
  return {
    ...customer,
    vehicle_type: customer.vehicle_type ?? "",
    vehicle_registration: customer.vehicle_registration ?? "",
    vehicle_make: customer.vehicle_make ?? "",
    vehicle_model: customer.vehicle_model ?? "",
    expiry_date: customer.expiry_date ?? "",
    ncb_percent: customer.ncb_percent ?? "",
    od_premium: customer.od_premium ?? "",
    tp_premium: customer.tp_premium ?? "",
    total_premium: customer.total_premium ?? "",
    add_on_covers: customer.add_on_covers ?? "",
  };
}
