// @refresh reset
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { ResponsiveDialog } from "@/components/app/ResponsiveDialog";
import { addDays, formatDate, toISODate } from "@/lib/format";
import { FOLLOWUP_SUGGESTION } from "@/lib/urgency";
import { OUTCOME_LABELS, RESPONSE_LABELS, useLogCall, type CallOutcome, type CallResponse, type QueueItem } from "./api";

const OUTCOMES = Object.keys(OUTCOME_LABELS) as CallOutcome[];
const RESPONSES = Object.keys(RESPONSE_LABELS) as CallResponse[];
const CHIPS = [
  { label: "Tomorrow", days: 1 },
  { label: "In 3 days", days: 3 },
  { label: "In a week", days: 7 },
];

function Segment<T extends string>({ options, labels, value, onChange, name }: { options: T[]; labels: Record<T, string>; value: T | null; onChange: (v: T) => void; name: string }) {
  return (
    <div role="radiogroup" aria-label={name} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          role="radio"
          aria-checked={value === o}
          onClick={() => onChange(o)}
          className={cn(
            "min-h-11 rounded-md border px-3 text-sm font-medium transition-colors md:min-h-9",
            value === o ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
          )}
        >
          {labels[o]}
        </button>
      ))}
    </div>
  );
}

export function CallLogDialog({ policy, open, onOpenChange }: { policy: QueueItem | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  const today = toISODate(new Date());
  const [outcome, setOutcome] = useState<CallOutcome | null>(null);
  const [response, setResponse] = useState<CallResponse | null>(null);
  const [followup, setFollowup] = useState<string>("");
  const [touchedFollowup, setTouchedFollowup] = useState(false);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const logCall = useLogCall();

  useEffect(() => {
    if (open) {
      setOutcome(null); setResponse(null); setFollowup(""); setTouchedFollowup(false); setNotes(""); setError(null);
    }
  }, [open, policy?.id]);

  const pickOutcome = (o: CallOutcome) => {
    setOutcome(o);
    if (!touchedFollowup) setFollowup(addDays(today, FOLLOWUP_SUGGESTION[o] ?? 1));
  };

  if (!policy) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!outcome) return setError("Choose how the call went.");
    if (followup && followup < today) return setError("Pick a follow-up date from today onwards.");
    logCall.mutate(
      { policy, outcome, response, next_followup_date: followup || null, notes: notes.trim() },
      { onSuccess: () => onOpenChange(false) },
    );
    onOpenChange(false);
  };

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} title="Log call" description={`${policy.customer.full_name} · ${policy.policy_type} · ${policy.insurer_name}`}>
      <form onSubmit={submit} className="space-y-5">
        <div className="space-y-2">
          <Label>Outcome</Label>
          <Segment name="Outcome" options={OUTCOMES} labels={OUTCOME_LABELS} value={outcome} onChange={pickOutcome} />
        </div>
        {outcome === "Connected" ? (
          <div className="space-y-2">
            <Label>Customer response <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Segment name="Customer response" options={RESPONSES} labels={RESPONSE_LABELS} value={response} onChange={setResponse} />
          </div>
        ) : null}
        <div className="space-y-2">
          <Label htmlFor="followup">Next follow-up date <span className="font-normal text-muted-foreground">(optional)</span></Label>
          <div className="flex flex-wrap gap-2">
            {CHIPS.map((c) => {
              const v = addDays(today, c.days);
              return (
                <button key={c.label} type="button" onClick={() => { setFollowup(v); setTouchedFollowup(true); }}
                  className={cn("min-h-11 rounded-md border px-3 text-sm md:min-h-9", followup === v ? "border-primary bg-accent text-accent-foreground" : "bg-card hover:bg-accent")}>
                  {c.label}
                </button>
              );
            })}
          </div>
          <Input id="followup" type="date" min={today} value={followup} onChange={(e) => { setFollowup(e.target.value); setTouchedFollowup(true); }} className="h-11 md:h-9" />
          {followup ? <p className="text-xs text-muted-foreground">Follow up on {formatDate(followup)}</p> : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="notes">Notes <span className="font-normal text-muted-foreground">(optional)</span></Label>
          <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
        </div>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <Button type="submit" className="h-11 w-full md:h-9" disabled={logCall.isPending}>
          {logCall.isPending ? <Loader2 className="animate-spin" /> : null} Save call
        </Button>
      </form>
    </ResponsiveDialog>
  );
}
