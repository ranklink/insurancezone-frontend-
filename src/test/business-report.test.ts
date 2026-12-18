import { describe, it, expect } from "vitest";
import { parseReport } from "@/features/imports/parse-report";
import { demoImportSchema, importSchema, reportKeys, reportRow } from "@/lib/business-report";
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
