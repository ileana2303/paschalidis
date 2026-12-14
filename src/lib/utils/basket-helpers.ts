import type { BasketResponse, IBasket, IBasketItem } from "@/lib/interface";
import { formatDateDmyTimeEl, parseDateValue } from "@/lib/utils/date";
import { parseSoftOneNumber } from "@/lib/utils/number";

const SOFTONE_SYSTEM_APPUSER_ID = "00000001-0001-0001-0001-000000000001";

export function formatBasketItemInsDateDmy(item: IBasketItem): string {
    const raw = String(item.INS_DATE ?? item.MAX_INS_DATE ?? "").trim();
    if (!raw) {
        return "—";
    }

    return formatDateDmyTimeEl(raw);
}

export function getBasketItemAddedByUsername(item: IBasketItem): string {
    const username = String(item.APPUSER_ID ?? "").trim();

    if (!username || username === SOFTONE_SYSTEM_APPUSER_ID) {
        return "—";
    }

    return username;
}

export function formatBasketItemAddedMeta(item: IBasketItem): string | null {
    const date = formatBasketItemInsDateDmy(item);
    const username = getBasketItemAddedByUsername(item);

    if (date === "—" && username === "—") {
        return null;
    }

    if (username === "—") {
        return date;
    }

    if (date === "—") {
        return username;
    }

    return `${date} · ${username}`;
}

export function normalizeBasket(data: BasketResponse): IBasket {
    return {
        items: data.rows ?? [],
        totalcount: data.totalcount ?? data.rows?.length ?? 0,
    };
}

export function sortBasketItemsByNewest(items: readonly IBasketItem[] = []): IBasketItem[] {
    return items
        .map((item) => ({
            item,
            timestamp: (parseDateValue(item.INS_DATE) ?? parseDateValue(item.MAX_INS_DATE))?.getTime()
                ?? Number.MIN_SAFE_INTEGER,
        }))
        .sort((a, b) => b.timestamp - a.timestamp)
        .map(({ item }) => item);
}

export function getBasketItemId(item: IBasketItem): string {
    const uid = String(item.BASKETID ?? "").trim();
    if (uid) {
        return uid;
    }

    const fallback = [String(item.MTRL ?? "").trim(), String(item.CODE ?? "").trim()]
        .filter(Boolean)
        .join("-");

    return fallback || "unknown-item";
}

export function getBasketItemCode(item: IBasketItem): string {
    return item.CODE ?? "";
}

export function getBasketItemName(item: IBasketItem): string {
    return item.NAME ?? "";
}

export function getBasketItemQty(item: IBasketItem): number {
    return parseSoftOneNumber(item.QTY) ?? 0;
}

function getFiniteNumber(value: unknown): number | null {
    return parseSoftOneNumber(value);
}

export function getBasketItemBasePrice(item: IBasketItem): number {
    const primary = getFiniteNumber(item.PRICE_ERP);
    if (primary !== null) {
        return primary;
    }

    const secondary = getFiniteNumber(item.BASKET_ERP_PRICE);
    if (secondary !== null) {
        return secondary;
    }

    return 0;
}

export function getBasketItemRequestedPrice(item: IBasketItem): number {
    const primary = getFiniteNumber(item.PRICE_REQ);
    const secondary = getFiniteNumber(item.BASKET_REQ_PRICE);

    if (primary !== null && primary > 0) {
        return primary;
    }

    if (secondary !== null && secondary > 0) {
        return secondary;
    }

    if (primary !== null) {
        return primary;
    }

    if (secondary !== null) {
        return secondary;
    }

    return 0;
}

export function getBasketItemEffectivePrice(item: IBasketItem): number {
    const approvalStatus = getBasketItemApprovalStatus(item);
    const requestedPrice = getBasketItemRequestedPrice(item);

    if (approvalStatus === "approved" && requestedPrice > 0) {
        return requestedPrice;
    }

    return getBasketItemBasePrice(item);
}

export function getBasketItemLineTotal(item: IBasketItem): number {
    return getBasketItemEffectivePrice(item) * getBasketItemQty(item);
}

export function getBasketItemOrderIssue(item: IBasketItem, branch?: string): string | null {
    if (getBasketItemEffectivePrice(item) <= 0) return "Χωρίς τιμή";

    const stock = item.orderStock;
    if (stock?.available == null || (branch != null && stock.branch !== branch)) {
        return "Μη επιβεβαιωμένο απόθεμα";
    }
    const qty = getBasketItemQty(item);
    if (qty <= 0) return "Μη έγκυρη ποσότητα";
    return qty > stock.available ? `Ανεπαρκές απόθεμα (διαθ. ${stock.available})` : null;
}

export function getOrderableBasketItems(items: readonly IBasketItem[], branch?: string) {
    return items.filter((item) => getBasketItemOrderIssue(item, branch) == null);
}

export function getBasketItemApprovalStatus(
    item: IBasketItem
): "approved" | "rejected" | "pending" | null {
    const rawCandidates = [item.IS_APROVED, item.BargainStatus];

    for (const candidate of rawCandidates) {
        const rawStatus = String(candidate ?? "").trim().toLowerCase();

        if (!rawStatus) {
            continue;
        }

        if (
            rawStatus === "0" ||
            rawStatus === "none" ||
            rawStatus === "null" ||
            rawStatus === "undefined" ||
            rawStatus === "-"
        ) {
            continue;
        }

        if (rawStatus === "200" || rawStatus === "approved" || rawStatus === "1" || rawStatus === "true") {
            return "approved";
        }

        if (rawStatus === "500" || rawStatus === "rejected" || rawStatus === "-1" || rawStatus === "false") {
            return "rejected";
        }

        return "pending";
    }

    return null;
}

export function hasBasketItemPriceRequest(item: IBasketItem): boolean {
    const approvalStatus = getBasketItemApprovalStatus(item);
    const requestedPrice = getBasketItemRequestedPrice(item);
    const basePrice = getBasketItemBasePrice(item);

    if (approvalStatus === "approved" || approvalStatus === "rejected" || approvalStatus === "pending") {
        return true;
    }

    if (requestedPrice <= 0) {
        return false;
    }

    return requestedPrice !== basePrice;
}
