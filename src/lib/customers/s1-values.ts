/**
 * Helpers for SoftOne SqlData rows: every value arrives as text and a NULL
 * field is missing from the object entirely, so every read has a fallback.
 */

/** Parses an S1 numeric string (dot or comma decimal). Missing/invalid → 0. */
export function toS1Number(value: unknown): number {
    const raw = String(value ?? "").trim().replace(",", ".");
    if (!raw) return 0;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : 0;
}

const amountFormatter = new Intl.NumberFormat("el-GR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

const quantityFormatter = new Intl.NumberFormat("el-GR", {
    maximumFractionDigits: 3,
});

export function formatS1Amount(value: unknown): string {
    return amountFormatter.format(toS1Number(value));
}

/** Amount where zero (or missing) is shown as an empty cell. */
export function formatS1AmountOrBlank(value: unknown): string {
    const parsed = toS1Number(value);
    return parsed === 0 ? "" : amountFormatter.format(parsed);
}

export function formatS1Quantity(value: unknown): string {
    return quantityFormatter.format(toS1Number(value));
}

/** Parses "YYYY-MM-DD HH:mm:ss", "YYYY-MM-DD" or "YYYYMMDD" as a local date. */
export function parseS1Date(value: unknown): Date | null {
    const raw = String(value ?? "").trim();
    const match = raw.match(/^(\d{4})-?(\d{2})-?(\d{2})/);
    if (!match) return null;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return Number.isNaN(date.getTime()) ? null : date;
}

export function formatS1Date(value: unknown): string {
    const parsed = parseS1Date(value);
    return parsed
        ? parsed.toLocaleDateString("el-GR", { day: "2-digit", month: "2-digit", year: "numeric" })
        : String(value ?? "").trim();
}

/** Local date → "YYYY-MM-DD". */
export function toIsoDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

/** "YYYY-MM-DD" → "YYYYMMDD" as SoftOne expects it. */
export function toS1Date(isoDate: string): string {
    return isoDate.replaceAll("-", "");
}
