import type { IBasketItem } from "@/lib/interface";
import { storageKey } from "@/lib/storage-keys";
import { getBasketItemBasePrice } from "@/lib/utils/basket-helpers";

function discountKey(item: IBasketItem) {
    return storageKey(`basket-discount:${item.TRDR}:${item.BASKETID}:${item.MTRL}`);
}

// The ERP stores the final unit price. Keep the original price for display only.
export function saveBasketDiscountDisplay(
    item: IBasketItem,
    originalPrice: number,
    discountedPrice: number
) {
    try {
        const key = discountKey(item);
        if (originalPrice > discountedPrice && discountedPrice > 0) {
            localStorage.setItem(key, JSON.stringify({ originalPrice, discountedPrice }));
        } else {
            localStorage.removeItem(key);
        }
    } catch {
        // Browser storage can be unavailable. The saved basket price still applies.
    }
}

export function getBasketDiscountOriginalPrice(item: IBasketItem): number | undefined {
    try {
        const raw = localStorage.getItem(discountKey(item));
        if (!raw) return;

        const { originalPrice, discountedPrice } = JSON.parse(raw);
        if (typeof originalPrice === "number" && Number.isFinite(originalPrice) &&
            discountedPrice > 0 && originalPrice > discountedPrice &&
            discountedPrice === getBasketItemBasePrice(item)) {
            return originalPrice;
        }
    } catch {
        // Missing or unreadable display metadata leaves the usual price visible.
    }
}
