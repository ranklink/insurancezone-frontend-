// @refresh reset
import { useRef, useState, type DragEvent, type ChangeEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  LoaderCircle,
  RotateCcw,
  Upload,
} from "lucide-react";
import { PageHeader } from "@/components/app/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useImportReport } from "@/features/imports/api";
import {
  MAX_FILE_BYTES,
  readReport,
  type ReportPreview as Preview,
} from "@/features/imports/parse-report";
import { ReportPreview } from "@/features/imports/ReportPreview";
import { MAX_POLICIES, reportKeys } from "@/lib/business-report";

export const Route = createFileRoute("/_authenticated/import")({
  component: ImportPage,
  head: () => ({ meta: [{ title: "Import · RenewDesk" }] }),
});

function ImportPage() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [report, setReport] = useState<Preview>();
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [filename, setFilename] = useState("");
  const [fileSize, setFileSize] = useState(0);
  const mutation = useImportReport();

  async function choose(file?: File) {
    if (!file) return;
    mutation.reset();
    setReport(undefined);
    setFilename(file.name);
    setFileSize(file.size);
    setError("");
    setReading(true);
    try {
      setReport(await readReport(file));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not read this file.");
    } finally {
      setReading(false);
    }
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    void choose(file);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    void choose(event.dataTransfer.files?.[0]);
  }

  function startOver() {
    mutation.reset();
    setReport(undefined);
    setError("");
    setFilename("");
    setFileSize(0);
    if (fileInput.current) fileInput.current.value = "";
  }

  return (
    <>
      <PageHeader
        title="Import policies"
        description="Add policies from your insurer's Business Report. Review every row before saving."
      />
      <div className="mx-auto max-w-5xl space-y-6">
        <section aria-label="Import steps" className="grid grid-cols-3 rounded-xl border bg-card">
          <Step number="1" label="Upload file" state={report ? "complete" : "active"} />
          <Step
            number="2"
            label="Review records"
            state={mutation.isSuccess ? "complete" : report ? "active" : "pending"}
          />
          <Step
            number="3"
            label="Confirm import"
            state={mutation.isSuccess ? "complete" : "pending"}
          />
        </section>

        <section className="space-y-4 rounded-xl border bg-card p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <FileSpreadsheet className="size-5" aria-hidden />
            </span>
            <div>
              <h2 className="font-semibold">Upload a Business Report</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Select the original HTML-based .xls export with all {reportKeys.length} columns.
                Maximum {MAX_POLICIES} policies and {formatBytes(MAX_FILE_BYTES)}.
              </p>
            </div>
          </div>

          <div
            onDragEnter={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null))
                setDragging(false);
            }}
            onDrop={onDrop}
            className={`rounded-xl border border-dashed p-6 text-center transition-colors sm:p-9 ${dragging ? "border-primary bg-primary/5" : "bg-muted/20"}`}
          >
            <Upload className="mx-auto size-7 text-muted-foreground" aria-hidden />
            <p className="mt-3 font-medium">Drop your report here</p>
            <p className="mt-1 text-sm text-muted-foreground">or browse files on your device</p>
            <Input
              ref={fileInput}
              id="report-file"
              aria-label="Business Report (.xls)"
              type="file"
              className="sr-only"
              accept=".xls,application/vnd.ms-excel"
              aria-describedby="report-hint"
              disabled={reading || mutation.isPending}
              onChange={onFileChange}
            />
            <Button
              type="button"
              variant="outline"
              className="mt-4 min-h-11"
              disabled={reading || mutation.isPending}
              onClick={() => fileInput.current?.click()}
            >
              Choose .xls file
            </Button>
            <p id="report-hint" className="mt-3 text-xs text-muted-foreground">
              Your file is parsed in this browser. Nothing is saved until you confirm the import.
            </p>
          </div>

          {filename && (
            <div
              className="flex min-w-0 items-center gap-3 rounded-lg border p-3"
              role="status"
              aria-live="polite"
            >
              {reading ? (
                <LoaderCircle className="size-5 shrink-0 animate-spin text-primary" aria-hidden />
              ) : (
                <FileText className="size-5 shrink-0 text-primary" aria-hidden />
              )}
              <div className="min-w-0 flex-1">
                <p className="break-all text-sm font-medium">{filename}</p>
                <p className="text-xs text-muted-foreground">
                  {reading ? "Reading and checking rows…" : formatBytes(fileSize)}
                </p>
              </div>
              {report && !reading ? (
                <CheckCircle2 className="size-5 shrink-0 text-green-600" aria-label="File ready" />
              ) : null}
            </div>
          )}
          {error && <Message title="File could not be read">{error}</Message>}
        </section>

        {mutation.isSuccess ? (
          <ImportSuccess
            imported={mutation.data.imported}
            repeated={report?.duplicates ?? 0}
            startOver={startOver}
          />
        ) : report ? (
          <Review report={report} filename={filename} mutation={mutation} />
        ) : null}
      </div>
    </>
  );
}

function Step({
  number,
  label,
  state,
}: {
  number: string;
  label: string;
  state: "complete" | "active" | "pending";
}) {
  return (
    <div
      className={`flex items-center gap-2 border-b-2 p-3 text-sm sm:gap-3 sm:p-4 ${state === "active" ? "border-primary text-foreground" : state === "complete" ? "border-green-600 text-foreground" : "border-transparent text-muted-foreground"}`}
    >
      <span
        className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${state === "active" ? "bg-primary text-primary-foreground" : state === "complete" ? "bg-green-600 text-white" : "bg-muted text-muted-foreground"}`}
      >
        {state === "complete" ? <CheckCircle2 className="size-4" aria-label="Complete" /> : number}
      </span>
      <span className="min-w-0 leading-tight">{label}</span>
    </div>
  );
}

function Review({
  report,
  filename,
  mutation,
}: {
  report: Preview;
  filename: string;
  mutation: ReturnType<typeof useImportReport>;
}) {
  const [insurer, setInsurer] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const selected = report.entries;
  const ready =
    !report.errors.length &&
    selected.length > 0 &&
    confirmed &&
    insurer.trim().length > 0 &&
    !mutation.isPending;

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready) return;
    mutation.mutate({ rows: selected.map((entry) => entry.row), insurer: insurer.trim() });
  }

  return (
    <form className="space-y-5" onSubmit={submit}>
      <section className="rounded-xl border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">Step 2 · Review records</p>
            <h2 className="mt-1 text-lg font-semibold">Review this import</h2>
            <p className="mt-1 break-all text-sm text-muted-foreground">{filename}</p>
          </div>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => document.getElementById("report-file")?.click()}
            disabled={mutation.isPending}
          >
            Replace file
          </Button>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <Summary
            label="Ready to import"
            value={report.errors.length ? "—" : selected.length}
            tone="good"
          />
          <Summary
            label="Repeated policy rows included"
            value={report.duplicates}
            tone={report.duplicates ? "attention" : "good"}
          />
        </div>
      </section>

      {report.errors.length > 0 && (
        <Message
          title={`${report.errors.length} ${report.errors.length === 1 ? "row needs" : "rows need"} correction`}
        >
          <p>Fix these values in the source report, then upload the corrected file.</p>
          <ul className="mt-2 max-h-48 list-inside list-disc space-y-1 overflow-auto">
            {report.errors.slice(0, 20).map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
          {report.errors.length > 20 ? <p className="mt-2">Showing the first 20 issues.</p> : null}
        </Message>
      )}

      {!report.errors.length && <ReportPreview entries={selected} />}

      {!report.errors.length && selected.length > 0 && (
        <section className="space-y-5 rounded-xl border bg-card p-5 sm:p-6">
          <div>
            <p className="text-sm text-muted-foreground">Step 3 · Confirm import</p>
            <h2 className="mt-1 text-lg font-semibold">Import settings</h2>
          </div>
          <div className="max-w-xl space-y-2">
            <Label htmlFor="insurer">Current insurer for these policies</Label>
            <Input
              id="insurer"
              required
              maxLength={150}
              className="h-11"
              value={insurer}
              onChange={(event) => setInsurer(event.target.value)}
              placeholder="Enter the current insurer name"
            />
            <p className="text-sm text-muted-foreground">
              The report's previous insurer is retained as policy history. Gross Premium is used as
              the current policy premium.
            </p>
          </div>
          <div className="rounded-lg bg-muted/50 p-4 text-sm">
            <p className="font-medium">Before you confirm</p>
            <ul className="mt-2 list-inside list-disc space-y-1 text-muted-foreground">
              <li>
                Existing policy numbers and repeated rows are added as separate records, without
                merging.
              </li>
              <li>
                Each imported policy creates a customer record. Contact numbers are not included in
                this report.
              </li>
              <li>Risk Expiry Date is saved as the renewal date.</li>
            </ul>
          </div>
          <div className="flex items-start gap-3">
            <input
              type="checkbox"
              id="import-authorized"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
              disabled={mutation.isPending}
              className="mt-1 size-4 shrink-0 accent-primary"
            />
            <Label htmlFor="import-authorized" className="cursor-pointer leading-relaxed">
              I confirm I am authorized to import this customer and policy information into this
              workspace.
            </Label>
          </div>
          {mutation.isError && (
            <Message title="Import was not completed">
              {mutation.error.message ||
                "Check the workspace connection and try again. No successful import was confirmed."}
            </Message>
          )}
          <Button type="submit" className="min-h-11 w-full sm:w-auto" disabled={!ready}>
            {mutation.isPending ? (
              <>
                <LoaderCircle className="animate-spin" /> Importing…
              </>
            ) : (
              <>
                Import {selected.length} {selected.length === 1 ? "policy" : "policies"}
              </>
            )}
          </Button>
        </section>
      )}
    </form>
  );
}

function Summary({
  label,
  value,
  tone,
}: {
  label: string;
  value: number | string;
  tone: "good" | "attention" | "neutral";
}) {
  const color =
    tone === "good"
      ? "text-green-700"
      : tone === "attention"
        ? "text-amber-700"
        : "text-foreground";
  return (
    <div className="rounded-lg border bg-background p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-1 text-xl font-semibold tabular-nums ${color}`}>{value}</p>
    </div>
  );
}

function Message({ children, title }: { children: React.ReactNode; title: string }) {
  return (
    <section
      role="alert"
      className="flex gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm"
    >
      <AlertCircle className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
      <div className="min-w-0">
        <h2 className="font-semibold text-destructive">{title}</h2>
        <div className="mt-1 text-foreground">{children}</div>
      </div>
    </section>
  );
}

function ImportSuccess({
  imported,
  repeated,
  startOver,
}: {
  imported: number;
  repeated: number;
  startOver: () => void;
}) {
  return (
    <section
      role="status"
      className="rounded-xl border border-green-600/30 bg-green-600/5 p-5 sm:p-6"
    >
      <div className="flex items-start gap-3">
        <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-green-700" aria-hidden />
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold">Import complete</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {imported} {imported === 1 ? "policy was" : "policies were"} saved to your workspace.
          </p>
        </div>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <Summary label="Policies imported" value={imported} tone="good" />
        <Summary
          label="Repeated policy rows included"
          value={repeated}
          tone={repeated ? "attention" : "neutral"}
        />
      </div>
      <Button type="button" variant="outline" className="mt-5 min-h-11" onClick={startOver}>
        <RotateCcw /> Import another report
      </Button>
    </section>
  );
}

function formatBytes(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
