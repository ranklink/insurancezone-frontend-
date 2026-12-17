import {
  MAX_POLICIES,
  policyKey,
  REPORT_FIELDS,
  reportKeys,
  reportRow,
  type ReportRow,
} from "@/lib/business-report";

export const MAX_FILE_BYTES = 4 * 1024 * 1024;
export type Entry = { line: number; row: ReportRow };
export type ReportPreview = {
  entries: Entry[];
  conflicts: Entry[][];
  duplicates: number;
  errors: string[];
};

const normalize = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();

export function parseReport(source: string): ReportPreview {
  if (
    source.length > MAX_FILE_BYTES ||
    !/^\s*<table\b/i.test(source) ||
    !/<\/table>\s*$/i.test(source)
  ) {
    throw new Error("Choose the original Business Report .xls export (HTML table, up to 4 MB).");
  }
  // Parse in an inert template. Never attach imported markup to the live document.
  const template = document.createElement("template");
  template.innerHTML = source;
  const tables = template.content.querySelectorAll("table");
  const table = tables[0];
  if (tables.length !== 1 || !table || !table.rows[0])
    throw new Error("Expected one report table.");
  if (
    template.content.querySelector(":not(table, thead, tbody, tfoot, tr, th, td, div, span, br, b)")
  ) {
    throw new Error("Unexpected markup in the report. Choose the original export.");
  }
  const [header, ...lines] = Array.from(table.rows, (tr) =>
    Array.from(tr.cells, (cell) => cell.textContent?.trim() ?? ""),
  );
  const names = header!.map(normalize);
  const missing = reportKeys.filter((key) => !names.includes(normalize(REPORT_FIELDS[key])));
  if (missing.length)
    throw new Error("Missing columns: " + missing.map((key) => REPORT_FIELDS[key]).join(", "));
  if (new Set(names).size !== names.length || names.length !== reportKeys.length) {
    throw new Error("The report has repeated or unexpected columns. Check the header row.");
  }
  const indices = reportKeys.map(
    (key) => [key, names.indexOf(normalize(REPORT_FIELDS[key]))] as const,
  );

  const entries: Entry[] = [];
  const seenPolicyNumbers = new Set<string>();
  const errors: string[] = [];
  let duplicates = 0;
  let count = 0;
  lines.forEach((cells, index) => {
    if (!cells.some(Boolean)) return;
    if (
      index === lines.length - 1 &&
      !cells[0] &&
      normalize(cells[1] ?? "") === "total" &&
      !cells.slice(4).some(Boolean)
    )
      return;
    if (++count > MAX_POLICIES)
      throw new Error("Split the report into files of up to " + MAX_POLICIES + " rows.");
    const line = index + 2;
    if (cells.length !== names.length) {
      errors.push("Row " + line + " has the wrong number of cells.");
      return;
    }
    const result = reportRow.safeParse(
      Object.fromEntries(indices.map(([key, i]) => [key, cells[i]])),
    );
    if (!result.success) {
      errors.push(
        "Row " + line + " · " + result.error.issues.map((issue) => issue.message).join(" "),
      );
      return;
    }
    const row = result.data;
    const key = policyKey(row.policy_number);
    if (seenPolicyNumbers.has(key)) {
      duplicates++;
    }
    seenPolicyNumbers.add(key);
    entries.push({ line, row });
  });
  if (!count) throw new Error("The report has no policy rows.");
  return { entries, conflicts: [], duplicates, errors };
}

export async function readReport(file: File) {
  if (!/\.xls$/i.test(file.name) || file.size > MAX_FILE_BYTES) {
    throw new Error("Select a Business Report .xls file up to 4 MB.");
  }
  const text = await file.text();
  if (text.includes("\uFFFD"))
    throw new Error("Unreadable characters in file. Use the original UTF-8 export.");
  return parseReport(text);
}
