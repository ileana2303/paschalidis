import { useId, useMemo, type ReactNode } from "react";
import type { ICustomerInfo, IItem } from "@/lib/interface";
import PartCardPriceOverview from "@/components/parts/part-card-price-overview";
import CopyCodeButton from "@/components/ui/copy-code-button";
import { getItemActivePriceLadderLabel } from "@/lib/utils/customer-price-tier";
import { normalizeSearchItem } from "@/lib/utils/normalize-search-item";

interface PartCardDetailsProps {
    item: IItem;
    isExpanded: boolean;
    formatPrice: (price: number | string | null | undefined) => string;
    customer?: ICustomerInfo | null;
    showPrices?: boolean;
    /** Hide stock / availability figures that may be stale (unavailable tier). */
    omitUnreliableStock?: boolean;
}

interface DetailValueProps {
    label: string;
    children: ReactNode;
    accent?: "green" | "amber";
    wrap?: boolean;
}

function DetailValue({ label, children, accent, wrap = false }: DetailValueProps) {
    const valueColor = accent === "green"
        ? "text-emerald-700 dark:text-emerald-300"
        : accent === "amber"
          ? "text-amber-700 dark:text-amber-300"
          : "text-gray-900 dark:text-gray-100";

    return (
        <div className="flex min-w-0 items-baseline justify-between gap-2 py-0.5">
            <dt className="shrink-0 text-[11px] text-gray-500 dark:text-gray-400">{label}</dt>
            <dd className={`min-w-0 text-right text-xs font-semibold tabular-nums ${valueColor} ${wrap ? "whitespace-normal [overflow-wrap:anywhere]" : "truncate"}`}>
                {children}
            </dd>
        </div>
    );
}

function DetailCode({ label, code }: { label: string; code: string | null | undefined }) {
    return (
        <div className="flex min-w-0 items-center justify-between gap-2 py-0.5">
            <dt className="shrink-0 text-[11px] text-gray-500 dark:text-gray-400">{label}</dt>
            <dd className="min-w-0 text-right">
                <CopyCodeButton code={code} variant="text" showConfirmation wrap className="text-right! text-xs! tabular-nums" />
            </dd>
        </div>
    );
}

function DetailGroup({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="min-w-0 px-3 py-2.5">
            <h5 className="mb-1 border-b border-gray-100 pb-1 text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:border-gray-800 dark:text-gray-400">
                {title}
            </h5>
            <dl>{children}</dl>
        </section>
    );
}

export default function PartCardDetails({
    item,
    isExpanded,
    formatPrice,
    customer = null,
    showPrices = true,
    omitUnreliableStock = false,
}: PartCardDetailsProps) {
    const detailsTitleId = useId();
    const pricingItem = useMemo(() => normalizeSearchItem(item), [item]);
    const activePriceLabel = useMemo(
        () => getItemActivePriceLadderLabel(pricingItem, customer),
        [pricingItem, customer]
    );

    if (!isExpanded) {
        return null;
    }

    const hasBasketDate = item.BASKET_DATE !== "1900-01-01 00:00:00";

    return (
        <div className="px-3 pb-3 text-sm sm:px-4 sm:pb-4">
            <div className="@container space-y-3 rounded-xl border border-gray-200 bg-white p-3 dark:border-gray-800 dark:bg-gray-900">
                {!omitUnreliableStock && (
                    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-gray-200 bg-gray-200 dark:border-gray-700 dark:bg-gray-700 sm:grid-cols-4">
                        {([
                            ["Σύνολο", item.TOTAL_AVAIL, ""],
                            ["Καθαρή διαθ.", item.NET_QTY_AVAILABLE, "text-emerald-700 dark:text-emerald-300"],
                            ["Δεσμ. καλαθιού", item.BasketReserved, "text-amber-700 dark:text-amber-300"],
                            ["Παραγγελίες", item.SoOrdered, ""],
                        ] as const).map(([label, value, color]) => (
                            <div key={label} className="flex items-center justify-between gap-2 bg-gray-50 px-3 py-2 dark:bg-gray-800/70 sm:block">
                                <dt className="text-[10px] font-medium text-gray-500 dark:text-gray-400">{label}</dt>
                                <dd className={`font-bold tabular-nums text-gray-900 dark:text-white sm:mt-0.5 ${color}`}>
                                    {value}
                                </dd>
                            </div>
                        ))}
                    </dl>
                )}

                <div className={`grid grid-cols-1 gap-3 ${showPrices ? "@min-[46rem]:grid-cols-2" : ""}`}>
                    <section
                        aria-labelledby={detailsTitleId}
                        className="@container overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700"
                    >
                        <h4
                            id={detailsTitleId}
                            className="border-b border-gray-200 bg-gray-50/80 px-3 py-2 text-sm font-bold text-gray-900 dark:border-gray-700 dark:bg-gray-800/35 dark:text-gray-100"
                        >
                            Στοιχεία &amp; Κίνηση
                        </h4>
                        <div className="grid divide-y divide-gray-200 dark:divide-gray-700 @min-[22rem]:grid-cols-2 @min-[22rem]:divide-x @min-[22rem]:divide-y-0">
                            <div className="divide-y divide-gray-100 dark:divide-gray-800">
                                <DetailGroup title="Κωδικοί">
                                    <DetailCode label="Κωδ. 2" code={item.ITEM_CODE2} />
                                    <DetailCode label="Όμοιος" code={item.ITEM_OMOIO} />
                                    <DetailCode label="CODE1_0" code={item.CODE1_0} />
                                    <DetailValue label="Περιγραφή" wrap>{item.ITEM_DESCR?.trim() || "—"}</DetailValue>
                                </DetailGroup>
                                {!omitUnreliableStock && (
                                    <DetailGroup title="Απόθεμα">
                                        <DetailValue label="Σε εξέλιξη">{item.ONGOING}</DetailValue>
                                        <DetailValue label="Καθαρή διαθ." accent="green">{item.NET_QTY_AVAILABLE}</DetailValue>
                                    </DetailGroup>
                                )}
                            </div>

                            <div className="divide-y divide-gray-100 dark:divide-gray-800">
                                <DetailGroup title="Παραγγελίες">
                                    <DetailValue label="Παραγγελθέντα">{item.SoOrdered}</DetailValue>
                                    <DetailValue label="Δεσμευμένα">{item.SoReserved}</DetailValue>
                                    <DetailValue label="Κατάσταση">{item.STATUS_MOBILE || "—"}</DetailValue>
                                    <DetailValue label="DATE_XN">{item.DATE_XN?.trim() || "—"}</DetailValue>
                                    <DetailValue label="DATE_SPR">{item.DATE_SPR?.trim() || "—"}</DetailValue>
                                </DetailGroup>
                                <DetailGroup title="Καλάθι">
                                    <DetailValue label="Ποσότητα">{item.BASKET_QTY}</DetailValue>
                                    <DetailValue label="Ημ/νία">{hasBasketDate ? item.BASKET_DATE : "—"}</DetailValue>
                                    {showPrices && (
                                        <>
                                            <DetailValue label="Ζητούμενη τιμή">{formatPrice(item.BASKET_REQ_PRICE)}</DetailValue>
                                            <DetailValue label="Τιμή ERP">{formatPrice(item.BASKET_ERP_PRICE)}</DetailValue>
                                        </>
                                    )}
                                </DetailGroup>
                            </div>
                        </div>
                    </section>

                    {showPrices && (
                        <div className="min-w-0">
                            <PartCardPriceOverview
                                item={pricingItem}
                                formatPrice={formatPrice}
                                activeLabel={activePriceLabel}
                            />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
