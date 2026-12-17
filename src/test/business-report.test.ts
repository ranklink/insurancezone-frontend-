import { describe, it, expect, vi, afterEach } from "vitest";
import { parseReport } from "@/features/imports/parse-report";
import { demoImportSchema, importSchema, reportKeys, reportRow } from "@/lib/business-report";
import { writeDemoReport, DEMO_SPREADSHEET_ID } from "@/lib/demo-workspace.server";
import { TABS } from "@/lib/sheets.server";
import { exampleFile, exampleRow } from "./report-fixture";

describe("Business Report", () => {
  it("recognises 49 reordered columns, blank fields, zero amounts and a short totals footer", () => {
    const row = exampleRow({ premium_amount: "0", net_premium: "0" });
    expect(reportKeys).toHaveLength(49);
    expect(parseReport(exampleFile(row))).toEqual({
      entries: [{ line: 2, row }],
      conflicts: [],
      errors: [],
      duplicates: 0,
    });
  });

  it("keeps all rows with repeated policy numbers for import", () => {
    const row = exampleRow();
    const changed = exampleRow({ premium_amount: "1100" });
    const preview = parseReport(exampleFile(row, row, changed));
    expect(preview.entries.map((entry) => entry.line)).toEqual([2, 3, 4]);
    expect(preview.duplicates).toBe(2);
    expect(preview.conflicts).toEqual([]);
  });

  it("rejects active markup, damaged headers, binary files and empty reports", () => {
    const file = exampleFile(exampleRow());
    expect(() => parseReport(file.replace("Motor", "<script>bad()</script>"))).toThrow(/markup/);
    expect(() => parseReport(file.replace("Gross Premium", "Fee"))).toThrow(/Gross Premium/);
    expect(() => parseReport("binary")).toThrow(/original/);
    expect(() => parseReport(exampleFile())).toThrow(/no policy/);
  });

  it("validates dates, amounts and required values on both sides", () => {
    const row = exampleRow({ full_name: "", start_date: "31-FEB-25", net_premium: "1e9" });
    const preview = parseReport(exampleFile(row));
    expect(preview.errors[0]).toMatch(/Row 2/);
    expect(reportRow.safeParse(row).success).toBe(false);
    expect(reportRow.safeParse(exampleRow({ renewal_date: "01-JUL-24" })).success).toBe(false);
    expect(reportRow.safeParse(exampleRow({ policy_status: "unknown" })).success).toBe(false);
  });

  it("validates production reports and keeps demo imports restricted to fictional data", () => {
    const input = { rows: [exampleRow()], insurer: "Example Insurer" };
    expect(importSchema.safeParse(input).success).toBe(true);
    expect(importSchema.safeParse({ ...input, spreadsheetId: "other" }).success).toBe(false);
    expect(importSchema.safeParse({ ...input, rows: [exampleRow(), exampleRow()] }).success).toBe(
      true,
    );
    expect(demoImportSchema.safeParse({ ...input, fictional: true }).success).toBe(true);
    expect(demoImportSchema.safeParse({ ...input, fictional: false }).success).toBe(false);
  });
});

const gridRow = (values: readonly string[]) => ({
  values: values.map((formattedValue) => ({ formattedValue })),
});

function mockSheets(extra: string[] = []) {
  vi.stubEnv("LOVABLE_API_KEY", "test");
  vi.stubEnv("GOOGLE_SHEETS_API_KEY", "test");
  const sheets = [
    {
      properties: { sheetId: 0, title: "Customers" },
      data: [{ rowData: [gridRow(TABS.customers.cols)] }],
    },
    {
      properties: { sheetId: 2, title: "Policies", gridProperties: { columnCount: 26 } },
      data: [
        { rowData: [gridRow([...TABS.policies.cols, ...extra])] },
        { startRow: 1, rowData: [gridRow(["already"])] },
      ],
    },
  ];
  const request = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ sheets }) });
  vi.stubGlobal("fetch", request);
  return request;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Business Report Sheet writes", () => {
  const input = {
    fictional: true as const,
    insurer: "Current",
    rows: [exampleRow({ policy_number: "ALREADY" }), exampleRow({ regn_no: "=1+1" })],
  };

  it("batches reads and commits linked literal values in one demo-only write", async () => {
    const request = mockSheets();
    expect(await writeDemoReport(input)).toEqual({ imported: 1, skipped: ["ALREADY"] });
    expect(request).toHaveBeenCalledTimes(2);
    const [read, write] = request.mock.calls;
    expect(read?.[0]).toContain(DEMO_SPREADSHEET_ID + "?");
    expect(write?.[0]).toContain(DEMO_SPREADSHEET_ID + ":batchUpdate");
    const { requests } = JSON.parse(write?.[1].body);
    const strings = (row: { values: { userEnteredValue: { stringValue: string } }[] }) =>
      row.values.map((c) => c.userEnteredValue.stringValue);
    const columns = [...TABS.policies.cols, ...strings(requests[1].updateCells.rows[0])];
    expect(requests[0].appendDimension.length).toBe(columns.length - 26);
    expect(requests[2].appendCells.sheetId).toBe(0);
    expect(requests[3].appendCells.sheetId).toBe(2);
    const customer = strings(requests[2].appendCells.rows[0]);
    expect(customer.slice(1, 4)).toEqual(["Fictional Customer", "", ""]);
    const values = strings(requests[3].appendCells.rows[0]);
    const record = Object.fromEntries(columns.map((name, i) => [name, values[i]]));
    expect(record).toMatchObject({
      customer_id: customer[0],
      policy_number: "00123",
      net_premium: "900",
      premium_amount: "1000",
      insurer_name: "Current",
      prev_insurer_name: "Previous",
      policy_status: "I",
      status: "Active",
      renewal_date: "2026-07-09",
      start_date: "2025-07-10",
      policy_issued_date: "2025-07-01",
      ncb_amount: "-123.45",
      regn_no: "=1+1",
      product_id: "001",
    });
    for (const field of reportKeys) if (field !== "full_name") expect(columns).toContain(field);
  });

  it("does not write when all policies already exist", async () => {
    const request = mockSheets();
    expect((await writeDemoReport({ ...input, rows: input.rows.slice(0, 1) })).imported).toBe(0);
    expect(request).toHaveBeenCalledOnce();
  });

  it("refuses to overwrite unexpected headers", async () => {
    const request = mockSheets(["another_column"]);
    await expect(writeDemoReport(input)).rejects.toThrow(/conflict/);
    expect(request).toHaveBeenCalledOnce();
  });
});
