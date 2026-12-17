import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatDate, formatINR, reportDateISO } from "@/lib/format";
import { REPORT_FIELDS, reportKeys } from "@/lib/business-report";
import type { Entry } from "./parse-report";

function AllFields({ entry }: { entry: Entry }) {
  return (
    <details className="min-w-0 text-sm">
      <summary className="cursor-pointer font-medium text-primary">
        View all {reportKeys.length} fields
      </summary>
      <dl className="mt-3 grid gap-x-5 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
        {reportKeys.map((key) => (
          <div key={key} className="min-w-0 border-t pt-2">
            <dt className="text-xs text-muted-foreground">{REPORT_FIELDS[key]}</dt>
            <dd className="break-words">{entry.row[key] || "—"}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export function ResolveConflict({
  group,
  selected,
  onSelect,
}: {
  group: Entry[];
  selected: number | undefined;
  onSelect: (line: number) => void;
}) {
  const first = group[0]!;
  const differences = reportKeys.filter((key) =>
    group.some((entry) => entry.row[key] !== first.row[key]),
  );
  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="mb-1 break-all text-sm font-medium">
        Choose one row for {first.row.policy_number}
      </legend>
      {group.map((entry) => (
        <div className="space-y-2 rounded-lg border bg-card p-3" key={entry.line}>
          <label className="flex cursor-pointer items-start gap-3 text-sm">
            <input
              className="mt-1 size-4 shrink-0 accent-primary"
              type="radio"
              name={"policy-" + first.line}
              checked={selected === entry.line}
              onChange={() => onSelect(entry.line)}
            />
            <span className="min-w-0 break-words">
              Row {entry.line} · {entry.row.full_name}
              <span className="block text-muted-foreground">
                {differences
                  .map((key) => REPORT_FIELDS[key] + ": " + (entry.row[key] || "—"))
                  .join(" · ")}
              </span>
            </span>
          </label>
          <AllFields entry={entry} />
        </div>
      ))}
    </fieldset>
  );
}

const PAGE_SIZE = 10;

export function ReportPreview({ entries }: { entries: Entry[] }) {
  const [page, setPage] = useState(0);
  if (!entries.length) return null;
  const pages = Math.ceil(entries.length / PAGE_SIZE);
  return (
    <section className="min-w-0 overflow-hidden rounded-xl border bg-card">
      <h2 className="border-b px-4 py-3 font-semibold">Policies to import ({entries.length})</h2>
      <ul className="divide-y">
        {entries.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((entry) => (
          <li key={entry.line} className="space-y-2 p-4 text-sm">
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:gap-6">
              <div className="min-w-0 break-words">
                <p className="font-medium">{entry.row.full_name}</p>
                <p className="text-muted-foreground">
                  Row {entry.line} · {entry.row.policy_number} · {entry.row.policy_type}
                </p>
              </div>
              <div className="tabular-nums">
                <span className="mr-2 text-muted-foreground sm:block">Renewal</span>
                {formatDate(reportDateISO(entry.row.renewal_date))}
              </div>
              <div className="tabular-nums sm:text-right">
                <span className="mr-2 text-muted-foreground sm:mr-0 sm:block">Gross premium</span>
                {formatINR(Number(entry.row.premium_amount))}
              </div>
            </div>
            <AllFields entry={entry} />
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <div className="flex items-center justify-between border-t p-3 text-sm">
          <Button
            type="button"
            variant="outline"
            disabled={!page}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <span>
            {page + 1} of {pages}
          </span>
          <Button
            type="button"
            variant="outline"
            disabled={page + 1 >= pages}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </section>
  );
}
