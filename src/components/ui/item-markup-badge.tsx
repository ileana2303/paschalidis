import type { ItemEditValue } from "@/lib/interface";
import { AlertCircle } from "@/lib/icons/lucide";
import { getItemBasePriceRatio } from "@/lib/utils/edit-items";

export const itemPriceRatioFormatter = new Intl.NumberFormat("el-GR", {
    style: "percent",
    maximumFractionDigits: 2,
    signDisplay: "negative",
});

export default function ItemMarkupBadge({
    price,
    cost,
    compact = false,
    warnBelowFivePercent = false,
}: {
    price?: ItemEditValue;
    cost?: ItemEditValue;
    compact?: boolean;
    warnBelowFivePercent?: boolean;
}) {
    const ratio = getItemBasePriceRatio(price, cost);
    const value = ratio === null ? "—" : itemPriceRatioFormatter.format(ratio);
    const isTooLow = warnBelowFivePercent && ratio !== null && 0.05 - ratio > Number.EPSILON;
    const warning = "Πολύ χαμηλή Μ.Κ (%) (κάτω από 5%)";
    const size = compact ? "px-1.5 text-[10px] leading-4" : "px-2 py-0.5 text-xs";

    return (
        <span
            title={isTooLow ? warning : "Μ.Κ (%)"}
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md font-semibold tabular-nums ${size} ${isTooLow
                ? "bg-red-700/90 text-white dark:bg-red-500/45 dark:text-red-50"
                : "bg-violet-700/90 text-white dark:bg-violet-500/45 dark:text-violet-50"
                }`}
        >
            {isTooLow && <AlertCircle aria-hidden="true" className="h-3 w-3 shrink-0" />}
            <span className="sr-only">Μ.Κ (%): </span>{value}
            {isTooLow && <span className="sr-only">. {warning}</span>}
        </span>
    );
}
