import type { IItem } from "@/lib/interface";
import ItemMarkupBadge from "@/components/ui/item-markup-badge";
import { Check, Mail, Shield } from "@/lib/icons/lucide";
import { parseSoftOneNumber } from "@/lib/utils/number";
import { useId } from "react";

interface PartCardPriceOverviewProps {
    item: IItem;
    formatPrice: (price: number | string | null | undefined) => string;
    activeLabel?: string | null;
}

type PriceRow = {
    label: string;
    raw: string | number | null | undefined;
    kind?: "threshold" | "cost";
};

export default function PartCardPriceOverview({
    item,
    formatPrice,
    activeLabel = null,
}: PartCardPriceOverviewProps) {
    const titleId = useId();
    const rows: PriceRow[] = [
        { label: "Χονδρική", raw: item.PRICE_WHOLE },
        { label: "Τιμοκ. 01", raw: item.PRICEW01 },
        { label: "Τιμοκ. 02", raw: item.PRICEW02 },
        { label: "Τιμοκ. 03", raw: item.PRICEW03, kind: "threshold" },
        { label: "Τιμοκ. 04", raw: item.PRICEW04 },
        { label: "Τιμοκ. 05", raw: item.PRICEW05 },
        { label: "Λιανική", raw: item.PRICE_RETAIL },
        { label: "Κόστος", raw: item.STANDCOST, kind: "cost" },
    ];
    const approvalThreshold = parseSoftOneNumber(item.PRICEW03);

    return (
        <section
            aria-labelledby={titleId}
            className="@container overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700"
        >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 bg-gray-50/80 px-3 py-2 dark:border-gray-700 dark:bg-gray-800/35">
                <h4
                    id={titleId}
                    className="text-sm font-bold text-gray-900 dark:text-gray-100"
                >
                    Τιμές είδους
                </h4>
                {activeLabel && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                        <Check aria-hidden="true" className="h-3 w-3" />
                        Ενεργή: {activeLabel}
                    </span>
                )}
            </div>

            {item.PRICE_MESSAGE && item.PRICE_MESSAGE !== "0" && (
                <div className="m-2.5 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300">
                    <Mail aria-hidden="true" className="h-4 w-4 shrink-0" />
                    {item.PRICE_MESSAGE}
                </div>
            )}

            {approvalThreshold != null && approvalThreshold > 0 && (
                <div className="m-2.5 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-200">
                    <Shield aria-hidden="true" className="h-4 w-4 shrink-0" />
                    <div className="min-w-0 text-[11px] leading-4">
                        <p>
                            <strong className="font-bold">Χωρίς αίτημα έγκρισης</strong> από {formatPrice(item.PRICEW03)} και πάνω (όριο Τιμοκ. 03) αυτόματη έγκριση.
                        </p>
                    </div>
                </div>
            )}

            <dl className="grid border-t border-gray-200 text-xs dark:border-gray-700 @min-[26rem]:grid-cols-2">
                {rows.map((row, index) => {
                    const isActive = activeLabel === row.label;
                    const isRightColumn = index % 2 === 1;

                    return (
                        <div
                            key={row.label}
                            className={`grid min-w-0 grid-cols-[minmax(0,1.55fr)_minmax(0,0.85fr)_minmax(0,1fr)] items-center gap-x-2 border-b border-gray-100 px-3 py-2 last:border-b-0 dark:border-gray-800 @min-[26rem]:last:border-b @min-[26rem]:[&:nth-last-child(-n+2)]:border-b-0 ${isRightColumn ? "@min-[26rem]:border-l @min-[26rem]:border-gray-200 @min-[26rem]:dark:border-gray-700" : ""
                                } ${isActive
                                    ? "bg-brand-50/80 text-brand-800 dark:bg-brand-500/10 dark:text-brand-200"
                                    : row.kind === "threshold"
                                        ? "bg-emerald-50/50 dark:bg-emerald-500/5"
                                        : row.kind === "cost"
                                            ? "bg-amber-50/50 dark:bg-amber-500/5"
                                            : "even:bg-gray-50/60 dark:even:bg-white/[0.02]"
                                }`}
                        >
                            <dt className="flex flex-wrap items-center justify-start gap-x-1.5">
                                {isActive && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />}
                                <span className={isActive ? "font-bold" : "font-medium text-gray-500 dark:text-gray-400"}>
                                    {row.label}
                                </span>
                                {row.kind === "threshold" && (
                                    <span className="rounded bg-emerald-100 px-1 py-0.5 text-[9px] font-bold uppercase text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                                        όριο
                                    </span>
                                )}
                            </dt>
                            <dd className="flex items-center justify-start">
                                <ItemMarkupBadge price={row.raw} cost={item.STANDCOST} compact />
                            </dd>
                            <dd className={`flex items-center justify-end whitespace-nowrap text-right font-semibold tabular-nums ${isActive ? "text-brand-800 dark:text-brand-200" : "text-gray-900 dark:text-gray-100"
                                }`}>
                                {formatPrice(row.raw)}
                            </dd>
                        </div>
                    );
                })}
            </dl>
        </section>
    );
}
