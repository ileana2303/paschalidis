import type { IItem } from "@/lib/interface";

function readRowField(
    row: Record<string, unknown>,
    key: string
): string {
    const exact = row[key];
    if (exact != null && String(exact).trim() !== "") {
        return String(exact).trim();
    }

    const match = Object.keys(row).find(
        (candidate) =>
            candidate !== key &&
            candidate.toUpperCase() === key.toUpperCase() &&
            row[candidate] != null &&
            String(row[candidate]).trim() !== ""
    );
    if (match) {
        const value = row[match];
        if (value != null && String(value).trim() !== "") {
            return String(value).trim();
        }
    }

    return "";
}

const ITEM_PRICE_FIELDS = [
    "PRICE_WHOLE",
    "PRICE_RETAIL",
    "PRICEW01",
    "PRICEW02",
    "PRICEW03",
    "PRICEW04",
    "PRICEW05",
    "CCCPRICEW13",
    "CCCPRICEW14",
    "CCCPRICEW15",
    "CCCPRICEW16",
    "CCCPRICEW17",
    "STANDCOST",
    "FINAL_CUSTOMER_PRICE_BASED_ON_TIER",
    "BASKET_REQ_PRICE",
    "BASKET_ERP_PRICE",
] as const;

export function normalizeSearchItem(row: IItem | Record<string, unknown>): IItem {
    const source = row as Record<string, unknown>;
    const normalized = { ...source } as unknown as IItem;

    const secondaryCode = readRowField(source, "ITEM_CODE2") || readRowField(source, "CODE2");
    if (secondaryCode) {
        normalized.ITEM_CODE2 = secondaryCode;
    }

    for (const key of ITEM_PRICE_FIELDS) {
        const value = readRowField(source, key);
        if (value) {
            normalized[key] = value;
        }
    }

    const priceMessage = readRowField(source, "PRICE_MESSAGE");
    if (priceMessage) {
        normalized.PRICE_MESSAGE = priceMessage;
    }

    const locatedTier = readRowField(source, "LOCATED_TIER");
    if (locatedTier) {
        normalized.LOCATED_TIER = locatedTier;
    }

    return normalized;
}

export function normalizeSearchItems(
    rows: Array<IItem | Record<string, unknown>>
): IItem[] {
    return rows.map((row) => normalizeSearchItem(row));
}
