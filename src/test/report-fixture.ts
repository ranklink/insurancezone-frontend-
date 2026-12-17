import { REPORT_FIELDS, reportKeys, type ReportRow } from "@/lib/business-report";

export function exampleRow(fields: Partial<ReportRow> = {}): ReportRow {
  const blank = Object.fromEntries(reportKeys.map((key) => [key, ""])) as ReportRow;
  return {
    ...blank,
    policy_number: "00123",
    sum_assured: "450000",
    premium_amount: "1000",
    net_premium: "900",
    policy_issued_date: "01-JUL-25",
    start_date: "10-JUL-25",
    renewal_date: "09-JUL-26",
    policy_type: "Motor",
    full_name: "Fictional Customer",
    policy_status: "I",
    version: "EN01",
    product_id: "001",
    prev_insurer_name: "Previous",
    ncb_amount: "-123.45",
    ...fields,
  };
}

export function exampleFile(...rows: ReportRow[]) {
  const keys = [...reportKeys].reverse();
  const tr = (cells: string[]) =>
    "<tr>" + cells.map((value) => "<td nowrap><div>" + value + "</div></td>").join("") + "</tr>";
  return (
    "<table>" +
    tr(keys.map((key) => "  " + REPORT_FIELDS[key] + "\t")) +
    rows.map((row) => tr(keys.map((key) => row[key]))).join("") +
    tr(["", "Total", "1000", "900"]) +
    "</table>"
  );
}
