import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Route } from "@/routes/_authenticated/import";
import { customersQuery } from "@/features/customers/api";
import { policiesQuery } from "@/features/renewals/api";
import { endCacheSession } from "@/lib/session-cache";
import { exampleFile, exampleRow } from "./report-fixture";

const save = vi.hoisted(() => vi.fn());
vi.mock("@/lib/nestjs-api", () => ({
  nestApiList: async () => [],
  nestApiRequest: (...args: unknown[]) => save(...args),
}));

let client: QueryClient;
beforeEach(async () => {
  save.mockReset();
  client = new QueryClient();
  await Promise.all([client.fetchQuery(customersQuery), client.fetchQuery(policiesQuery)]);
});
afterEach(() => {
  cleanup();
  client.clear();
});

async function review(repeatedRows = false) {
  const Page = Route.options.component!;
  render(
    <QueryClientProvider client={client}>
      <Page />
    </QueryClientProvider>,
  );
  const rows = [exampleRow()];
  if (repeatedRows) rows.push(exampleRow({ premium_amount: "1250" }));
  const file = { name: "Report.xls", size: 4096, text: async () => exampleFile(...rows) };
  fireEvent.change(screen.getByLabelText(/Business Report/), { target: { files: [file] } });
  const insurer = await screen.findByLabelText(/Current insurer/);
  fireEvent.change(insurer, { target: { value: "Test Insurer" } });
  expect(screen.getByRole("button", { name: /^Import / })).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox"));
}

describe("Report import page", () => {
  it("imports every row with a repeated policy number without requiring a choice", async () => {
    save.mockResolvedValue({ imported: 2, skipped: [] });
    await review(true);
    expect(screen.getByText("Repeated policy rows included")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Import 2 policies$/ })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: /^Import / }));
    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    await screen.findByRole("heading", { name: /Import complete/ });
    const [path, options] = save.mock.calls[0]!;
    expect(path).toBe("/imports/report");
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body)).toEqual({
      insurer: "Test Insurer",
      rows: [exampleRow(), exampleRow({ premium_amount: "1250" })],
    });
  });

  for (const signOut of [false, true]) {
    it(
      signOut ? "keeps cleared data empty after sign-out" : "rolls back a failed import",
      async () => {
        let fail!: () => void;
        save.mockImplementation(
          () =>
            new Promise((_, reject) => {
              fail = () => reject(new Error("failed"));
            }),
        );
        await review();
        fireEvent.click(screen.getByRole("button", { name: /^Import / }));
        await waitFor(() => expect(save).toHaveBeenCalledOnce());
        expect(client.getQueryData(customersQuery.queryKey)).toHaveLength(1);
        expect(client.getQueryData(policiesQuery.queryKey)).toHaveLength(1);
        if (signOut) {
          endCacheSession(client);
          client.clear();
        }
        fail();
        await screen.findByRole("alert");
        expect(client.getQueryData(customersQuery.queryKey)).toEqual(signOut ? undefined : []);
        expect(client.getQueryData(policiesQuery.queryKey)).toEqual(signOut ? undefined : []);
      },
    );
  }
});
