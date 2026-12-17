import type { CustomerInput } from "./temporary-workspace";
import {
  appendImport,
  appendRow as append,
  readTabs as read,
  TABS,
  updateCells as update,
  type TabKey,
} from "./sheets.server";
import { policyKey, policyValues, reportKeys, type DemoReportImport } from "./business-report";

export const DEMO_SPREADSHEET_ID = "1uvJrvq7rArYLgvH6UawFarUUdMpTBywZdaTiOCILNw4";

export async function writeDemoReport(input: DemoReportImport) {
  const target = await read(["customers", "policies"], DEMO_SPREADSHEET_ID, "import");
  const existing = new Set(target.numbers.map(policyKey));
  const baseColumns = new Set<string>(TABS.policies.cols);
  const extraColumns = reportKeys.filter((key) => key !== "full_name" && !baseColumns.has(key));
  const created_at = new Date().toISOString();
  const customers = [];
  const policies = [];
  const skipped: string[] = [];
  for (const row of input.rows) {
    if (existing.has(policyKey(row.policy_number))) {
      skipped.push(row.policy_number);
      continue;
    }
    // Names alone cannot reliably identify or merge customers.
    const { customerName, policy } = policyValues(row, input.insurer);
    const customer_id = crypto.randomUUID();
    customers.push({
      id: customer_id,
      full_name: customerName,
      created_at,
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
    });
    policies.push({ ...policy, customer_id, id: crypto.randomUUID(), created_at });
  }
  await appendImport(target, extraColumns, customers, policies);
  return { imported: policies.length, skipped };
}
const readTabs = <K extends TabKey>(keys: K[]) => read(keys, DEMO_SPREADSHEET_ID);
const appendRow = (key: TabKey, data: Record<string, string | number | null>) =>
  append(key, data, DEMO_SPREADSHEET_ID);
const updateCells = (key: TabKey, row: string, data: Record<string, string | number>) =>
  update(key, row, data, DEMO_SPREADSHEET_ID);

const OUTCOMES = ["Connected", "No Answer", "Busy", "Wrong Number", "Call Back Later"] as const;
const RESPONSES = [
  "Will Renew",
  "Needs Time",
  "Not Interested",
  "Switched Insurer",
  "Already Renewed",
] as const;

// Only explicitly labelled numbers in alt_phone are WhatsApp destinations.
function readWhatsApp(value = "") {
  return (
    value
      .split("\n")
      .find((line) => line.startsWith("WhatsApp: "))
      ?.slice(10)
      .trim() ?? ""
  );
}

function customerCells(input: CustomerInput, previous = "") {
  const { whatsapp, ...fields } = input;
  if (whatsapp === undefined) return fields;
  const lines = previous.split("\n").filter((line) => line && !line.startsWith("WhatsApp: "));
  if (whatsapp) lines.push("WhatsApp: " + whatsapp);
  return { ...fields, alt_phone: lines.join("\n") };
}

export async function readDemoQueue() {
  const { customers, policies, callLogs, policyTerms } = await readTabs([
    "customers",
    "policies",
    "callLogs",
    "policyTerms",
  ]);
  const byId = new Map(customers.map((c) => [c["id"], c]));
  const lastCall = new Map<string, (typeof callLogs)[number]>();
  for (const c of callLogs) {
    const prev = lastCall.get(c["policy_id"] ?? "");
    if (!prev || (c["called_at"] ?? "") > (prev["called_at"] ?? ""))
      lastCall.set(c["policy_id"] ?? "", c);
  }
  return policies.flatMap((p) => {
    const c = byId.get(p["customer_id"]);
    if (!c) return [];
    const lc = lastCall.get(p["id"] ?? "");
    const latestRenewal = policyTerms
      .filter((t) => t["policy_id"] === p["id"])
      .reduce(
        (latest, t) => ((t["renewed_at"] ?? "") > latest ? (t["renewed_at"] ?? "") : latest),
        "",
      );
    const followup =
      lc && (lc["called_at"] ?? "") > latestRenewal ? lc["next_followup_date"] || null : null;
    return [
      {
        id: p["id"] ?? "",
        policy_number: p["policy_number"] ?? "",
        insurer_name: p["insurer_name"] ?? "",
        policy_type: p["policy_type"] ?? "",
        premium_amount: Number((p["premium_amount"] || "0").replace(/[₹,\s]/g, "")),
        start_date: (p["start_date"] ?? "").slice(0, 10),
        renewal_date: (p["renewal_date"] ?? "").slice(0, 10),
        status: (p["status"] || "Active") as
          "Active" | "Renewal Due" | "Overdue" | "Renewed" | "Lapsed" | "Cancelled",
        customer: {
          id: c["id"] ?? "",
          full_name: c["full_name"] ?? "",
          phone: c["phone"] ?? "",
          whatsapp: readWhatsApp(c["alt_phone"]),
          assigned_agent_id: c["assigned_agent_id"] || null,
        },
        last_call: lc
          ? {
              outcome: lc["outcome"] as (typeof OUTCOMES)[number],
              called_at: lc["called_at"] ?? "",
              next_followup_date: lc["next_followup_date"] || null,
              response: (lc["response"] || null) as (typeof RESPONSES)[number] | null,
            }
          : null,
        next_followup_date: followup,
      },
    ];
  });
}

export async function readDemoRenewedCount() {
  const { policyTerms } = await readTabs(["policyTerms"]);
  const month = new Date().toISOString().slice(0, 7);
  return policyTerms.filter((t) => (t["renewed_at"] ?? "").startsWith(month)).length;
}

export async function writeDemoCall(data: {
  policy_id: string;
  customer_id: string;
  outcome: (typeof OUTCOMES)[number];
  response: (typeof RESPONSES)[number] | null;
  next_followup_date: string | null;
  notes: string;
}) {
  const { policies } = await readTabs(["policies"]);
  if (!policies.some((p) => p["id"] === data.policy_id && p["customer_id"] === data.customer_id))
    throw new Error("Policy and customer do not match.");
  await appendRow("callLogs", {
    id: crypto.randomUUID(),
    policy_id: data.policy_id,
    customer_id: data.customer_id,
    agent_id: "",
    agent_name: "Demo visitor",
    called_at: new Date().toISOString(),
    outcome: data.outcome,
    response: data.outcome === "Connected" ? data.response : null,
    next_followup_date: data.next_followup_date,
    notes: data.notes || null,
  });
  return { ok: true };
}

export async function writeDemoRenewal(data: {
  policy_id: string;
  new_renewal_date: string;
  new_premium: number;
}) {
  const { policies } = await readTabs(["policies"]);
  const p = policies.find((x) => x["id"] === data.policy_id);
  if (!p) throw new Error("This policy is no longer in the sheet.");
  const oldRenewal = (p["renewal_date"] ?? "").slice(0, 10);
  if (data.new_renewal_date <= oldRenewal)
    throw new Error("The new renewal date must be after the current one.");
  await appendRow("policyTerms", {
    id: crypto.randomUUID(),
    policy_id: data.policy_id,
    start_date: (p["start_date"] ?? "").slice(0, 10),
    renewal_date: oldRenewal,
    premium_amount: p["premium_amount"] ?? "",
    renewed_by: "",
    renewed_at: new Date().toISOString(),
  });
  await updateCells("policies", p._row, {
    start_date: oldRenewal,
    renewal_date: data.new_renewal_date,
    premium_amount: data.new_premium,
    status: "Renewed",
  });
  return { ok: true };
}

export async function readDemoCustomers() {
  const { customers } = await readTabs(["customers"]);
  return customers.map((c) => ({
    id: c["id"] ?? "",
    full_name: c["full_name"] ?? "",
    phone: c["phone"] ?? "",
    whatsapp: readWhatsApp(c["alt_phone"]),
    email: c["email"] ?? "",
    address: c["address"] ?? "",
    notes: c["notes"] ?? "",
    vehicle_type: c["vehicle_type"] ?? "",
    vehicle_registration: c["vehicle_registration"] ?? "",
    vehicle_make: c["vehicle_make"] ?? "",
    vehicle_model: c["vehicle_model"] ?? "",
    expiry_date: c["expiry_date"] ?? "",
    ncb_percent: c["ncb_percent"] ?? "",
    od_premium: c["od_premium"] ?? "",
    tp_premium: c["tp_premium"] ?? "",
    total_premium: c["total_premium"] ?? "",
    add_on_covers: c["add_on_covers"] ?? "",
  }));
}
export async function writeDemoCustomer(input: CustomerInput, id?: string) {
  const customer = { ...input, id: id ?? crypto.randomUUID() };
  if (id) {
    const { customers } = await readTabs(["customers"]);
    const existing = customers.find((c) => c["id"] === id);
    if (!existing) throw new Error("Customer no longer exists in the demo Sheet.");
    await updateCells("customers", existing._row, customerCells(input, existing["alt_phone"]));
  } else
    await appendRow("customers", {
      ...customerCells(input),
      id: customer.id,
      created_at: new Date().toISOString(),
      assigned_agent_id: "",
    });
  return customer;
}

export interface DemoPolicyInput {
  customer_id: string;
  policy_number: string;
  insurer_name: string;
  policy_type: string;
  premium_amount: number;
  start_date: string;
  renewal_date: string;
  status: "Active" | "Renewal Due" | "Overdue" | "Renewed" | "Lapsed" | "Cancelled";
}

export async function writeDemoPolicy(input: DemoPolicyInput, id?: string) {
  const { customers, policies } = await readTabs(["customers", "policies"]);
  if (!customers.some((customer) => customer["id"] === input.customer_id)) {
    throw new Error("Choose a customer from this workspace.");
  }
  const duplicate = policies.some(
    (policy) =>
      policy["policy_number"]?.trim().toLowerCase() === input.policy_number.trim().toLowerCase() &&
      policy["id"] !== id,
  );
  if (duplicate) throw new Error("A policy with this number already exists.");

  if (id) {
    const existing = policies.find((policy) => policy["id"] === id);
    if (!existing) throw new Error("This policy no longer exists in the demo Sheet.");
    await updateCells("policies", existing._row, {
      customer_id: input.customer_id,
      policy_number: input.policy_number,
      insurer_name: input.insurer_name,
      policy_type: input.policy_type,
      premium_amount: input.premium_amount,
      start_date: input.start_date,
      renewal_date: input.renewal_date,
      status: input.status,
    });
    return { ...input, id };
  }

  const policy = { ...input, id: crypto.randomUUID(), created_at: new Date().toISOString() };
  await appendRow("policies", policy);
  return policy;
}
