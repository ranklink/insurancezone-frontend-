// Sign-in required; helpers remain pinned to the connected fictional workbook.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  readDemoQueue,
  readDemoCustomers,
  readDemoRenewedCount,
  writeDemoCall,
  writeDemoRenewal,
  writeDemoCustomer,
  writeDemoPolicy,
  writeDemoReport,
} from "./demo-workspace.server";
import { demoImportSchema } from "./business-report";
import { isValidIndianMobile } from "./format";
const date = z.iso.date();
export const importDemoReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) => demoImportSchema.parse(data))
  .handler(({ data }) => writeDemoReport(data));
export const getDemoQueue = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(readDemoQueue);
export const getDemoCustomers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(readDemoCustomers);
export const getDemoRenewedCount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(readDemoRenewedCount);
export const saveDemoCustomer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) =>
    z
      .object({
        id: z.string().min(1).optional(),
        input: z.object({
          full_name: z.string().trim().min(1).max(100),
          phone: z
            .string()
            .max(40)
            .refine(
              (p) => isValidIndianMobile(p) || /^\d[\d -]* \(Dummy\)$/.test(p),
              "Enter a valid Indian mobile number or a labelled dummy number.",
            ),
          whatsapp: z
            .string()
            .trim()
            .max(24)
            .refine((v) => !v || isValidIndianMobile(v), "Enter a valid WhatsApp number.")
            .optional(),
          email: z.union([z.literal(""), z.email()]),
          address: z.string().max(500),
          notes: z.string().max(2000),
          vehicle_type: z.string().max(100).default(""),
          vehicle_registration: z.string().max(30).default(""),
          vehicle_make: z.string().max(100).default(""),
          vehicle_model: z.string().max(100).default(""),
          expiry_date: z.union([z.literal(""), date]).default(""),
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
        }),
      })
      .parse(d),
  )
  .handler(({ data }) => writeDemoCustomer(data.input, data.id));
const policyInput = z
  .object({
    customer_id: z.string().trim().min(1).max(200),
    policy_number: z.string().trim().min(1).max(100),
    insurer_name: z.string().trim().min(1).max(120),
    policy_type: z.string().trim().min(1).max(100),
    premium_amount: z.number().finite().positive().max(1_000_000_000),
    start_date: date,
    renewal_date: date,
    status: z.enum(["Active", "Renewal Due", "Overdue", "Renewed", "Lapsed", "Cancelled"]),
  })
  .refine((policy) => policy.renewal_date >= policy.start_date, {
    message: "Renewal date must be on or after the start date.",
    path: ["renewal_date"],
  });
export const saveDemoPolicy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) =>
    z.object({ id: z.string().min(1).optional(), input: policyInput }).parse(data),
  )
  .handler(({ data }) => writeDemoPolicy(data.input, data.id));
export const logDemoCall = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) =>
    z
      .object({
        policy_id: z.string().min(1),
        customer_id: z.string().min(1),
        outcome: z.enum(["Connected", "No Answer", "Busy", "Wrong Number", "Call Back Later"]),
        response: z
          .enum([
            "Will Renew",
            "Needs Time",
            "Not Interested",
            "Switched Insurer",
            "Already Renewed",
          ])
          .nullable(),
        next_followup_date: date.nullable(),
        notes: z.string().max(2000),
      })
      .parse(d),
  )
  .handler(({ data }) => writeDemoCall(data));
export const markDemoRenewed = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) =>
    z
      .object({
        policy_id: z.string().min(1),
        new_renewal_date: date,
        new_premium: z.number().positive(),
      })
      .parse(d),
  )
  .handler(({ data }) => writeDemoRenewal(data));
