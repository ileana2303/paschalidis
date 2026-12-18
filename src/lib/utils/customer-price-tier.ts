import type { ICustomerInfo, IItem } from "@/lib/interface";
import { EDIT_ITEM_CATALOG_PRICE_ROWS } from "@/lib/utils/edit-items";
import { parseSoftOneNumber } from "@/lib/utils/number";

const CATALOG_PRICE_KEYS = [
    "PRICEW01",
    "PRICEW02",
    "PRICEW03",
    "PRICEW04",
    "PRICEW05",
] as const;

export type CatalogPriceKey = (typeof CATALOG_PRICE_KEYS)[number];

const UNIVERSAL_CUSTOMER_GROUP_CODES = new Set(
    ["UNIVERSAL", "ΚΟΙΝΗ", "ΚΟΙΝΟΣ", "GENERAL"].map((code) => code.toUpperCase())
);

function normalizeCustomerGroupId(value: unknown): string {
    const id = String(value ?? "").trim();

    return id && id !== "0" ? id : "";
}

export function hasAssignedCustomerGroup(
    customer: Pick<ICustomerInfo, "TRDPGROUP"> | null | undefined
): boolean {
    return normalizeCustomerGroupId(customer?.TRDPGROUP) !== "";
}

export function isUniversalCustomerGroup(
    customer: Pick<ICustomerInfo, "GROUP_CODE" | "GROUP_NAME"> | null | undefined
): boolean {
    if (!customer) {
        return false;
    }

    const code = String(customer.GROUP_CODE ?? "").trim().toUpperCase();
    if (code && UNIVERSAL_CUSTOMER_GROUP_CODES.has(code)) {
        return true;
    }

    const name = String(customer.GROUP_NAME ?? "").trim().toUpperCase();
    return name.includes("UNIVERSAL") || name.includes("ΚΟΙΝ");
}

export function usesRetailOnlyPriceDisplay(
    customer: ICustomerInfo | null | undefined
): boolean {
    if (!customer) {
        return true;
    }

    if (isRetailCustomer(customer)) {
        return true;
    }

    if (!hasAssignedCustomerGroup(customer)) {
        return true;
    }

    return isUniversalCustomerGroup(customer);
}

export function isRetailCustomer(
    customer: ICustomerInfo | null | undefined
): boolean {
    if (!customer) return false;

    const afm = String(customer.AFM ?? "").trim();
    return (
        afm === "" ||
        afm === "000000000" ||
        customer.IS_RETAIL_CUSTOMER === true ||
        String(customer.PRICE_TIER ?? "").trim().toUpperCase() === "RETAIL"
    );
}

export function getCustomerPriceTier(
    customer: ICustomerInfo | null | undefined
): string | null {
    const tier = String(customer?.PRICE_TIER ?? "").trim();

    return tier.length > 0 ? tier : null;
}

export function isNamedPriceTier(tier: string | null): tier is "1" | "2" | "3" | "4" | "5" {
    return tier === "1" || tier === "2" || tier === "3" || tier === "4" || tier === "5";
}

export function getCatalogPriceKeyForTier(
    tier: string | null
): CatalogPriceKey | null {
    if (!isNamedPriceTier(tier)) {
        return null;
    }

    const index = Number(tier) - 1;

    return CATALOG_PRICE_KEYS[index] ?? null;
}

export function getItemCatalogPrice(
    item: Pick<IItem, CatalogPriceKey>,
    priceKey: CatalogPriceKey
): number | null {
    return parseSoftOneNumber(item[priceKey]);
}

const COMPUTED_CATALOG_PRICE_BY_KEY = Object.fromEntries(
    EDIT_ITEM_CATALOG_PRICE_ROWS.map(({ sale, computed }) => [sale, computed])
) as Record<CatalogPriceKey, keyof Pick<IItem, "CCCPRICEW13" | "CCCPRICEW14" | "CCCPRICEW15" | "CCCPRICEW16" | "CCCPRICEW17">>;

export type CustomerBasketPriceSource =
    | "retail"
    | "final_customer"
    | "located_tier"
    | "located_computed"
    | "customer_tier"
    | "customer_computed"
    | "wholesale"
    | null;

export type ResolvedCustomerBasketPrice = {
    price: number | null;
    source: CustomerBasketPriceSource;
};

function positiveUnitPrice(value: unknown): number | null {
    const parsed = parseSoftOneNumber(value);

    return parsed != null && parsed > 0 ? parsed : null;
}

type LocatedTierPriceTarget =
    | { kind: "catalog"; key: CatalogPriceKey }
    | { kind: "wholesale" }
    | { kind: "retail" };

function parseLocatedTierPriceTarget(locatedTier: string): LocatedTierPriceTarget | null {
    const raw = String(locatedTier ?? "").trim();

    if (!raw || raw === "0") {
        return null;
    }

    const upper = raw.toUpperCase();

    if (upper === "WHOLE" || upper === "W" || upper === "ΧΟΝΔΡΙΚΗ") {
        return { kind: "wholesale" };
    }

    if (upper === "RETAIL" || upper === "R" || upper === "ΛΙΑΝΙΚΗ") {
        return { kind: "retail" };
    }

    const digitsOnly = raw.replace(/^0+/, "");
    const tierDigits = isNamedPriceTier(digitsOnly)
        ? digitsOnly
        : /^0?[1-5]$/.test(raw)
          ? String(Number(raw))
          : null;

    if (!tierDigits) {
        return null;
    }

    const catalogKey = getCatalogPriceKeyForTier(tierDigits);

    return catalogKey ? { kind: "catalog", key: catalogKey } : null;
}

function readCatalogUnitPrice(
    item: IItem,
    priceKey: CatalogPriceKey
): { price: number; fromComputed: boolean } | null {
    const salePrice = positiveUnitPrice(item[priceKey]);

    if (salePrice != null) {
        return { price: salePrice, fromComputed: false };
    }

    const computedKey = COMPUTED_CATALOG_PRICE_BY_KEY[priceKey];
    const computedPrice = positiveUnitPrice(item[computedKey]);

    if (computedPrice != null) {
        return { price: computedPrice, fromComputed: true };
    }

    return null;
}

function readCustomerTierUnitPrice(
    item: IItem,
    customer: ICustomerInfo
): { price: number; source: "customer_tier" | "customer_computed" } | null {
    const tier = getCustomerPriceTier(customer);
    const catalogKey =
        tier === "-100"
            ? ("PRICEW04" as const)
            : getCatalogPriceKeyForTier(tier);

    if (!catalogKey) {
        return null;
    }

    const tierPrice = readCatalogUnitPrice(item, catalogKey);

    if (!tierPrice) {
        return null;
    }

    return {
        price: tierPrice.price,
        source: tierPrice.fromComputed ? "customer_computed" : "customer_tier",
    };
}

/**
 * Resolves the unit price used for basket add / display for a B2B customer.
 * Wholesale is only used when it is the active price source — not when tier/cutter/computed prices apply.
 */
export function resolveCustomerBasketUnitPrice(
    item: IItem,
    customer: ICustomerInfo | null | undefined
): ResolvedCustomerBasketPrice {
    if (!customer || usesRetailOnlyPriceDisplay(customer)) {
        const retail = positiveUnitPrice(item.PRICE_RETAIL);

        return { price: retail, source: retail != null ? "retail" : null };
    }

    const finalCustomer = positiveUnitPrice(item.FINAL_CUSTOMER_PRICE_BASED_ON_TIER);

    if (finalCustomer != null) {
        return { price: finalCustomer, source: "final_customer" };
    }

    const locatedTarget = parseLocatedTierPriceTarget(String(item.LOCATED_TIER ?? ""));

    if (locatedTarget?.kind === "retail") {
        const retail = positiveUnitPrice(item.PRICE_RETAIL);

        return { price: retail, source: retail != null ? "retail" : null };
    }

    if (locatedTarget?.kind === "catalog") {
        const locatedTierPrice = readCatalogUnitPrice(item, locatedTarget.key);

        if (locatedTierPrice) {
            return {
                price: locatedTierPrice.price,
                source: locatedTierPrice.fromComputed ? "located_computed" : "located_tier",
            };
        }
    }

    if (locatedTarget?.kind === "wholesale") {
        const wholesale = positiveUnitPrice(item.PRICE_WHOLE);

        return { price: wholesale, source: wholesale != null ? "wholesale" : null };
    }

    const customerTierPrice = readCustomerTierUnitPrice(item, customer);

    if (customerTierPrice) {
        return {
            price: customerTierPrice.price,
            source: customerTierPrice.source,
        };
    }

    const tier = getCustomerPriceTier(customer);
    const wholesaleIsDefaultSource =
        tier == null || tier === "0" || tier === "" || tier === "WHOLE" || tier === "W";

    if (wholesaleIsDefaultSource) {
        const wholesale = positiveUnitPrice(item.PRICE_WHOLE);

        return { price: wholesale, source: wholesale != null ? "wholesale" : null };
    }

    return { price: null, source: null };
}

export function getCustomerBasketAddPriceError(
    item: IItem,
    customer: ICustomerInfo | null | undefined
): string | null {
    const resolved = resolveCustomerBasketUnitPrice(item, customer);

    if (resolved.price != null) {
        return null;
    }

    const priceMessage = String(item.PRICE_MESSAGE ?? "").trim();

    if (priceMessage && priceMessage !== "0") {
        return priceMessage;
    }

    const locatedTarget = parseLocatedTierPriceTarget(String(item.LOCATED_TIER ?? ""));

    if (locatedTarget?.kind === "wholesale") {
        return "Δεν υπάρχει έγκυρη τιμή χονδρικής για αυτό το είδος.";
    }

    return "Δεν υπάρχει έγκυρη τιμή πελάτη για αυτό το είδος.";
}

export function getCustomerUnitListPrice(
    item: IItem,
    customer: ICustomerInfo | null | undefined
): string | number | null | undefined {
    const resolved = resolveCustomerBasketUnitPrice(item, customer);

    if (resolved.price != null) {
        return resolved.price;
    }

    if (!customer || usesRetailOnlyPriceDisplay(customer)) {
        return item.PRICE_RETAIL;
    }

    return item.FINAL_CUSTOMER_PRICE_BASED_ON_TIER;
}

export function getCustomerBasketUnitPrice(
    item: IItem,
    customer: ICustomerInfo | null | undefined
): number {
    return resolveCustomerBasketUnitPrice(item, customer).price ?? 0;
}

export function parseCustomerDiscountPercentage(value: unknown): number | null {
    const percentage = parseSoftOneNumber(value);

    if (percentage == null || percentage < 0 || percentage > 100) {
        return null;
    }

    return percentage;
}

export function applyCustomerDiscount(
    unitPrice: number,
    percentage: number
): number {
    const discountedPrice = unitPrice * (1 - percentage / 100);

    return Math.max(0, Math.round((discountedPrice + Number.EPSILON) * 100) / 100);
}

export function getCustomerUnitPriceLabel(
    customer: ICustomerInfo | null | undefined
): string {
    if (!customer || usesRetailOnlyPriceDisplay(customer)) {
        return "Λιανική";
    }

    return "Τιμή πελάτη";
}

export function formatCustomerSearchPrice(
    value: string | number | null | undefined
): string {
    const raw = String(value ?? "").trim();
    const numericValue = parseSoftOneNumber(raw);

    if (!raw || numericValue == null || numericValue === 0) {
        return "—";
    }

    return `${raw} €`;
}

const ITEM_LADDER_PRICE_ROWS: ReadonlyArray<{
    label: string;
    read: (item: IItem) => string | number | null | undefined;
}> = [
    { label: "Χονδρική", read: (item) => item.PRICE_WHOLE },
    { label: "Τιμοκ. 01", read: (item) => item.PRICEW01 },
    { label: "Τιμοκ. 02", read: (item) => item.PRICEW02 },
    { label: "Τιμοκ. 03", read: (item) => item.PRICEW03 },
    { label: "Τιμοκ. 04", read: (item) => item.PRICEW04 },
    { label: "Τιμοκ. 05", read: (item) => item.PRICEW05 },
    { label: "Λιανική", read: (item) => item.PRICE_RETAIL },
];

function unitPricesMatch(left: number, right: number): boolean {
    return Math.abs(left - right) < 0.011;
}

function ladderLabelFromLocatedTier(locatedTier: string): string | null {
    const raw = String(locatedTier ?? "").trim();

    if (!raw || raw === "0") {
        return null;
    }

    const upper = raw.toUpperCase();

    if (upper === "WHOLE" || upper === "W" || upper === "ΧΟΝΔΡΙΚΗ") {
        return "Χονδρική";
    }

    if (upper === "RETAIL" || upper === "R" || upper === "ΛΙΑΝΙΚΗ") {
        return "Λιανική";
    }

    const digitsOnly = raw.replace(/^0+/, "");

    if (isNamedPriceTier(digitsOnly)) {
        return `Τιμοκ. ${digitsOnly.padStart(2, "0")}`;
    }

    if (/^0?[1-5]$/.test(raw)) {
        const tier = String(Number(raw));

        return `Τιμοκ. ${tier.padStart(2, "0")}`;
    }

    return null;
}

function matchLadderLabelToUnitPrice(
    item: IItem,
    unitPrice: number
): string | null {
    for (const row of ITEM_LADDER_PRICE_ROWS) {
        const rowPrice = parseSoftOneNumber(row.read(item));

        if (rowPrice != null && rowPrice > 0 && unitPricesMatch(rowPrice, unitPrice)) {
            return row.label;
        }
    }

    return null;
}

export function getCustomerActivePriceLadderLabel(
    customer: ICustomerInfo | null | undefined
): string | null {
    if (!customer || usesRetailOnlyPriceDisplay(customer)) {
        return "Λιανική";
    }

    const tier = getCustomerPriceTier(customer);

    if (tier === "-100") {
        return "Τιμοκ. 04";
    }

    if (isNamedPriceTier(tier)) {
        return `Τιμοκ. ${tier.padStart(2, "0")}`;
    }

    return "Χονδρική";
}

/** Ladder highlight for expanded Τιμές — follows the price shown for this item, not PRICEW03. */
export function getItemActivePriceLadderLabel(
    item: IItem,
    customer: ICustomerInfo | null | undefined
): string | null {
    if (!customer || usesRetailOnlyPriceDisplay(customer)) {
        return "Λιανική";
    }

    const customerUnitPrice = getCustomerBasketUnitPrice(item, customer);

    if (customerUnitPrice > 0) {
        const matchedLabel = matchLadderLabelToUnitPrice(item, customerUnitPrice);

        if (matchedLabel) {
            return matchedLabel;
        }
    }

    const locatedLabel = ladderLabelFromLocatedTier(String(item.LOCATED_TIER ?? ""));

    if (locatedLabel) {
        return locatedLabel;
    }

    return getCustomerActivePriceLadderLabel(customer);
}

export function getPriceRequestAutoApproveThreshold(
    item: Pick<IItem, "PRICEW03">
): number | null {
    return parseSoftOneNumber(item.PRICEW03);
}

export function shouldAutoApprovePriceRequest(
    item: Pick<IItem, "PRICEW03">,
    _customer: ICustomerInfo | null | undefined,
    requestedPrice: number
): boolean {
    const threshold = getPriceRequestAutoApproveThreshold(item);

    if (threshold == null || requestedPrice <= 0) {
        return false;
    }

    return requestedPrice >= threshold;
}