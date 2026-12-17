import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  appendImport,
  appendRow,
  readTabs,
  SPREADSHEET_ID,
  TABS,
  updateCells,
} from "./sheets.server";
import type { CustomerInput, PolicyInput } from "./temporary-workspace";
import { isValidIndianMobile } from "./format";
import {
  importSchema,
  policyKey,
  policyValues,
  reportKeys,
  type ReportImport,
} from "./business-report";

const OUTCOMES = ["Connected", "No Answer", "Busy", "Wrong Number", "Call Back Later"] as const;
const RESPONSES = [
  "Will Renew",
  "Needs Time",
  "Not Interested",
  "Switched Insurer",
  "Already Renewed",
] as const;
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const customerInput = z.object({
  full_name: z.string().trim().min(1).max(100),
  phone: z.string().max(40).refine(isValidIndianMobile, "Enter a valid Indian mobile number."),
  whatsapp: z
    .string()
    .max(24)
    .refine((value) => !value || isValidIndianMobile(value), "Enter a valid WhatsApp number.")
    .optional(),
  email: z.union([z.literal(""), z.email()]),
  address: z.string().max(500),
  notes: z.string().max(2000),
  vehicle_type: z.string().max(100).default(""),
  vehicle_registration: z.string().max(30).default(""),
  vehicle_make: z.string().max(100).default(""),
  vehicle_model: z.string().max(100).default(""),
  expiry_date: z.union([z.literal(""), isoDate]).default(""),
  ncb_percent: z
    .string()
    .max(6)
    .refine(
      (value) => !value || (Number(value) >= 0 && Number(value) <= 100),
      "NCB must be between 0 and 100.",
    )
    .default(""),
  od_premium: z
    .string()
    .max(15)
    .refine(
      (value) => !value || /^(?:\d{1,12})(?:\.\d{1,2})?$/.test(value),
      "Enter a valid OD premium.",
    )
    .default(""),
  tp_premium: z
    .string()
    .max(15)
    .refine(
      (value) => !value || /^(?:\d{1,12})(?:\.\d{1,2})?$/.test(value),
      "Enter a valid T/P premium.",
    )
    .default(""),
  total_premium: z
    .string()
    .max(15)
    .refine(
      (value) => !value || /^(?:\d{1,12})(?:\.\d{1,2})?$/.test(value),
      "Enter a valid total premium.",
    )
    .default(""),
  add_on_covers: z.string().max(1000).default(""),
});
const policyInput = z
  .object({
    customer_id: z.string().trim().min(1).max(200),
    policy_number: z.string().trim().min(1).max(100),
    insurer_name: z.string().trim().min(1).max(120),
    policy_type: z.string().trim().min(1).max(100),
    premium_amount: z.number().finite().nonnegative().max(1_000_000_000),
    start_date: isoDate,
    renewal_date: isoDate,
    status: z.enum(["Active", "Renewal Due", "Overdue", "Renewed", "Lapsed", "Cancelled"]),
  })
  .refine((policy) => policy.renewal_date >= policy.start_date, {
    message: "Renewal date must be on or after the start date.",
    path: ["renewal_date"],
  });

function whatsappNumber(value = "") {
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
  if (whatsapp) lines.push(`WhatsApp: ${whatsapp}`);
  return { ...fields, alt_phone: lines.join("\n") };
}

export const getCustomers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { customers } = await readTabs(["customers"]);
    return customers.map((customer) => ({
      id: customer["id"] ?? "",
      full_name: customer["full_name"] ?? "",
      phone: customer["phone"] ?? "",
      whatsapp: whatsappNumber(customer["alt_phone"]),
      email: customer["email"] ?? "",
      address: customer["address"] ?? "",
      notes: customer["notes"] ?? "",
      vehicle_type: customer["vehicle_type"] ?? "",
      vehicle_registration: customer["vehicle_registration"] ?? "",
      vehicle_make: customer["vehicle_make"] ?? "",
      vehicle_model: customer["vehicle_model"] ?? "",
      expiry_date: customer["expiry_date"] ?? "",
      ncb_percent: customer["ncb_percent"] ?? "",
      od_premium: customer["od_premium"] ?? "",
      tp_premium: customer["tp_premium"] ?? "",
      total_premium: customer["total_premium"] ?? "",
      add_on_covers: customer["add_on_covers"] ?? "",
    }));
  });

export const saveCustomerRecord = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((value: unknown) =>
    z.object({ id: z.string().min(1).optional(), input: customerInput }).parse(value),
  )
  .handler(async ({ data }) => {
    const customer = { ...data.input, id: data.id ?? crypto.randomUUID() };
    if (data.id) {
      const { customers } = await readTabs(["customers"]);
      const existing = customers.find((item) => item["id"] === data.id);
      if (!existing) throw new Error("Customer no longer exists.");
      await updateCells(
        "customers",
        existing._row,
        customerCells(data.input, existing["alt_phone"]),
      );
    } else {
      await appendRow("customers", {
        ...customerCells(data.input),
        id: customer.id,
        created_at: new Date().toISOString(),
        assigned_agent_id: "",
      });
    }
    return customer;
  });

export const savePolicyRecord = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((value: unknown) =>
    z.object({ id: z.string().min(1).optional(), input: policyInput }).parse(value),
  )
  .handler(async ({ data }) => {
    const { customers, policies } = await readTabs(["customers", "policies"]);
    if (!customers.some((customer) => customer["id"] === data.input.customer_id))
      throw new Error("Choose a customer in this workspace.");
    if (
      policies.some(
        (policy) =>
          policyKey(policy["policy_number"] ?? "") === policyKey(data.input.policy_number) &&
          policy["id"] !== data.id,
      )
    ) {
      throw new Error("A policy with this number already exists.");
    }
    const record = { ...data.input, id: data.id ?? crypto.randomUUID() };
    if (data.id) {
      const existing = policies.find((policy) => policy["id"] === data.id);
      if (!existing) throw new Error("This policy no longer exists.");
      await updateCells("policies", existing._row, record);
    } else {
      await appendRow("policies", { ...record, created_at: new Date().toISOString() });
    }
    return record;
  });

export const importReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) => {
    const request = z.object({ authorized: z.literal(true), report: z.unknown() }).parse(data);
    return { authorized: request.authorized, report: importSchema.parse(request.report) };
  })
  .handler(async ({ data }) => {
    const report = data.report;
    const target = await readTabs(["customers", "policies"], SPREADSHEET_ID, "import");
    const baseColumns = new Set<string>(TABS.policies.cols);
    const extraColumns = reportKeys.filter((key) => key !== "full_name" && !baseColumns.has(key));
    const createdAt = new Date().toISOString();
    const customers = [];
    const policies = [];
    for (const row of report.rows) {
      const { customerName, policy } = policyValues(row, report.insurer);
      const customerId = crypto.randomUUID();
      customers.push({
        id: customerId,
        full_name: customerName,
        phone: "",
        email: "",
        address: "",
        notes: "",
        created_at: createdAt,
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
      policies.push({
        ...policy,
        customer_id: customerId,
        id: crypto.randomUUID(),
        created_at: createdAt,
      });
    }
    await appendImport(target, extraColumns, customers, policies);
    return { imported: policies.length, skipped: [] };
  });

export const getQueue = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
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
          premium_amount: Number(p["premium_amount"] || 0),
          start_date: (p["start_date"] ?? "").slice(0, 10),
          renewal_date: (p["renewal_date"] ?? "").slice(0, 10),
          status: (p["status"] || "Active") as
            "Active" | "Renewal Due" | "Overdue" | "Renewed" | "Lapsed" | "Cancelled",
          customer: {
            id: c["id"] ?? "",
            full_name: c["full_name"] ?? "",
            phone: c["phone"] ?? "",
            whatsapp: whatsappNumber(c["alt_phone"]),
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
  });

export const getRenewedThisMonth = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { policyTerms } = await readTabs(["policyTerms"]);
    const month = new Date().toISOString().slice(0, 7);
    return policyTerms.filter((t) => (t["renewed_at"] ?? "").startsWith(month)).length;
  });

export const logCall = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) =>
    z
      .object({
        policy_id: z.string().min(1),
        customer_id: z.string().min(1),
        outcome: z.enum(OUTCOMES),
        response: z.enum(RESPONSES).nullable(),
        next_followup_date: isoDate.nullable(),
        notes: z.string().max(2000),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { policies } = await readTabs(["policies"]);
    if (
      !policies.some(
        (policy) => policy["id"] === data.policy_id && policy["customer_id"] === data.customer_id,
      )
    ) {
      throw new Error("Policy and customer do not match.");
    }
    const { data: profile } = await context.supabase
      .from("profiles")
      .select("name")
      .eq("id", context.userId)
      .maybeSingle();
    await appendRow("callLogs", {
      id: crypto.randomUUID(),
      policy_id: data.policy_id,
      customer_id: data.customer_id,
      agent_id: context.userId,
      agent_name: profile?.name ?? "",
      called_at: new Date().toISOString(),
      outcome: data.outcome,
      response: data.outcome === "Connected" ? data.response : null,
      next_followup_date: data.next_followup_date,
      notes: data.notes || null,
    });
    return { ok: true };
  });

export const markRenewed = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) =>
    z
      .object({
        policy_id: z.string().min(1),
        new_renewal_date: isoDate,
        new_premium: z.number().positive(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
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
      renewed_by: context.userId,
      renewed_at: new Date().toISOString(),
    });
    await updateCells("policies", p._row, {
      start_date: oldRenewal,
      renewal_date: data.new_renewal_date,
      premium_amount: data.new_premium,
      status: "Renewed",
    });
    return { ok: true };
  });
