import type { ItemEditFields, ItemEditValue } from "@/lib/interface";
import { parseSoftOneNumber } from "@/lib/utils/number";

export const EDIT_ITEM_CATALOG_PRICE_ROWS = [
    { tier: "01", sale: "PRICEW01", computed: "CCCPRICEW13", suffix: "PRICER01" },
    { tier: "02", sale: "PRICEW02", computed: "CCCPRICEW14", suffix: "PRICER02" },
    { tier: "03", sale: "PRICEW03", computed: "CCCPRICEW15", suffix: "PRICER03" },
    { tier: "04", sale: "PRICEW04", computed: "CCCPRICEW16", suffix: "PRICER04" },
    { tier: "05", sale: "PRICEW05", computed: "CCCPRICEW17", suffix: "PRICER05" },
] as const;

export function isItemSalePriceField(name: string) {
    return EDIT_ITEM_CATALOG_PRICE_ROWS.some(({ sale }) => sale === name);
}

export function isItemComputedPriceField(name: string) {
    return EDIT_ITEM_CATALOG_PRICE_ROWS.some(({ computed }) => computed === name);
}

export function applyItemWholesalePrice(
    fields: ItemEditFields,
    wholesaleValue: string,
    pricesBeforeEdit: ItemEditFields
): ItemEditFields {
    const wholesale = parseSoftOneNumber(wholesaleValue);
    const previousWholesale = parseSoftOneNumber(pricesBeforeEdit.PRICEW);
    const nextFields: ItemEditFields = { ...fields, PRICEW: wholesaleValue };

    for (const { sale, computed } of EDIT_ITEM_CATALOG_PRICE_ROWS) {
        for (const name of [sale, computed]) {
            const previousValue = pricesBeforeEdit[name];
            if (previousValue === undefined) continue;

            const previousPrice = parseSoftOneNumber(previousValue);
            nextFields[name] =
                wholesale !== null && wholesale !== previousWholesale &&
                previousPrice !== null && previousPrice < wholesale
                    ? wholesaleValue
                    : previousValue;
        }
    }

    return nextFields;
}

export const DISABLED_ITEM_FIELDS = new Set([
    "MTRUNIT1",
    "CCCSUFIX",
    "CCCPRICEW13",
    "CCCPRICEW14",
    "CCCPRICEW15",
    "CCCPRICEW16",
    "CCCPRICEW17",
]);

export function toItemEditInputValue(value: ItemEditValue): string {
    return value == null ? "" : String(value);
}

export function getItemBasePriceRatio(
    priceValue: ItemEditValue | undefined,
    costValue: ItemEditValue | undefined
): number | null {
    const price = parseSoftOneNumber(priceValue);
    const cost = parseSoftOneNumber(costValue);

    if (price == null || cost == null || cost === 0) {
        return null;
    }

    const ratio = (price - cost) / cost;
    return Number.isFinite(ratio) ? ratio : null;
}

export function normalizeBool03(value: ItemEditValue): string {
    const raw = String(value ?? "")
        .trim()
        .toUpperCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");

    if (raw === "1" || raw === "TRUE" || raw === "NAI" || raw === "YES") {
        return "1";
    }

    if (raw === "0" || raw === "FALSE" || raw === "OXI" || raw === "NO") {
        return "0";
    }

    return "";
}

export function formatSoftOneDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day} 00:00:00`;
}

export function parseSoftOneDate(value: ItemEditValue): Date | undefined {
    const raw = String(value ?? "").trim();
    if (!raw) {
        return undefined;
    }

    const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) {
        return undefined;
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const parsed = new Date(year, month - 1, day);

    if (
        Number.isNaN(parsed.getTime()) ||
        parsed.getFullYear() !== year ||
        parsed.getMonth() !== month - 1 ||
        parsed.getDate() !== day
    ) {
        return undefined;
    }

    return parsed;
}

const EMPTY_ITEEXTRA_FIELDS: ItemEditFields = {
    VARCHAR01: "",
    VARCHAR02: "",
    VARCHAR03: "",
    BOOL03: "",
    DATE03: "",
};

export function getEmptyItemExtraFields(): ItemEditFields {
    return { ...EMPTY_ITEEXTRA_FIELDS };
}

export function normalizeItemExtra(value: ItemEditFields | undefined): ItemEditFields {
    const next = {
        ...EMPTY_ITEEXTRA_FIELDS,
        ...(value ?? {}),
    };

    return {
        ...next,
        BOOL03: normalizeBool03(next.BOOL03),
        DATE03: (() => {
            const parsed = parseSoftOneDate(next.DATE03);
            return parsed ? formatSoftOneDate(parsed) : "";
        })(),
    };
}
