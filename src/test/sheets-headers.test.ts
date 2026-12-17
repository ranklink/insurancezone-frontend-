import { afterEach, describe, expect, it, vi } from "vitest";
import { readTabs } from "@/lib/sheets.server";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("reads customer IDs when their known-position header is blank", async () => {
  vi.stubEnv("LOVABLE_API_KEY", "test");
  vi.stubEnv("GOOGLE_SHEETS_API_KEY", "test");
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        valueRanges: [
          {
            values: [
              ["", "full_name", "phone"],
              ["CUST-001", "Aarav Sharma", "90000-00001 (Dummy)"],
            ],
          },
        ],
      }),
    }),
  );
  const rows = await readTabs(["customers"], "fictional-test-sheet");
  expect(rows.customers).toEqual([
    { _row: "2", id: "CUST-001", full_name: "Aarav Sharma", phone: "90000-00001 (Dummy)" },
  ]);
});

describe("Google Sheets connection diagnostics", () => {
  it("names the missing server settings without making a network request", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "");
    vi.stubEnv("GOOGLE_SHEETS_API_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(readTabs(["customers"])).rejects.toThrow(
      "Add LOVABLE_API_KEY and GOOGLE_SHEETS_API_KEY to the server environment",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("explains that a rejected connection may lack spreadsheet access", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "test");
    vi.stubEnv("GOOGLE_SHEETS_API_KEY", "test");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 403 }));

    await expect(readTabs(["customers"])).rejects.toThrow(
      "confirm its Google account can access the RenewDesk spreadsheet",
    );
  });
});
