// @refresh reset
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResponsiveDialog } from "@/components/app/ResponsiveDialog";
import { addYears, formatDate, formatINR } from "@/lib/format";
import { useMarkRenewed, type QueueItem } from "./api";

export function RenewalDialog({ policy, open, onOpenChange }: { policy: QueueItem | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [date, setDate] = useState("");
  const [premium, setPremium] = useState("");
  const [errors, setErrors] = useState<{ date?: string; premium?: string }>({});
  const renew = useMarkRenewed();

  useEffect(() => {
    if (open && policy) {
      setDate(addYears(policy.renewal_date, 1));
      setPremium(String(policy.premium_amount));
      setErrors({});
    }
  }, [open, policy]);

  if (!policy) return null;

  const validate = () => {
    const e: typeof errors = {};
    if (!date || date <= policy.renewal_date) e.date = `Pick a date after ${formatDate(policy.renewal_date)}.`;
    const n = Number(premium);
    if (!premium || Number.isNaN(n) || n <= 0) e.premium = "Enter the new premium in rupees.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!validate()) return;
    renew.mutate({ policy, new_renewal_date: date, new_premium: Number(premium) });
    onOpenChange(false);
  };

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} title="Mark as renewed" description={`${policy.customer.full_name} · ${policy.policy_number}`}>
      <form onSubmit={submit} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="new-date">New renewal date</Label>
          <Input id="new-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} onBlur={validate} className="h-11 md:h-9" />
          <p className="text-xs text-muted-foreground">Current renewal date: {formatDate(policy.renewal_date)}</p>
          {errors.date ? <p className="text-sm text-destructive">{errors.date}</p> : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="new-premium">New premium (₹)</Label>
          <Input id="new-premium" inputMode="decimal" value={premium} onChange={(e) => setPremium(e.target.value.replace(/[^\d.]/g, ""))} onBlur={validate} className="h-11 tabular-nums md:h-9" />
          <p className="text-xs text-muted-foreground">Current premium: {formatINR(policy.premium_amount)}</p>
          {errors.premium ? <p className="text-sm text-destructive">{errors.premium}</p> : null}
        </div>
        <Button type="submit" className="h-11 w-full md:h-9" disabled={renew.isPending}>Mark as renewed</Button>
      </form>
    </ResponsiveDialog>
  );
}
