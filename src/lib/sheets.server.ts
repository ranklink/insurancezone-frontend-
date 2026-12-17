// Google Sheets is RenewDesk's only data store. Server-only.
const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_sheets/v4";
export const SPREADSHEET_ID = "14NXqspM7XvOJLGop5fOs7G9MNW3ldRwJYphrcSOKu6U";

export const TABS = {
  customers: {
    name: "Customers",
    cols: [
      "id",
      "full_name",
      "phone",
      "alt_phone",
      "email",
      "address",
      "date_of_birth",
      "notes",
      "assigned_agent_id",
      "created_at",
      "vehicle_type",
      "vehicle_registration",
      "vehicle_make",
      "vehicle_model",
      "expiry_date",
      "ncb_percent",
      "od_premium",
      "tp_premium",
      "total_premium",
      "add_on_covers",
    ],
  },
  policies: {
    name: "Policies",
    cols: [
      "id",
      "customer_id",
      "policy_number",
      "insurer_name",
      "policy_type",
      "plan_name",
      "sum_assured",
      "premium_amount",
      "payment_frequency",
      "start_date",
      "renewal_date",
      "status",
      "vehicle_or_insured_details",
      "document_url",
      "created_at",
    ],
  },
  callLogs: {
    name: "CallLogs",
    cols: [
      "id",
      "policy_id",
      "customer_id",
      "agent_id",
      "agent_name",
      "called_at",
      "outcome",
      "response",
      "next_followup_date",
      "notes",
    ],
  },
  policyTerms: {
    name: "PolicyTerms",
    cols: [
      "id",
      "policy_id",
      "start_date",
      "renewal_date",
      "premium_amount",
      "renewed_by",
      "renewed_at",
    ],
  },
} as const;
export type TabKey = keyof typeof TABS;
export type Row = Record<string, string> & { _row: string };

async function call<T = unknown>(
  method: string,
  path: string,
  body?: unknown,
  spreadsheetId = SPREADSHEET_ID,
): Promise<T> {
  const lovableKey = process.env["LOVABLE_API_KEY"]?.trim();
  const sheetsKey = process.env["GOOGLE_SHEETS_API_KEY"]?.trim();
  const missing = [
    ...(!lovableKey?.trim() ? ["LOVABLE_API_KEY"] : []),
    ...(!sheetsKey?.trim() ? ["GOOGLE_SHEETS_API_KEY"] : []),
  ];
  if (!lovableKey || !sheetsKey) {
    throw new Error(
      `Google Sheets is not configured on the server. Add ${missing.join(" and ")} to the server environment, then restart the app.`,
    );
  }
  const res = await fetch(`${GATEWAY_URL}/spreadsheets/${spreadsheetId}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": sheetsKey,
      "Content-Type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!res.ok) {
    console.error(`Sheets request failed [${res.status}]`);
    if (res.status === 429)
      throw new Error("Google Sheets is busy right now. Wait a few seconds and try again.");
    if (res.status === 401 || res.status === 403) {
      throw new Error(
        "Google Sheets rejected the connection. Verify the Sheets connector credentials and confirm its Google account can access the RenewDesk spreadsheet.",
      );
    }
    if (res.status === 404) {
      throw new Error("The configured RenewDesk spreadsheet could not be found.");
    }
    throw new Error("Couldn't reach the Google Sheet. Try again in a moment.");
  }
  return (await res.json()) as T;
}

function toRows(values: string[][] | undefined, cols: readonly string[]): Row[] {
  const [header, ...rest] = values ?? [];
  const head = header ?? [...cols];
  return rest
    .map((r, i) => {
      const o: Record<string, string> = { _row: String(i + 2) };
      head.forEach((h, j) => {
        const column = h.trim() || cols[j];
        if (column) o[column] = String(r[j] ?? "");
      });
      return o as Row;
    })
    .filter((r) => r["id"]);
}

/** One batched read for several tabs (Google allows ~60 reads/minute). */
export function readTabs(
  keys: ["customers", "policies"],
  spreadsheetId: string,
  mode: "import",
): Promise<ImportTarget>;
export function readTabs<K extends TabKey>(
  keys: K[],
  spreadsheetId?: string,
): Promise<Record<K, Row[]>>;
export async function readTabs<K extends TabKey>(
  keys: K[],
  spreadsheetId = SPREADSHEET_ID,
  mode?: "import",
): Promise<Record<K, Row[]> | ImportTarget> {
  if (mode === "import") return readImportTarget(spreadsheetId);
  const qs = keys.map((k) => `ranges=${TABS[k].name}!A:Z`).join("&");
  const data = await call<{ valueRanges?: { values?: string[][] }[] }>(
    "GET",
    `/values:batchGet?${qs}&valueRenderOption=FORMATTED_VALUE`,
    undefined,
    spreadsheetId,
  );
  const out = {} as Record<K, Row[]>;
  keys.forEach((k, i) => (out[k] = toRows(data.valueRanges?.[i]?.values, TABS[k].cols)));
  return out;
}

export async function appendRow(
  key: TabKey,
  obj: Record<string, string | number | null>,
  spreadsheetId = SPREADSHEET_ID,
) {
  if (key === "customers") await ensureCustomerHeaders(spreadsheetId);
  const row = TABS[key].cols.map((c) => (obj[c] == null ? "" : String(obj[c])));
  await call(
    "POST",
    `/values/${TABS[key].name}!A1:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    { values: [row] },
    spreadsheetId,
  );
}

/** Update named columns of one existing row (row number from readTabs' _row). */
export async function updateCells(
  key: TabKey,
  rowNumber: string,
  patch: Record<string, string | number>,
  spreadsheetId = SPREADSHEET_ID,
) {
  if (key === "customers") await ensureCustomerHeaders(spreadsheetId);
  const cols = TABS[key].cols as readonly string[];
  const data = Object.entries(patch).map(([col, v]) => {
    const idx = cols.indexOf(col);
    if (idx < 0) throw new Error("Unknown Sheet column.");
    const letter = String.fromCharCode(65 + idx);
    return { range: `${TABS[key].name}!${letter}${rowNumber}`, values: [[String(v)]] };
  });
  await call("POST", `/values:batchUpdate`, { valueInputOption: "RAW", data }, spreadsheetId);
}

async function ensureCustomerHeaders(spreadsheetId: string) {
  await call(
    "POST",
    "/values:batchUpdate",
    {
      valueInputOption: "RAW",
      data: [
        {
          range: `${TABS.customers.name}!A1:T1`,
          values: [TABS.customers.cols],
        },
      ],
    },
    spreadsheetId,
  );
}

interface Grid {
  properties: { sheetId: number; title: string; gridProperties: { columnCount: number } };
  data: { startRow?: number; rowData?: { values?: { formattedValue?: string }[] }[] }[];
}

interface ImportTarget {
  spreadsheetId: string;
  customers: Grid;
  policies: Grid;
  numbers: string[];
}

// Get tab IDs, headers and the policy number index in the same request.
async function readImportTarget(spreadsheetId: string): Promise<ImportTarget> {
  const query = new URLSearchParams({
    fields:
      "sheets(properties(sheetId,title,gridProperties(columnCount)),data(startRow,rowData(values(formattedValue))))",
  });
  for (const range of ["Customers!1:1", "Policies!1:1", "Policies!C2:C"])
    query.append("ranges", range);
  const { sheets } = await call<{ sheets: Grid[] }>("GET", "?" + query, undefined, spreadsheetId);
  const customers = sheets.find((tab) => tab.properties.title === TABS.customers.name);
  const policies = sheets.find((tab) => tab.properties.title === TABS.policies.name);
  const index = policies?.data.find((range) => range.startRow === 1);
  if (!customers || !policies || !index) throw new Error("Cannot verify the import destination.");
  const numbers = (index.rowData ?? []).map((row) => row.values?.[0]?.formattedValue ?? "");
  return { spreadsheetId, customers, policies, numbers };
}

function headerNames(tab: Grid) {
  const cells = tab.data.find((range) => !range.startRow)?.rowData?.[0]?.values ?? [];
  return cells.map((cell) => cell.formattedValue?.trim() ?? "");
}

function headers(tab: Grid, expected: readonly string[]) {
  const names = headerNames(tab);
  if (expected.some((name, i) => names[i] !== name && !(i === 0 && names[i] === ""))) {
    throw new Error("Unexpected Sheet headers. Check the RenewDesk column order.");
  }
  return names;
}

type ImportRecord = Record<string, string>;
function cellRow(values: readonly string[]) {
  // Explicit string values keep identifiers intact and prevent formula evaluation.
  return { values: values.map((stringValue) => ({ userEnteredValue: { stringValue } })) };
}

function appendCells(tab: Grid, columns: readonly string[], records: ImportRecord[]) {
  return {
    appendCells: {
      sheetId: tab.properties.sheetId,
      rows: records.map((record) => cellRow(columns.map((key) => record[key] ?? ""))),
      fields: "userEnteredValue",
    },
  };
}

/** Header extension and both appends succeed or fail as a single Sheets operation. */
export async function appendImport(
  target: ImportTarget,
  extraColumns: string[],
  customers: ImportRecord[],
  policies: ImportRecord[],
) {
  if (!policies.length) return;
  const customerBase = TABS.customers.cols.slice(0, 10);
  const existingCustomerHeaders = headers(target.customers, customerBase);
  const existingCustomerExtra = existingCustomerHeaders.slice(customerBase.length);
  const customerExtra = TABS.customers.cols.slice(customerBase.length);
  if (existingCustomerExtra.some((name, index) => name && name !== customerExtra[index])) {
    throw new Error("The customer Sheet columns conflict with the RenewDesk customer fields.");
  }
  const base = TABS.policies.cols;
  const existing = headers(target.policies, base).slice(base.length);
  const { sheetId, gridProperties } = target.policies.properties;
  const columns = [...base, ...extraColumns];
  const requests: unknown[] = [];
  if (!existingCustomerExtra.some(Boolean)) {
    const missingColumns =
      TABS.customers.cols.length - target.customers.properties.gridProperties.columnCount;
    if (missingColumns > 0)
      requests.push({
        appendDimension: {
          sheetId: target.customers.properties.sheetId,
          dimension: "COLUMNS",
          length: missingColumns,
        },
      });
    requests.push({
      updateCells: {
        start: {
          sheetId: target.customers.properties.sheetId,
          rowIndex: 0,
          columnIndex: customerBase.length,
        },
        rows: [cellRow(customerExtra)],
        fields: "userEnteredValue",
      },
    });
  }
  if (existing.some(Boolean)) {
    if (extraColumns.some((key, i) => existing[i] !== key)) {
      throw new Error("The report columns conflict with existing Sheet headers.");
    }
  } else {
    const length = columns.length - gridProperties.columnCount;
    if (length > 0) requests.push({ appendDimension: { sheetId, dimension: "COLUMNS", length } });
    requests.push({
      updateCells: {
        start: { sheetId, rowIndex: 0, columnIndex: base.length },
        rows: [cellRow(extraColumns)],
        fields: "userEnteredValue",
      },
    });
  }
  requests.push(
    appendCells(target.customers, TABS.customers.cols, customers),
    appendCells(target.policies, columns, policies),
  );
  await call("POST", ":batchUpdate", { requests }, target.spreadsheetId);
}
