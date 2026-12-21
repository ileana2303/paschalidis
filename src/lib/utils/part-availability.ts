import type { IItem } from "@/lib/interface";
import { parseStockValue } from "@/hooks/search-parts/search-parts-stock-utils";

const STOCK_BRANCH_CODES = ["1000", "1006", "1007"] as const;

const BRANCH_STOCK_KEY: Record<(typeof STOCK_BRANCH_CODES)[number], keyof IItem> = {
    "1000": "YP1000",
    "1006": "YP1006",
    "1007": "YP1007",
};

export type PartAvailabilityTier =
    | "at-connected-branch"
    | "other-branches-only"
    | "expected"
    | "unavailable";

export type PartAvailabilityPresentation = {
    tier: PartAvailabilityTier;
    borderClassName: string;
    panelClassName: string;
    showReducedDetails: boolean;
    statusTitle: string;
};

function normalizeAvailabilityText(value: string): string {
    return value.trim().toLocaleLowerCase("el");
}

function getBranchStock(item: IItem, branchCode: string): number {
    const code = branchCode.trim() as (typeof STOCK_BRANCH_CODES)[number];
    const key = BRANCH_STOCK_KEY[code];

    if (!key) {
        return 0;
    }

    return parseStockValue(item[key]);
}

function isExpectedStatus(statusLabel: string): boolean {
    const label = normalizeAvailabilityText(statusLabel);

    return (
        label.includes("αναμεν") ||
        label.includes("σε εξέλιξη") ||
        label.includes("επερχόμ")
    );
}

function isUnavailableStatus(statusLabel: string): boolean {
    const label = normalizeAvailabilityText(statusLabel);

    return (
        label.includes("δεν έχω") ||
        label.includes("μη διαθέσιμ") ||
        label.includes("δεν υπάρχ")
    );
}

/**
 * Search-parts availability accents (client):
 * - Green: stock at the logged-in branch
 * - Purple: other branches have stock, connected branch does not
 * - Amber: none in stock but incoming / expected
 * - Rose: no stock anywhere; reduced details (data may be stale)
 */
export function resolvePartAvailabilityPresentation(
    item: IItem,
    connectedBranchCode: string
): PartAvailabilityPresentation {
    const statusTitle = String(item.STATUS_LABEL ?? "").trim();
    const connected = connectedBranchCode.trim();
    const connectedStock = connected ? getBranchStock(item, connected) : 0;
    const otherBranchHasStock = STOCK_BRANCH_CODES.some(
        (code) => code !== connected && getBranchStock(item, code) > 0
    );
    const ongoingQty = parseStockValue(item.ONGOING);
    const expectedByData = ongoingQty > 0 || isExpectedStatus(statusTitle);

    let tier: PartAvailabilityTier;

    if (connectedStock > 0) {
        tier = "at-connected-branch";
    } else if (otherBranchHasStock) {
        tier = "other-branches-only";
    } else if (expectedByData) {
        tier = "expected";
    } else if (isUnavailableStatus(statusTitle)) {
        tier = "unavailable";
    } else {
        const anyStock = STOCK_BRANCH_CODES.some(
            (code) => getBranchStock(item, code) > 0
        );

        tier = anyStock ? "other-branches-only" : "unavailable";
    }

    const accentBaseClassName =
        "relative border border-gray-200 before:pointer-events-none before:absolute before:inset-y-2 before:left-0 before:z-10 before:w-1 before:rounded-r-full before:content-[''] dark:border-gray-800";
    const accentColorClassName =
        tier === "at-connected-branch"
            ? "before:bg-emerald-500 dark:before:bg-emerald-400"
            : tier === "other-branches-only"
              ? "before:bg-violet-500 dark:before:bg-violet-400"
              : tier === "expected"
                ? "before:bg-amber-400 dark:before:bg-amber-300"
                : "before:bg-rose-400 dark:before:bg-rose-400";
    const borderClassName = `${accentBaseClassName} ${accentColorClassName}`;

    const showReducedDetails = tier === "unavailable";
 const panelClassName = showReducedDetails
        ? "opacity-60 saturate-[0.65] "
        : "";

    return {
        tier,
        borderClassName,
        panelClassName,
        showReducedDetails,
        statusTitle,
    };
}