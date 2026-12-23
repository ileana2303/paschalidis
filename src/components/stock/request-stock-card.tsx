import QuantitySelect from "@/components/ui/quantity-select";
import RequestEndoCard from "@/components/endo/request-endo-card";
import type { RequestEndoCardProps } from "@/components/endo/request-endo-card";
import {
    ChartColumn,
    Loader2,
    Send,
} from "@/lib/icons/lucide";
import { getBranchColor } from "@/lib/branch-colors";
import type { StockRequestStatus } from "@/lib/interface";
import { useCartSplitLayout } from "@/context/CartSplitLayoutContext";

type EndoRequestCardProps = RequestEndoCardProps;

interface StockRequestProps {
    mtrl: string;
    showStockRequest: boolean;
    isCompanyStockRequest?: boolean;
    branchCode: string;
    branchLabel: string;
    stock: number;
    quantity: number;
    onQuantityChange: (nextQuantity: number) => void;
    onSubmitRequest: () => void;
    onOpenForensics?: () => void;
    requestStatus: StockRequestStatus | null;
    isSubmittingRequest: boolean;
    requestError: string;
    endoRequest: EndoRequestCardProps;
}

export default function StockRequest({
    showStockRequest,
    isCompanyStockRequest = false,
    branchCode,
    branchLabel,
    stock,
    quantity,
    onQuantityChange,
    onSubmitRequest,
    onOpenForensics,
    requestStatus,
    isSubmittingRequest,
    requestError,
    endoRequest,
}: StockRequestProps) {
    const { isRowLayout, isCompactPartRows, isDockedSummary, containerWidth } =
        useCartSplitLayout();

    const requestCardClassName = isCompanyStockRequest
        ? "border-sky-200 border-t-sky-500 bg-white dark:border-sky-500/30 dark:border-t-sky-400 dark:bg-white/[0.03]"
        : "border-amber-200 border-t-amber-500 bg-white dark:border-amber-500/30 dark:border-t-amber-400 dark:bg-white/[0.03]";
    const requestHeaderClassName = isCompanyStockRequest
        ? "border-sky-100 bg-sky-50/80 dark:border-sky-500/20 dark:bg-sky-500/10"
        : "border-amber-100 bg-amber-50/80 dark:border-amber-500/20 dark:bg-amber-500/10";
    const requestTitleClassName = isCompanyStockRequest
        ? "text-sky-900 dark:text-sky-200"
        : "text-amber-900 dark:text-amber-200";
    const requestBodyClassName = isCompanyStockRequest
        ? "border-sky-100 bg-sky-50/60 dark:border-sky-500/20 dark:bg-sky-500/[0.08]"
        : "border-amber-100 bg-amber-50/60 dark:border-amber-500/20 dark:bg-amber-500/[0.08]";
    const requestButtonClassName = isCompanyStockRequest
        ? "bg-sky-600 hover:bg-sky-700 focus-visible:ring-sky-500/40"
        : "bg-amber-500 hover:bg-amber-600 focus-visible:ring-amber-500/40";
    const requestTitle = isCompanyStockRequest
        ? "Κεντρικός Εφοδιασμός"
        : "Ανατροφοδοσία";
    const statusClassName =
        requestStatus === "approved"
            ? "bg-green-100 text-green-700 dark:bg-green-500/10 dark:text-green-400"
            : requestStatus === "deleted"
                ? "bg-red-100 text-red-700 dark:bg-red-500/10 dark:text-red-400"
                : "bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400";

    const statusLabel =
        requestStatus === "approved"
            ? "Εγκρίθηκε"
            : requestStatus === "deleted"
                ? "Διαγράφηκε"
                : "Εκκρεμεί";

    const hasEndoBranches = endoRequest.branches.length > 0;

    let actionColumns = "grid-cols-1";
    if (showStockRequest) {
        if (!isRowLayout) {
            actionColumns =
                "grid-cols-[minmax(6rem,1fr)_minmax(0,2fr)] sm:grid-cols-[minmax(9rem,1fr)_minmax(0,2fr)]";
        } else if (isCompactPartRows) {
            actionColumns = "grid-cols-[10.5rem_minmax(0,1fr)]";
        } else if (isDockedSummary && containerWidth >= 1680) {
            actionColumns = "grid-cols-[11rem_minmax(0,1fr)]";
        } else {
            actionColumns = "grid-cols-[9rem_minmax(0,1fr)]";
        }
    }

    return (
        <div className={`grid min-w-0 items-stretch gap-2 ${actionColumns}`}>
            {showStockRequest && (
                <section className={`flex min-w-0 flex-col overflow-hidden rounded-xl border border-t-[3px] shadow-sm ${requestCardClassName}`}>
                    <div className={`border-b px-2 py-1 text-center ${requestHeaderClassName}`}>
                        <h3 className={`text-[9px] font-bold uppercase tracking-[0.04em] ${requestTitleClassName}`}>
                            {requestTitle}
                        </h3>
                    </div>

                    <div className="flex flex-1 flex-col p-1.5">
                        <div className={`rounded-md border p-1 ${requestBodyClassName}`}>
                            <div className="flex min-w-0 items-baseline gap-1.5">
                                <span
                                    className={`min-w-0 truncate rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${getBranchColor(branchCode)}`}
                                    title={branchLabel}
                                >
                                    {branchLabel}
                                </span>
                                <span className="shrink-0 text-sm font-bold tabular-nums text-gray-800 dark:text-white/90">
                                    {stock}
                                </span>
                                {onOpenForensics && (
                                    <button
                                        type="button"
                                        onClick={onOpenForensics}
                                        aria-label="Προβολή ιστορικού πωλήσεων"
                                        title="Προβολή ιστορικού πωλήσεων"
                                        className={`ml-auto inline-flex size-5 shrink-0 items-center justify-center self-center rounded transition hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-current dark:hover:bg-white/10 ${requestTitleClassName}`}
                                    >
                                        <ChartColumn aria-hidden="true" className="size-3.5" />
                                    </button>
                                )}
                            </div>

                            {requestStatus && (
                                <span
                                    className={`mt-1 inline-flex rounded-full px-1.5 py-0.5 text-[8px] font-semibold ${statusClassName}`}
                                >
                                    {statusLabel}
                                </span>
                            )}

                            <div className="mt-1.5 flex min-w-0 items-center gap-1">
                                <QuantitySelect
                                    value={quantity}
                                    onChange={onQuantityChange}
                                    className="flex-1"
                                    placeholder="Ποσ."
                                    compact
                                    ariaLabel={`Ποσότητα αιτήματος ${requestTitle.toLocaleLowerCase("el-GR")}`}
                                />

                                <button
                                    type="button"
                                    onClick={onSubmitRequest}
                                    disabled={isSubmittingRequest || quantity <= 0}
                                    title={`Καταχώρηση αιτήματος ${requestTitle.toLocaleLowerCase("el-GR")}`}
                                    aria-label={`Καταχώρηση αιτήματος ${requestTitle.toLocaleLowerCase("el-GR")}`}
                                    className={`inline-flex size-7 shrink-0 items-center justify-center rounded-md text-white shadow-xs transition focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-300 dark:disabled:bg-gray-800 dark:disabled:text-gray-600 ${requestButtonClassName}`}
                                >
                                    {isSubmittingRequest ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                        <Send className="h-3.5 w-3.5" />
                                    )}
                                </button>
                            </div>
                        </div>

                        {requestError && (
                            <p className="mt-1.5 break-words text-[8px] font-medium leading-3 text-red-500">
                                {requestError}
                            </p>
                        )}
                    </div>
                </section>
            )}

            <section
                className={`@container flex min-w-0 flex-col overflow-hidden rounded-xl border border-t-[3px] shadow-sm ${hasEndoBranches
                    ? "border-violet-200 border-t-violet-500 bg-white dark:border-violet-500/30 dark:border-t-violet-400 dark:bg-white/[0.03]"
                    : "border-gray-100 border-t-gray-200 bg-white dark:border-gray-800 dark:border-t-gray-700 dark:bg-white/[0.01]"
                    }`}
            >
                <div
                    className={`border-b px-2 py-1 text-center ${hasEndoBranches
                        ? "border-violet-100 bg-violet-50/80 dark:border-violet-500/20 dark:bg-violet-500/10"
                        : "border-gray-100 bg-gray-50/50 dark:border-gray-800 dark:bg-white/[0.02]"
                        }`}
                >
                    <h3
                        className={`text-[9px] font-bold uppercase tracking-[0.04em] ${hasEndoBranches
                            ? "text-violet-900 dark:text-violet-200"
                            : "text-gray-400 dark:text-gray-500"
                            }`}
                    >
                        Ενδοδιακίνηση
                    </h3>
                </div>

                <div className="flex flex-1 flex-col p-1.5">
                    {hasEndoBranches ? (
                        <RequestEndoCard
                            branches={endoRequest.branches}
                            getRequestedQty={endoRequest.getRequestedQty}
                            onRequestedQtyChange={endoRequest.onRequestedQtyChange}
                            onAddToBasket={endoRequest.onAddToBasket}
                            onSubmitPriority={endoRequest.onSubmitPriority}
                            isAdding={endoRequest.isAdding}
                            isSubmittingPriority={endoRequest.isSubmittingPriority}
                            inBasketQtyByBranch={endoRequest.inBasketQtyByBranch}
                            pendingQtyByBranch={endoRequest.pendingQtyByBranch}
                            className="grid grid-cols-2 gap-1.5"
                            branchCardClassName="rounded-md border border-violet-100 bg-violet-50/60 p-1 dark:border-violet-500/20 dark:bg-violet-500/[0.08]"
                            compact
                            inlineActions
                            emptyMessage="Δεν υπάρχει διαθέσιμο απόθεμα σε άλλο κατάστημα για ενδοδιακίνηση."
                        />
                    ) : (
                        <p className="flex flex-1 items-center rounded-md border border-dashed border-gray-200 bg-gray-50/60 px-2 py-2 text-[9px] font-medium leading-3 text-gray-400 dark:border-gray-700 dark:bg-white/[0.02] dark:text-gray-500">
                            Δεν υπάρχει διαθέσιμο απόθεμα σε άλλο κατάστημα για ενδοδιακίνηση.
                        </p>
                    )}
                </div>
            </section>
        </div>
    );
}
