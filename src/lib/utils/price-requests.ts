import { formatEuro, parsePositiveNumber } from "@/lib/utils/number";

export function parsePositivePrice(value: unknown): number | null {
    return parsePositiveNumber(value);
}

export function formatPrice(value: unknown) {
    const parsed = parsePositivePrice(value);

    if (parsed == null) {
        const fallback = String(value ?? "").trim();

        return fallback || "—";
    }

    return formatEuro(parsed);
}

export function calculateBasePriceDifference(
    price: unknown,
    basePrice: unknown
): number | null {
    if (
        price == null ||
        basePrice == null ||
        String(price).trim() === "" ||
        String(basePrice).trim() === ""
    ) {
        return null;
    }

    const parsedPrice = Number(price);
    const parsedBasePrice = Number(basePrice);

    if (
        !Number.isFinite(parsedPrice) ||
        !Number.isFinite(parsedBasePrice) ||
        parsedBasePrice === 0
    ) {
        return null;
    }

    return (parsedPrice - parsedBasePrice) / parsedBasePrice;
}

const basePriceDifferenceFormatter = new Intl.NumberFormat("el-GR", {
    style: "percent",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    signDisplay: "exceptZero",
});

export function formatBasePriceDifference(difference: number | null): string {
    if (difference == null) {
        return "—";
    }

    return basePriceDifferenceFormatter.format(difference);
}

export function normalizeBasketId(value: unknown) {
    const parsed = Number(value);

    if (!Number.isInteger(parsed) || parsed <= 0) {
        return null;
    }

    return parsed;
}
