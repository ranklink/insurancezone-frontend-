import type { Customer } from "@/lib/temporary-workspace";

export type ApiCustomer = Omit<
  Customer,
  | "phone"
  | "whatsapp"
  | "email"
  | "address"
  | "notes"
  | "vehicle_type"
  | "vehicle_registration"
  | "vehicle_make"
  | "vehicle_model"
  | "expiry_date"
  | "ncb_percent"
  | "od_premium"
  | "tp_premium"
  | "total_premium"
  | "add_on_covers"
> & {
  phone: string | null;
  whatsapp?: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  vehicle_type?: string | null;
  vehicle_registration?: string | null;
  vehicle_make?: string | null;
  vehicle_model?: string | null;
  expiry_date?: string | null;
  ncb_percent?: string | null;
  od_premium?: string | null;
  tp_premium?: string | null;
  total_premium?: string | null;
  add_on_covers?: string | null;
};

export function normalizeApiCustomer(customer: ApiCustomer): Customer {
  return {
    ...customer,
    phone: customer.phone ?? "",
    whatsapp: customer.whatsapp ?? "",
    email: customer.email ?? "",
    address: customer.address ?? "",
    notes: customer.notes ?? "",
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
