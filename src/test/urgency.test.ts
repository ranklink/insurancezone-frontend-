import { describe, expect, it } from "vitest";
import {
  byUrgency,
  inTab,
  needsCallToday,
  statusFor,
  urgencyOf,
  type PolicyStatus,
} from "@/lib/urgency";
import { formatINR, formatPhone, formatDate, daysBetween } from "@/lib/format";

const today = "2026-11-28";
const p = (
  renewal_date: string,
  extra: Partial<{ status: PolicyStatus; next_followup_date: string | null }> = {},
) => ({
  renewal_date,
  status: "Renewal Due" as const,
  next_followup_date: null,
  ...extra,
});

describe("urgency", () => {
  it("marks past renewal dates overdue", () => {
    expect(urgencyOf(p("2026-11-25"), today).urgency).toBe("overdue");
  });
  it("uses the same renewal-date urgency for policy status filtering", () => {
    expect(statusFor(p("2026-11-25", { status: "Active" }), today)).toBe("Overdue");
    expect(statusFor(p("2026-12-02", { status: "Active" }), today)).toBe("Renewal Due");
    expect(statusFor(p("2027-02-01", { status: "Renewed" }), today)).toBe("Renewed");
    expect(statusFor(p("2026-11-20", { status: "Lapsed" }), today)).toBe("Lapsed");
  });
  it("orange within 7 days, amber within 30", () => {
    expect(urgencyOf(p("2026-12-05"), today).urgency).toBe("soon");
    expect(urgencyOf(p("2026-12-20"), today).urgency).toBe("due");
  });
  it("future follow-up removes policy from today's calls until that date", () => {
    expect(needsCallToday(p("2026-11-30", { next_followup_date: "2026-12-01" }), today)).toBe(
      false,
    );
    expect(needsCallToday(p("2026-11-30", { next_followup_date: "2026-11-28" }), today)).toBe(true);
  });
  it("lapsed policies never appear in the queue", () => {
    expect(inTab(p("2026-11-20", { status: "Lapsed" }), "overdue", today)).toBe(false);
  });
  it("sorts by renewal date then highest premium", () => {
    const list = [
      { renewal_date: "2026-12-01", premium_amount: 100 },
      { renewal_date: "2026-11-30", premium_amount: 50 },
      { renewal_date: "2026-12-01", premium_amount: 900 },
    ].sort(byUrgency);
    expect(list.map((x) => x.premium_amount)).toEqual([50, 900, 100]);
  });
});

describe("Indian formats", () => {
  it("formats currency with Indian grouping", () => {
    expect(formatINR(125000)).toBe("₹1,25,000");
  });
  it("formats phone and date", () => {
    expect(formatPhone("+919876543210")).toBe("+91 98765 43210");
    expect(formatDate("2026-12-02")).toBe("02/12/2026");
    expect(daysBetween("2026-11-28", "2026-12-02")).toBe(4);
  });
});
