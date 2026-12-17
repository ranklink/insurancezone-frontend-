import { isValidIndianMobile } from "./format";
import { importSchema, policyKey, policyValues, type ReportImport } from "./business-report";
import type { QueueItem, LogCallInput, RenewInput } from "@/features/renewals/api";
import { withCustomerDefaults } from "@/features/customers/model";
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
const KEY = "renewdesk-temporary-workspace-v1";
interface Workspace {
  customers: Customer[];
  policies: QueueItem[];
  renewed: string[];
  reports?: Record<string, ReportImport["rows"][number]>;
}

export async function importLocalReport(input: ReportImport) {
  const { rows, insurer } = importSchema.parse(input);
  const workspace = read();
  const known = new Set(workspace.policies.map((p) => policyKey(p.policy_number)));
  const skipped: string[] = [];
  workspace.reports ??= {};
  for (const row of rows) {
    if (known.has(policyKey(row.policy_number))) {
      skipped.push(row.policy_number);
      continue;
    }
    const { customerName, policy } = policyValues(row, insurer);
    const customer = {
      id: crypto.randomUUID(),
      full_name: customerName,
      phone: "",
      vehicle_type: row.vehicle_type,
      vehicle_registration: row.regn_no,
      vehicle_make: row.vehicle_make,
      vehicle_model: row.vehicle_model,
      expiry_date: policy.renewal_date,
      ncb_percent: row.ncb_percent,
      od_premium: row.od_prem,
      tp_premium: row.tp_prem,
      total_premium: row.premium_amount,
      add_on_covers: "",
    };
    const id = crypto.randomUUID();
    workspace.customers.push({ ...customer, email: "", address: "", notes: "" });
    workspace.reports[id] = row;
    workspace.policies.push({
      id,
      policy_number: policy.policy_number,
      policy_type: policy.policy_type,
      insurer_name: insurer,
      start_date: policy.start_date,
      renewal_date: policy.renewal_date,
      premium_amount: Number(policy.premium_amount),
      status: policy.status,
      customer: { ...customer, assigned_agent_id: null },
      last_call: null,
      next_followup_date: null,
    });
  }
  write(workspace);
  return { imported: rows.length - skipped.length, skipped };
}
function read(): Workspace {
  const saved = localStorage.getItem(KEY);
  if (!saved) return { customers: [], policies: [], renewed: [] };
  const workspace = JSON.parse(saved) as Workspace;
  workspace.customers = workspace.customers.map((customer) => ({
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
  }));
  return workspace;
}
function write(data: Workspace) {
  localStorage.setItem(KEY, JSON.stringify(data));
}
export async function listCustomers() {
  return read().customers;
}
export async function listPolicies() {
  return read().policies;
}
export interface PolicyInput {
  customer_id: string;
  policy_number: string;
  insurer_name: string;
  policy_type: string;
  premium_amount: number;
  start_date: string;
  renewal_date: string;
  status: QueueItem["status"];
}
export async function savePolicy(input: PolicyInput, id?: string) {
  const data = read();
  const customer = data.customers.find((item) => item.id === input.customer_id);
  if (!customer) throw new Error("Choose a customer from this workspace.");
  if (
    data.policies.some(
      (item) =>
        item.policy_number.trim().toLowerCase() === input.policy_number.trim().toLowerCase() &&
        item.id !== id,
    )
  ) {
    throw new Error("A policy with this number already exists.");
  }
  const previous = id ? data.policies.find((item) => item.id === id) : undefined;
  if (id && !previous) throw new Error("This policy no longer exists in this browser's workspace.");
  const policy: QueueItem = {
    ...input,
    id: id ?? crypto.randomUUID(),
    customer: { ...customer, assigned_agent_id: null },
    last_call: previous?.last_call ?? null,
    next_followup_date: previous?.next_followup_date ?? null,
  };
  data.policies = id
    ? data.policies.map((item) => (item.id === id ? policy : item))
    : [...data.policies, policy];
  write(data);
  return policy;
}
export async function renewedCount() {
  return read().renewed.filter((d) => d.startsWith(new Date().toISOString().slice(0, 7))).length;
}
export async function saveCustomer(input: CustomerInput, id?: string): Promise<Customer> {
  if (!input.full_name.trim()) throw new Error("Enter the customer's full name.");
  if (!isValidIndianMobile(input.phone)) throw new Error("Enter a valid Indian mobile number.");
  if (input.whatsapp && !isValidIndianMobile(input.whatsapp))
    throw new Error("Enter a valid WhatsApp number.");
  const data = read();
  const customer = withCustomerDefaults({
    ...input,
    full_name: input.full_name.trim(),
    id: id ?? crypto.randomUUID(),
  });
  data.customers = id
    ? data.customers.map((c) => (c.id === id ? customer : c))
    : [...data.customers, customer];
  data.policies = data.policies.map((p) =>
    p.customer.id === id
      ? {
          ...p,
          customer: {
            ...p.customer,
            full_name: customer.full_name,
            phone: customer.phone,
            whatsapp: customer.whatsapp ?? "",
          },
        }
      : p,
  );
  write(data);
  return customer;
}
export async function saveLocalCall(input: LogCallInput) {
  const data = read();
  const policy = data.policies.find((p) => p.id === input.policy.id);
  if (!policy) throw new Error("This policy is not in this browser's workspace.");
  policy.next_followup_date = input.next_followup_date;
  policy.last_call = {
    outcome: input.outcome,
    response: input.response,
    called_at: new Date().toISOString(),
    next_followup_date: input.next_followup_date,
  };
  write(data);
}
export async function saveLocalRenewal(input: RenewInput) {
  const data = read();
  const policy = data.policies.find((p) => p.id === input.policy.id);
  if (!policy) throw new Error("This policy is not in this browser's workspace.");
  if (input.new_renewal_date <= policy.renewal_date)
    throw new Error("The new renewal date must be after the current one.");
  Object.assign(policy, {
    start_date: policy.renewal_date,
    renewal_date: input.new_renewal_date,
    premium_amount: input.new_premium,
    status: "Renewed",
    next_followup_date: null,
  });
  data.renewed.push(new Date().toISOString());
  write(data);
}
