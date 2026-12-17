import { daysBetween } from "./format";

export type PolicyStatus =
  "Active" | "Renewal Due" | "Overdue" | "Renewed" | "Lapsed" | "Cancelled";
export type Urgency = "overdue" | "soon" | "due" | "renewed" | "inactive" | "active";

export interface QueueItemLike {
  renewal_date: string;
  status: PolicyStatus;
  next_followup_date: string | null;
}

export function urgencyOf(p: QueueItemLike, today: string): { urgency: Urgency; days: number } {
  const days = daysBetween(today, p.renewal_date);
  if (p.status === "Lapsed" || p.status === "Cancelled") return { urgency: "inactive", days };
  if (days < 0) return { urgency: "overdue", days };
  if (days <= 7) return { urgency: "soon", days };
  if (days <= 30) return { urgency: "due", days };
  if (p.status === "Renewed") return { urgency: "renewed", days };
  return { urgency: "active", days };
}

export function statusFor(p: QueueItemLike, today: string): PolicyStatus {
  const { urgency } = urgencyOf(p, today);
  if (urgency === "overdue") return "Overdue";
  if (urgency === "soon" || urgency === "due") return "Renewal Due";
  if (urgency === "renewed") return "Renewed";
  if (urgency === "inactive") return p.status;
  return "Active";
}

export function isOpen(p: QueueItemLike): boolean {
  return p.status !== "Lapsed" && p.status !== "Cancelled";
}

/** A follow-up date in the future hides the policy from today's calls until that date. */
export function needsCallToday(p: QueueItemLike, today: string): boolean {
  if (!isOpen(p)) return false;
  if (p.next_followup_date && p.next_followup_date > today) return false;
  if (p.next_followup_date && p.next_followup_date <= today) return true;
  return daysBetween(today, p.renewal_date) <= 7;
}

export type QueueTab = "overdue" | "today" | "next7" | "next30";

export function inTab(p: QueueItemLike, tab: QueueTab, today: string): boolean {
  if (!isOpen(p)) return false;
  const days = daysBetween(today, p.renewal_date);
  switch (tab) {
    case "overdue":
      return days < 0;
    case "today":
      return needsCallToday(p, today);
    case "next7":
      return days >= 0 && days <= 7;
    case "next30":
      return days >= 0 && days <= 30;
  }
}

/** Most urgent first (earliest renewal date), then highest premium. */
export function byUrgency<T extends { renewal_date: string; premium_amount: number }>(
  a: T,
  b: T,
): number {
  if (a.renewal_date !== b.renewal_date) return a.renewal_date < b.renewal_date ? -1 : 1;
  return Number(b.premium_amount) - Number(a.premium_amount);
}

/** Outcome -> suggested days until follow-up */
export const FOLLOWUP_SUGGESTION: Record<string, number> = {
  Connected: 3,
  "No Answer": 1,
  Busy: 1,
  "Wrong Number": 7,
  "Call Back Later": 1,
};
