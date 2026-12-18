import type { PolicyStatus } from "./urgency";

export interface Customer {
  id: string;
  full_name: string;
  phone: string;
  whatsapp?: string | undefined;
  email: string;
  address: string;
  notes: string;
  vehicle_type: string;
  vehicle_registration: string;
  vehicle_make: string;
  vehicle_model: string;
  expiry_date: string;
  ncb_percent: string;
  od_premium: string;
  tp_premium: string;
  total_premium: string;
  add_on_covers: string;
}
type ExtendedCustomerField = Exclude<
  keyof Customer,
  "id" | "full_name" | "phone" | "whatsapp" | "email" | "address" | "notes"
>;
export type CustomerInput = Omit<Customer, "id" | ExtendedCustomerField> &
  Partial<Pick<Customer, ExtendedCustomerField>>;
export interface PolicyInput {
  customer_id: string;
  policy_number: string;
  insurer_name: string;
  policy_type: string;
  premium_amount: number;
  start_date: string;
  renewal_date: string;
  status: PolicyStatus;
}
