const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

export function formatINR(value: number | null | undefined): string {
  return inr.format(Number(value ?? 0));
}

/** Short form for dashboard totals: ₹12.5L, ₹1.2Cr */
export function formatINRShort(value: number): string {
  if (value >= 1_00_00_000) return `₹${(value / 1_00_00_000).toFixed(1).replace(/\.0$/, "")}Cr`;
  if (value >= 1_00_000) return `₹${(value / 1_00_000).toFixed(1).replace(/\.0$/, "")}L`;
  return formatINR(value);
}

/** "2026-12-02" -> "02/12/2026" */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

const REPORT_MONTHS = "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(" ");

/** Business Report uses English month abbreviations and two-digit years in the 2000s. */
export function reportDateISO(value: string): string {
  const match = /^(\d{1,2})-([A-Z]{3})-(\d{2}|\d{4})$/.exec(value.toUpperCase());
  if (!match) return value;
  const [, day = "", month = "", year = ""] = match;
  const monthNumber = REPORT_MONTHS.indexOf(month) + 1;
  return [year.length === 2 ? "20" + year : year, String(monthNumber).padStart(2, "0"), day.padStart(2, "0")].join("-");
}

export function canContact(phone: string) {
  return !/dummy/i.test(phone) && isValidIndianMobile(phone);
}

/** Local calendar date as YYYY-MM-DD */
export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + days);
  return toISODate(dt);
}

export function addYears(iso: string, years: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return toISODate(new Date((y ?? 1970) + years, (m ?? 1) - 1, d ?? 1));
}

export function daysBetween(fromIso: string, toIso: string): number {
  const utc = (iso: string) => {
    const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
    return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
  };
  const a = utc(fromIso);
  const b = utc(toIso);
  return Math.round((b - a) / 86_400_000);
}

export function relativeDays(days: number): string {
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
}

/** "+919876543210" -> "+91 98765 43210" */
export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return "—";
  const digits = phone.replace(/\D/g, "").slice(-10);
  if (digits.length !== 10) return phone;
  return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
}

export function phoneDigits(phone: string): string {
  return `91${phone.replace(/\D/g, "").slice(-10)}`;
}

export const isValidIndianMobile = (v: string) =>
  /^(?:\+?91|0)?[6-9]\d{9}$/.test(v.replace(/[\s()-]/g, ""));

export function whatsappNumber(customer: { phone: string; whatsapp?: string | undefined }) {
  return customer.whatsapp?.trim() || customer.phone;
}
