import { cn } from "@/lib/utils";
import { urgencyOf, type QueueItemLike } from "@/lib/urgency";

const STYLES = {
  overdue: "bg-overdue text-overdue-foreground",
  soon: "bg-soon text-soon-foreground",
  due: "bg-due text-due-foreground",
  renewed: "bg-renewed text-renewed-foreground",
  inactive: "bg-inactive text-inactive-foreground",
  active: "bg-inactive text-inactive-foreground",
} as const;

export function StatusBadge({ policy, today, className }: { policy: QueueItemLike; today: string; className?: string }) {
  const { urgency, days } = urgencyOf(policy, today);
  let label: string;
  if (urgency === "inactive") label = policy.status;
  else if (urgency === "overdue") label = `Overdue ${-days} ${-days === 1 ? "day" : "days"}`;
  else if (days === 0) label = "Due today";
  else if (urgency === "soon" || urgency === "due") label = `Due in ${days} ${days === 1 ? "day" : "days"}`;
  else if (urgency === "renewed") label = "Renewed";
  else label = "Active";
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium tabular-nums", STYLES[urgency], className)}>
      {label}
    </span>
  );
}
