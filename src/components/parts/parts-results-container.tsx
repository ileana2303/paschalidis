import {
    ListChevronsDownUp,
    ListChevronsUpDown,
    PanelRightClose,
    PanelRightOpen,
    Plus,
} from "@/lib/icons/lucide";
import { getBasketItemQty } from "@/lib/utils/basket-helpers";
import type { IBasketItem, ICustomerInfo, IItem, StockRequestStatus } from "@/lib/interface";
import type { EndoBranchOption } from "@/components/endo/request-endo-card";
import PartResults from "@/components/parts/part-card";
import PartInsightsDrawer, { type PartInsightsDrawerProps } from "@/components/parts/part-insights-drawer";
import ItemForensicsDrawer from "@/components/stock/item-forensics-drawer";
import Checkbox from "@/components/template-components/form/input/Checkbox";
import ResultsFilterInput from "@/components/search/results-filter-input";
import SearchResultsScrollArea from "@/components/search/search-results-scroll-area";
import SummaryDrawerTriggerButton from "@/components/ui/summary-panel/summary-drawer-trigger-button";
import { useCartSplitLayout } from "@/context/CartSplitLayoutContext";
import { useIncrementalVisibleCount } from "@/hooks/use-incremental-visible-count";
import { useCan } from "@/hooks/usePermissions";
import { ANATROF_SUPPLYING_BRANCH } from "@/lib/orders/anatrof/anatrof-constants";
import { useCallback, useMemo, useState, type RefObject, type UIEvent } from "react";

function normalizeSecondaryCodeFilter(value: unknown) {
    return String(value ?? "").normalize("NFKC").toLowerCase().replace(/[\s./\p{Pd}]/gu, "");
}

interface PartsResultsLayoutProps {
    hasCustomer: boolean;
    customer: ICustomerInfo | null;
    resultsContainerRef: RefObject<HTMLDivElement | null>;
    onResultsScroll: (event: UIEvent<HTMLDivElement>) => void;
    hasScrolledResults: boolean;
    isResultsScrollable: boolean | null;
    onOpenSearchModal: () => void;
    showBasketDrawerTrigger?: boolean;
    onOpenBasketDrawer?: () => void;
    basketDrawerTriggerLabel?: string;
}

interface PartsResultsStateProps {
    items: IItem[];
    loading: boolean;
    hasSearched: boolean;
    textFilter: string;
    onTextFilterChange: (value: string) => void;
    currentBranchCode: string;
    stockRequestCardsVisible: boolean;
    onToggleStockRequestCardsVisibility: () => void;
    onToggleAllExpanded: () => void;
    areAllResultsExpanded: boolean;
    expandedItems: Set<string>;
    getExpandedItemKey: (item: IItem) => string;
    toggleExpanded: (itemKey: string) => void;
    onOpenPartInsights: (item: IItem) => void;
}

interface PartsResultsEndoProps {
    getBranchOptions: (item: IItem) => EndoBranchOption[];
    getEndoRequestedQty: (mtrl: string | number, sourceBranch: string) => number;
    getEndoPendingQty: (mtrl: string | number, sourceBranch: string) => number;
    setEndoRequestedQty: (
        mtrl: string | number,
        sourceBranch: string,
        qty: number
    ) => void;
    onAddToEndoBasket: (item: IItem, sourceBranchCode: string) => Promise<void> | void;
    isAddingToEndoBasket: (
        mtrl: string | number,
        sourceBranchCode: string
    ) => boolean;
    onSubmitEndoPriority: (item: IItem, sourceBranchCode: string) => Promise<void> | void;
    isSubmittingEndoPriority: (
        mtrl: string | number,
        sourceBranchCode: string
    ) => boolean;
}

interface PartsResultsBasketProps {
    findBasketItem: (item: IItem) => IBasketItem | undefined;
    getQuantity: (itemCode: string, fallback?: number) => number;
    onQuantityChange: (itemCode: string, qty: number) => void;
    addingToBasket: Set<string>;
    getStoreStock: (item: IItem) => number;
    getStoreOrderQuantity: (mtrl: string) => number;
    stockRequestStatuses: Record<string, StockRequestStatus>;
    stockRequestErrors: Record<string, string>;
    submittingStockRequests: Set<string>;
    requestedPrices: Record<string, string>;
    discountPercentages: Record<string, string>;
    submittingRequestedPrices: Set<string>;
    onRequestedPriceValueChange: (itemCode: string, value: string) => void;
    onDiscountPercentageChange: (itemCode: string, value: string) => void;
    onAddToBasket: (item: IItem) => Promise<void> | void;
    onRequestPrice: (item: IItem) => Promise<void> | void;
    onStoreOrderQuantityChange: (mtrl: string, qty: number) => void;
    onSubmitStockRequest: (item: IItem) => Promise<void> | void;
    formatPrice: (price: number | string | null | undefined) => string;
}

interface PartsResultsContainerProps {
    layout: PartsResultsLayoutProps;
    results: PartsResultsStateProps;
    endo: PartsResultsEndoProps;
    basket: PartsResultsBasketProps;
    insights: Pick<PartInsightsDrawerProps, "onClose" | "lastOrders" | "competition"> & { item: IItem | null };
}

export default function PartsResultsContainer({
    layout,
    results,
    endo,
    basket,
    insights,
}: PartsResultsContainerProps) {
    const can = useCan();
    const {
        hasCustomer,
        customer,
        resultsContainerRef,
        onResultsScroll,
        hasScrolledResults,
        isResultsScrollable,
        onOpenSearchModal,
        showBasketDrawerTrigger = false,
        onOpenBasketDrawer,
        basketDrawerTriggerLabel,
    } = layout;

    const {
        items,
        loading,
        hasSearched,
        textFilter,
        onTextFilterChange,
        currentBranchCode,
        stockRequestCardsVisible,
        onToggleStockRequestCardsVisibility,
        onToggleAllExpanded,
        areAllResultsExpanded,
        expandedItems,
        getExpandedItemKey,
        toggleExpanded,
        onOpenPartInsights,
    } = results;

    const { isDockedSummary: isDockedSummaryLayout } = useCartSplitLayout();
    const showBasketDrawerInToolbar =
        hasCustomer &&
        showBasketDrawerTrigger &&
        !isDockedSummaryLayout &&
        typeof onOpenBasketDrawer === "function";

    const {
        getBranchOptions: getEndoBranchOptions,
        getEndoRequestedQty,
        getEndoPendingQty,
        setEndoRequestedQty,
        onAddToEndoBasket,
        isAddingToEndoBasket,
        onSubmitEndoPriority,
        isSubmittingEndoPriority,
    } = endo;

    const {
        findBasketItem,
        getQuantity,
        onQuantityChange,
        addingToBasket,
        getStoreStock,
        getStoreOrderQuantity,
        stockRequestStatuses,
        stockRequestErrors,
        submittingStockRequests,
        requestedPrices,
        discountPercentages,
        submittingRequestedPrices,
        onRequestedPriceValueChange,
        onDiscountPercentageChange,
        onAddToBasket,
        onRequestPrice,
        onStoreOrderQuantityChange,
        onSubmitStockRequest,
        formatPrice,
    } = basket;

    const [statusFilterSelection, setStatusFilterSelection] = useState<Set<string> | null>(null);
    const [forensicsItem, setForensicsItem] = useState<IItem | null>(null);
    const closeForensicsDrawer = useCallback(() => setForensicsItem(null), []);
    const forensicsBranch = currentBranchCode === String(ANATROF_SUPPLYING_BRANCH)
        ? "ALL"
        : currentBranchCode;

    const availableStatusLabels = useMemo(() => {
        const labels = new Set<string>();

        for (const item of items) {
            const label = String(item.STATUS_LABEL ?? "").trim();

            if (label) {
                labels.add(label);
            }
        }

        return Array.from(labels).sort((a, b) => a.localeCompare(b, "el"));
    }, [items]);

    const availableStatusLabelsKey = availableStatusLabels.join("\0");
    const [syncedStatusLabelsKey, setSyncedStatusLabelsKey] = useState(availableStatusLabelsKey);

    if (syncedStatusLabelsKey !== availableStatusLabelsKey) {
        setSyncedStatusLabelsKey(availableStatusLabelsKey);
        setStatusFilterSelection(null);
    }

    const selectedStatusLabels = useMemo(
        () => statusFilterSelection ?? new Set(availableStatusLabels),
        [statusFilterSelection, availableStatusLabels],
    );

    const normalizedTextFilter = textFilter.trim().toLowerCase();
    const isStatusFilterActive =
        statusFilterSelection !== null &&
        statusFilterSelection.size < availableStatusLabels.length;

    const filteredItems = useMemo(() => {
        const secondaryCodeFilter = normalizeSecondaryCodeFilter(normalizedTextFilter);
        const matches = items.filter((item) => {
            const statusLabel = String(item.STATUS_LABEL ?? "").trim();

            if (
                isStatusFilterActive &&
                statusLabel &&
                !selectedStatusLabels.has(statusLabel)
            ) {
                return false;
            }

            if (!normalizedTextFilter) {
                return true;
            }

            if (
                secondaryCodeFilter &&
                normalizeSecondaryCodeFilter(item.ITEM_CODE2).includes(secondaryCodeFilter)
            ) {
                return true;
            }

            return [
                item.ITEM_CODE2,
                item.ITEM_DESCR,
                item.MNF_DESCR,
                item.GROUP_NAME,
                item.SUFIX_NAME,
                item.ZGROUP_CODE,
                item.ZB2B_CODE,
                item.SUFIX_SUPPLIER,
            ].some((value) =>
                String(value ?? "").toLowerCase().includes(normalizedTextFilter)
            );
        });
        if (currentBranchCode) {
            matches.sort((a, b) =>
                Number(getStoreStock(b) > 0) - Number(getStoreStock(a) > 0)
            );
        }

        return matches;
    }, [
        items,
        isStatusFilterActive,
        normalizedTextFilter,
        selectedStatusLabels,
        currentBranchCode,
        getStoreStock,
    ]);

    const hasActiveFilters = normalizedTextFilter.length > 0 || isStatusFilterActive;

    const incrementalResetKey = useMemo(() => {
        const statusKey =
            statusFilterSelection === null
                ? "all"
                : [...statusFilterSelection].sort().join("\0");
        const headMtrl = items[0]?.MTRL ?? "";
        const tailMtrl =
            items.length > 1 ? items[items.length - 1]?.MTRL ?? "" : headMtrl;

        return `${headMtrl}\0${tailMtrl}\0${items.length}\0${normalizedTextFilter}\0${statusKey}`;
    }, [items, normalizedTextFilter, statusFilterSelection]);

    const {
        visibleCount,
        hasMoreToRender,
        handleScroll: handleIncrementalScroll,
    } = useIncrementalVisibleCount({
        totalCount: filteredItems.length,
        scrollRef: resultsContainerRef,
        resetKey: incrementalResetKey,
    });

    const visibleItems = useMemo(
        () => filteredItems.slice(0, visibleCount),
        [filteredItems, visibleCount]
    );

    const handleCombinedScroll = useCallback(
        (event: UIEvent<HTMLDivElement>) => {
            onResultsScroll(event);
            handleIncrementalScroll(event);
        },
        [handleIncrementalScroll, onResultsScroll]
    );

    const toggleStatusLabel = (statusLabel: string) => {
        setStatusFilterSelection((prev) => {
            const current = prev ?? new Set(availableStatusLabels);
            const next = new Set(current);

            if (next.has(statusLabel)) {
                next.delete(statusLabel);
            } else {
                next.add(statusLabel);
            }

            return next;
        });
    };

    const renderPart = (item: IItem, readOnly = false) => {
        const mtrlKey = String(item.MTRL);
        const expandedItemKey = getExpandedItemKey(item);
        const isExpanded = !readOnly && expandedItems.has(expandedItemKey);
        const basketItem = findBasketItem(item);
        const qty = getQuantity(
            item.ITEM_CODE,
            basketItem ? Math.max(1, getBasketItemQty(basketItem)) : 1
        );
        const isAdding = addingToBasket.has(item.ITEM_CODE);
        const isInBasket = basketItem != null;
        const storeStock = getStoreStock(item);
        const storeOrderQty = getStoreOrderQuantity(mtrlKey);
        const stockRequestStatus = stockRequestStatuses[mtrlKey] ?? null;
        const stockRequestError = stockRequestErrors[mtrlKey] ?? "";
        const isSubmittingStockRequest = submittingStockRequests.has(mtrlKey);
        const requestedPriceValue = requestedPrices[item.ITEM_CODE] ?? "";
        const discountPercentageValue = discountPercentages[item.ITEM_CODE] ?? "";
        const hasDiscountOverride = Object.prototype.hasOwnProperty.call(
            discountPercentages,
            item.ITEM_CODE
        );
        const isSubmittingRequestPrice = submittingRequestedPrices.has(item.ITEM_CODE);
        const endoBranches = readOnly ? [] : getEndoBranchOptions(item);
        const pendingEndoQtyByBranch =
            endoBranches.reduce<Record<string, number>>((acc, branch) => {
                const pendingQty = getEndoPendingQty(item.MTRL, branch.code);

                if (pendingQty > 0) {
                    acc[branch.code] = pendingQty;
                }

                return acc;
            }, {});

        return (
            <PartResults
                key={`${item.ITEM_CODE}-${mtrlKey}`}
                item={item}
                readOnly={readOnly}
                isExpanded={isExpanded}
                qty={qty}
                isAdding={isAdding}
                isInBasket={isInBasket}
                basketItem={basketItem}
                hasCustomer={hasCustomer}
                customer={customer}
                currentBranchCode={currentBranchCode}
                storeStock={storeStock}
                storeOrderQty={storeOrderQty}
                stockRequestStatus={stockRequestStatus}
                stockRequestError={stockRequestError}
                isSubmittingStockRequest={isSubmittingStockRequest}
                showStockRequestCard={stockRequestCardsVisible}
                requestedPriceValue={requestedPriceValue}
                discountPercentageValue={discountPercentageValue}
                hasDiscountOverride={hasDiscountOverride}
                isSubmittingRequestPrice={isSubmittingRequestPrice}
                onToggleExpanded={() => toggleExpanded(expandedItemKey)}
                onQuantityChange={(nextQty) =>
                    onQuantityChange(item.ITEM_CODE, nextQty)
                }
                onAddToBasket={() => onAddToBasket(item)}
                onRequestedPriceValueChange={(value) =>
                    onRequestedPriceValueChange(item.ITEM_CODE, value)
                }
                onDiscountPercentageChange={(value) =>
                    onDiscountPercentageChange(item.ITEM_CODE, value)
                }
                onRequestPrice={() => onRequestPrice(item)}
                onStoreOrderQuantityChange={(nextQuantity) =>
                    onStoreOrderQuantityChange(mtrlKey, nextQuantity)
                }
                onSubmitStockRequest={() => onSubmitStockRequest(item)}
                onOpenInsights={() => onOpenPartInsights(item)}
                onOpenForensics={() => setForensicsItem(item)}
                formatPrice={formatPrice}
                endoRequest={{
                    branches: endoBranches,
                    pendingQtyByBranch: pendingEndoQtyByBranch,
                    getRequestedQty: (branchCode) =>
                        getEndoRequestedQty(item.MTRL, branchCode),
                    onRequestedQtyChange: (branchCode, nextQty) =>
                        setEndoRequestedQty(item.MTRL, branchCode, nextQty),
                    onAddToBasket: (branchCode) =>
                        onAddToEndoBasket(item, branchCode),
                    onSubmitPriority: (branchCode) =>
                        onSubmitEndoPriority(item, branchCode),
                    isAdding: (branchCode) =>
                        isAddingToEndoBasket(item.MTRL, branchCode),
                    isSubmittingPriority: (branchCode) =>
                        isSubmittingEndoPriority(item.MTRL, branchCode),
                }}
            />
        );
    };

    const resultsArea = (
        <SearchResultsScrollArea
            scrollRef={resultsContainerRef}
            onScroll={handleCombinedScroll}
            scrollClassName="dark:bg-[#0f172a]/95"
            overlay={
                items.length > 0 && (hasScrolledResults || isResultsScrollable === false) ? (
                    <button
                        type="button"
                        onClick={onOpenSearchModal}
                        aria-label="Νέα αναζήτηση ανταλλακτικού"
                        className="absolute bottom-6 right-6 z-20 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-brand-500 bg-brand-500 text-white shadow-lg transition-all duration-200 hover:bg-brand-600 dark:border-brand-500 dark:bg-brand-500 dark:text-white dark:hover:bg-brand-600"
                    >
                        <Plus className="h-5 w-5" />
                    </button>
                ) : undefined
            }
        >
                <div className="px-3 pb-2 sm:px-5 xl:px-6">
                    <div className="min-w-0 w-full text-left">

                        {(items.length > 0 || showBasketDrawerInToolbar) && (
                            <div
                                className={`sticky top-0 z-30 mb-2 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-gray-100 bg-white py-2 backdrop-blur dark:border-gray-800 dark:bg-[#0f172a]/95 ${items.length > 0 ? "justify-between" : "justify-end"}`}
                            >
                                {items.length > 0 && (
                                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                                    <p className="truncate text-sm text-gray-500">
                                        {hasActiveFilters
                                            ? hasMoreToRender
                                                ? `Εμφανίζονται ${visibleItems.length} από ${filteredItems.length} (σύνολο ${items.length})`
                                                : `Βρέθηκαν ${filteredItems.length} από τα ${items.length}`
                                            : hasMoreToRender
                                              ? `Εμφανίζονται ${visibleItems.length} από ${items.length} αποτελέσματα`
                                              : `Βρέθηκαν ${items.length} αποτελέσματα`}
                                    </p>

                                    {can("expand-details") && (
                                    <button
                                        type="button"
                                        onClick={onToggleAllExpanded}
                                        aria-label={areAllResultsExpanded ? "Κλείσιμο λεπτομερειών" : "Άνοιγμα λεπτομερειών"}
                                        title={areAllResultsExpanded ? "Κλείσιμο λεπτομερειών" : "Άνοιγμα λεπτομερειών"}
                                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-500 shadow-sm transition hover:border-brand-300 hover:text-brand-600 dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-300 dark:hover:border-brand-500 dark:hover:text-brand-400"
                                    >
                                        {areAllResultsExpanded ? (
                                            <ListChevronsDownUp className="h-4 w-4" />
                                        ) : (
                                            <ListChevronsUpDown className="h-4 w-4" />
                                        )}
                                    </button>
                                    )}

                                    <ResultsFilterInput
                                        value={textFilter}
                                        onChange={onTextFilterChange}
                                        placeholder="Κωδικός 2, περιγραφή, ομάδα…"
                                    />

                                    {availableStatusLabels.length > 0 && (
                                        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 [&_label]:gap-2 [&_span]:text-xs">
                                            <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                                            </span>
                                            {availableStatusLabels.map((statusLabel) => (
                                                <Checkbox
                                                    key={statusLabel}
                                                    id={`status-filter-${statusLabel}`}
                                                    label={statusLabel}
                                                    checked={selectedStatusLabels.has(statusLabel)}
                                                    onChange={() => toggleStatusLabel(statusLabel)}
                                                    className="h-4 w-4"
                                                />
                                            ))}
                                        </div>
                                    )}
                                </div>
                                )}

                                <div className="flex shrink-0 items-center gap-2">
                                    {items.length > 0 && can("anatrof-card") && (
                                        <button
                                            type="button"
                                            onClick={onToggleStockRequestCardsVisibility}
                                            aria-label={stockRequestCardsVisible
                                                ? "Απόκρυψη καρτών Ανατροφοδοσίας και Ενδοδιακίνησης"
                                                : "Εμφάνιση καρτών Ανατροφοδοσίας και Ενδοδιακίνησης"
                                            }
                                            title={stockRequestCardsVisible
                                                ? "Απόκρυψη καρτών Ανατροφοδοσίας και Ενδοδιακίνησης"
                                                : "Εμφάνιση καρτών Ανατροφοδοσίας και Ενδοδιακίνησης"
                                            }
                                            aria-pressed={!stockRequestCardsVisible}
                                            className="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-500 shadow-sm transition hover:border-brand-300 hover:text-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-300 dark:hover:border-brand-500 dark:hover:text-brand-400"
                                        >
                                            {stockRequestCardsVisible ? (
                                                <PanelRightClose className="size-4" aria-hidden="true" />
                                            ) : (
                                                <PanelRightOpen className="size-4" aria-hidden="true" />
                                            )}
                                        </button>
                                    )}

                                    {showBasketDrawerInToolbar && (
                                        <SummaryDrawerTriggerButton
                                            label={basketDrawerTriggerLabel}
                                            onClick={onOpenBasketDrawer}
                                        />
                                    )}

                                </div>
                            </div>
                        )}

                        <div className="space-y-2">
                            {visibleItems.map((item) => renderPart(item))}
                        </div>

                        {hasMoreToRender && (
                            <p className="mt-4 text-center text-xs text-gray-400">
                                Κύλισμα προς τα κάτω για περισσότερα αποτελέσματα…
                            </p>
                        )}

                        {hasSearched && !loading && items.length === 0 && (
                            <p className="mt-6 text-center text-sm text-gray-400">
                                Δεν βρέθηκαν ανταλλακτικά
                            </p>
                        )}

                        {hasSearched && !loading && items.length > 0 && filteredItems.length === 0 && (
                            <p className="mt-6 text-center text-sm text-gray-400">
                                Δεν βρέθηκαν ανταλλακτικά με τα επιλεγμένα φίλτρα
                            </p>
                        )}
                    </div>
                </div>
        </SearchResultsScrollArea>
    );

    return (
        <>
            {resultsArea}
            {forensicsItem && forensicsBranch && can("statistics") && (
                <ItemForensicsDrawer
                    key={`${forensicsItem.MTRL}-${forensicsBranch}`}
                    item={{
                        MTRL: forensicsItem.MTRL,
                        CODE: forensicsItem.ITEM_CODE,
                        NAME: forensicsItem.ITEM_DESCR,
                    }}
                    days={1}
                    branch={forensicsBranch}
                    onClose={closeForensicsDrawer}
                />
            )}
            {insights.item && can("statistics") && (
                <PartInsightsDrawer
                    key={insights.item.MTRL}
                    onClose={insights.onClose}
                    customer={customer}
                    partCard={renderPart(insights.item, true)}
                    lastOrders={insights.lastOrders}
                    competition={insights.competition}
                />
            )}
        </>
    );
}
