export function parseDateValue(value: unknown) {
    if (!value) return null;

    const rawValue = String(value).trim();
    const normalizedValue = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(rawValue)
        ? rawValue.replace(" ", "T")
        : rawValue;
    const parsed = new Date(normalizedValue);

    return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatDateTimeEl(value?: string, includeSeconds = false) {
    if (!value) return "—";

    const parsed = parseDateValue(value);

    if (!parsed) {
        return value;
    }

    return parsed.toLocaleString("el-GR", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: includeSeconds ? "2-digit" : undefined,
    });
}

export function formatDateEl(value: unknown) {
    if (!value) return "—";

    const parsed = parseDateValue(value);

    if (!parsed) {
        return String(value);
    }

    return parsed.toLocaleDateString("el-GR", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    });
}

/** Calendar date as DD-MM-YYYY (dash-separated). */
export function formatDateDmyEl(value: unknown) {
    const parsed = parseDateValue(value);

    if (!parsed) {
        const raw = String(value ?? "").trim();
        return raw || "—";
    }

    const day = String(parsed.getDate()).padStart(2, "0");
    const month = String(parsed.getMonth() + 1).padStart(2, "0");
    const year = parsed.getFullYear();

    return `${day}-${month}-${year}`;
}

/** Date as DD-MM-YYYY; appends HH:mm:ss when the source value includes a time. */
export function formatDateDmyTimeEl(value: unknown) {
    const raw = String(value ?? "").trim();
    const parsed = parseDateValue(value);

    if (!parsed) {
        return raw || "—";
    }

    const day = String(parsed.getDate()).padStart(2, "0");
    const month = String(parsed.getMonth() + 1).padStart(2, "0");
    const year = parsed.getFullYear();
    const datePart = `${day}-${month}-${year}`;

    if (!/\d{1,2}:\d{2}/.test(raw)) {
        return datePart;
    }

    const hours = String(parsed.getHours()).padStart(2, "0");
    const minutes = String(parsed.getMinutes()).padStart(2, "0");
    const seconds = String(parsed.getSeconds()).padStart(2, "0");

    if (/:\d{2}:\d{2}/.test(raw)) {
        return `${datePart} ${hours}:${minutes}:${seconds}`;
    }

    return `${datePart} ${hours}:${minutes}`;
}

export function formatMinutesAgoEl(value: unknown, nowMs: number) {
    const parsed = parseDateValue(value);
    if (!parsed) return null;

    const elapsedMinutes = Math.max(
        0,
        Math.floor((nowMs - parsed.getTime()) / 60_000)
    );

    if (elapsedMinutes > 72 * 60) {
        const elapsedDays = Math.floor(elapsedMinutes / (24 * 60));

        return elapsedDays === 1
            ? "1 ημέρα πριν"
            : `${elapsedDays} ημέρες πριν`;
    }

    if (elapsedMinutes >= 60) {
        const elapsedHours = Math.floor(elapsedMinutes / 60);
        const remainingMinutes = elapsedMinutes % 60;

        return remainingMinutes === 0
            ? `${elapsedHours}ω`
            : `${elapsedHours}ω και ${remainingMinutes}λ πριν`;
    }

    return elapsedMinutes === 1
        ? "1 λεπτό πριν"
        : `${elapsedMinutes} λ πριν`;
}

const athensDayKeyFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Athens",
});

/** Calendar-day difference (Europe/Athens) from `from` through `to` (default now). */
export function getAthensCalendarDayDifference(
    from: Date,
    to: Date = new Date()
) {
    const fromKey = athensDayKeyFormatter.format(from);
    const toKey = athensDayKeyFormatter.format(to);
    const fromMs = new Date(`${fromKey}T12:00:00`).getTime();
    const toMs = new Date(`${toKey}T12:00:00`).getTime();

    return Math.max(0, Math.round((toMs - fromMs) / 86_400_000));
}

/** Sales window length (1–31 days) for a selected Athens calendar start date. */
export function salesPeriodDaysFromAthensDate(selected: Date) {
    const diff = getAthensCalendarDayDifference(selected);
    return Math.max(1, Math.min(31, diff || 1));
}

/** Athens calendar date that is `daysAgo` full days before today (for pickers). */
export function getAthensDateDaysAgo(daysAgo: number, from: Date = new Date()) {
    const todayKey = athensDayKeyFormatter.format(from);
    const anchor = new Date(`${todayKey}T12:00:00`);
    anchor.setDate(anchor.getDate() - daysAgo);
    return anchor;
}
