import type { ReactNode } from "react";

export function CrossedOutUnitPrice({ children }: { children: ReactNode }) {
    return (
        <span className="text-sm font-medium tabular-nums text-gray-400 line-through decoration-red-400 dark:text-gray-500">
            {children}
        </span>
    );
}

export default function DiscountedUnitPrice({
    originalPrice,
    discountedPrice,
}: {
    originalPrice: ReactNode;
    discountedPrice: ReactNode;
}) {
    return (
        <span className="flex flex-wrap items-baseline gap-x-1.5 whitespace-nowrap">
            <CrossedOutUnitPrice>{originalPrice}</CrossedOutUnitPrice>
            <span className="text-base font-bold tabular-nums text-green-700 dark:text-green-400">
                {discountedPrice}
            </span>
        </span>
    );
}
