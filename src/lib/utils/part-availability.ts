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
 * Search-parts panel borders (client):
 * - Green (bold): stock at the logged-in branch
 * - Purple: other branches have stock, connected branch does not
 * - Yellow: none in stock but incoming / expected
 * - Red + faded: no stock anywhere; reduced details (data may be stale)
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

    const borderClassName =
        tier === "at-connected-branch"
            ? "border-[3px] border-green-600 dark:border-green-400"
            : tier === "other-branches-only"
              ? "border-2 border-violet-600 dark:border-violet-400"
              : tier === "expected"
                ? "border-2 border-yellow-500 dark:border-yellow-400"
                : "border-2 border-red-500 dark:border-red-400";

    const showReducedDetails = tier === "unavailable";

    const panelClassName = showReducedDetails
        ? "opacity-40 saturate-[0.65] contrast-[0.92]"
        : "";

    return {
        tier,
        borderClassName,
        panelClassName,
        showReducedDetails,
        statusTitle,
    };
}