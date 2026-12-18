import { z } from "zod";
import { reportDateISO } from "./format";

export const REPORT_FIELDS = {
  policy_number: "Policy No.",
  sum_assured: "Sum Insured",
  premium_amount: "Gross Premium",
  net_premium: "Net Premium",
  policy_issued_date: "Policy Issued Date",
  start_date: "Risk Inception Date",
  renewal_date: "Risk Expiry Date",
  policy_type: "Product",
  office_location: "Office Location",
  full_name: "Customer Name",
  sub_intermediary: "Sub Intermediary",
  sub_intermediary_name: "Sub Intermediary Name",
  user_name: "User Name",
  receipt_number: "Receipt No.",
  business_type: "Business Type",
  policy_status: "Policy Status",
  version: "Version",
  t_date_desc: "T Date Desc",
  trv_geog_area: "Trv Geog Area",
  imd_desc: "Imd Desc",
  product_id: "Product Id",
  old_policy_number: "Old Policy No",
  vehicle_make: "Vehicle Make",
  vehicle_model: "Vehicle Model",
  vehicle_type: "Vehicle Type",
  gc_scheme_name: "GC Scheme Name",
  year_of_manufacture: "Year Of Manufacture",
  regn_no: "Regn No",
  imd_name: "Imd Name",
  location_desc: "Location Desc",
  imd_channel: "Imd Channel",
  ncb_percent: "NCB Percent",
  cubic_capacity: "Cubic Capacity",
  prev_insurer_name: "Prev Insurer Name",
  fuel_type: "Fuel Type",
  fire_risk_type: "Fire Risk Type",
  master_policy_number: "Master Policy Number",
  fire_occupancy: "Fire Occupancy",
  p_seating_capacity: "P Seating Capacity",
  netcop: "Netcop",
  netsurcharge: "Netsurcharge",
  od_prem: "Od Prem",
  tp_prem: "Tp Prem",
  comm_disc_amount: "Comm Disc Amount",
  loading: "Loading",
  ncb_amount: "Ncb Amount",
  comm_disc_rate: "Comm Disc Rate",
  vehicle_gvw: "Vehicle Gvw",
  lob_type: "LOB_TYPE",
} as const;

export type ReportField = keyof typeof REPORT_FIELDS;
export const reportKeys = Object.keys(REPORT_FIELDS) as ReportField[];
export const MAX_POLICIES = 500;
export const policyKey = (value: string) => value.trim().toUpperCase();

const textCell = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => !v.includes("\0"));
const amount = /^\d{1,12}(?:\.\d{1,2})?$/;
const date = z.iso.date();

export const reportRow = z.record(z.enum(reportKeys), textCell).superRefine((row, ctx) => {
  const issue = (key: ReportField, reason: string) =>
    ctx.addIssue({
      code: "custom",
      path: [key],
      message: REPORT_FIELDS[key] + " " + reason,
    });
  for (const key of ["policy_number", "full_name", "policy_type", "policy_status"] as const) {
    if (!row[key]) issue(key, "is required.");
  }
  if (row.full_name.length > 100) issue("full_name", "exceeds 100 characters.");
  if (row.policy_number.length > 100) issue("policy_number", "exceeds 100 characters.");
  if (row.policy_type.length > 150) issue("policy_type", "exceeds 150 characters.");
  for (const key of ["sum_assured", "premium_amount", "net_premium"] as const) {
    if (!amount.test(row[key])) issue(key, "must be a non-negative amount.");
  }
  for (const key of ["policy_issued_date", "start_date", "renewal_date", "t_date_desc"] as const) {
    if (key === "t_date_desc" && !row[key]) continue;
    if (!date.safeParse(reportDateISO(row[key])).success) issue(key, "must be a valid date.");
  }
  if (reportDateISO(row.start_date) > reportDateISO(row.renewal_date)) {
    issue("renewal_date", "cannot precede inception.");
  }
  if (row.policy_status && !/^(I|Issued|Active|Lapsed|Cancelled)$/i.test(row.policy_status)) {
    issue("policy_status", "is not recognised.");
  }
});

export type ReportRow = z.infer<typeof reportRow>;

const reportSelection = {
  insurer: z.string().trim().min(1).max(150),
  rows: z.array(reportRow).min(1).max(MAX_POLICIES),
};

export const importSchema = z.strictObject(reportSelection);
export const demoImportSchema = z.strictObject({ fictional: z.literal(true), ...reportSelection });

export type ReportImport = z.infer<typeof importSchema>;
export type DemoReportImport = z.infer<typeof demoImportSchema>;

export function policyValues(row: ReportRow, insurer: string) {
  const { full_name: customerName, ...fields } = row;
  const status = /^cancelled$/i.test(row.policy_status)
    ? ("Cancelled" as const)
    : /^lapsed$/i.test(row.policy_status)
      ? ("Lapsed" as const)
      : ("Active" as const);
  return {
    customerName,
    policy: {
      ...fields,
      insurer_name: insurer.trim(),
      status,
      policy_issued_date: reportDateISO(row.policy_issued_date),
      start_date: reportDateISO(row.start_date),
      renewal_date: reportDateISO(row.renewal_date),
      t_date_desc: reportDateISO(row.t_date_desc),
    },
  };
}
