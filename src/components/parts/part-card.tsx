import ItemCodeBadge from "@/components/ui/item-code-badge";
import { useId, useState } from "react";
import { ChevronDown, Layers2, Loader2, ShoppingCart } from "@/lib/icons/lucide";
import GroupBadge from "@/components/ui/group-badge";
import { getBranchColor } from "@/lib/branch-colors";
import { getStockBranchOrder, resolveBranchName } from "@/lib/auth/branches";
import {
    getBasketItemApprovalStatus,
    getBasketItemBasePrice,
    getBasketItemEffectivePrice,
    getBasketItemQty,
    getBasketItemRequestedPrice,
    hasBasketItemPriceRequest,
} from "@/lib/utils/basket-helpers";
import type { IBasketItem, ICustomerInfo, IItem, StockRequestStatus } from "@/lib/interface";
import {
    formatCustomerSearchPrice,
    getCustomerBasketUnitPrice,
    getCustomerUnitListPrice,
    getCustomerUnitPriceLabel,
    usesRetailOnlyPriceDisplay,
    applyCustomerDiscount,
    parseCustomerDiscountPercentage,
} from "@/lib/utils/customer-price-tier";
import type { EndoBranchOption } from "@/components/endo/request-endo-card";
import QuantityControl from "@/components/ui/quantity-control";
import RequestPriceBox from "@/components/ui/request-price-box";
import { useCan } from "@/hooks/usePermissions";
import PartCardDetails from "./part-card-details";
import PartStockQuantityContainer from "../stock/request-stock-card";
import CopyCodeButton from "@/components/ui/copy-code-button";
import DiscountedUnitPrice from "@/components/ui/discounted-unit-price";

type StockBranchCode = "1000" | "1006" | "1007";
type StockKey = "YP1000" | "YP1006" | "YP1007";
type LocationKey = "THESI1000" | "THESI1006" | "THESI1007";

const STOCK_BRANCH_CODES: StockBranchCode[] = ["1000", "1006", "1007"];

const STOCK_BRANCH_META: Record<
    StockBranchCode,
    { label: string; shortLabel: string; stockKey: StockKey; locationKey: LocationKey }
> = {
    "1000": {
        label: "Κασομούλη",
        shortLabel: "ΚΑΣ",
        stockKey: "YP1000",
        locationKey: "THESI1000",
    },
    "1006": {
        label: "Λ.Αθηνών",
        shortLabel: "ΑΘΗ",
        stockKey: "YP1006",
        locationKey: "THESI1006",
    },
    "1007": {
        label: "Λ.Μεσογείων",
        shortLabel: "ΜΕΣ",
        stockKey: "YP1007",
        locationKey: "THESI1007",
    },
};

interface PartEndoRequestProps {
    branches: EndoBranchOption[];
    getRequestedQty: (branchCode: string) => number;
    onRequestedQtyChange: (branchCode: string, nextQuantity: number) => void;
    pendingQtyByBranch?: Record<string, number>;
    onAddToBasket: (branchCode: string) => void;
    onSubmitPriority: (branchCode: string) => void;
    isAdding: (branchCode: string) => boolean;
    isSubmittingPriority: (branchCode: string) => boolean;
}

interface PartResultsProps {
    item: IItem;
    readOnly?: boolean;
    isExpanded: boolean;
    qty: number;
    isAdding: boolean;
    isInBasket: boolean;
    basketItem?: IBasketItem;
    hasCustomer: boolean;
    customer: ICustomerInfo | null;
    currentBranchCode: string;
    storeStock: number;
    storeOrderQty: number;
    stockRequestStatus: StockRequestStatus | null;
    stockRequestError: string;
    isSubmittingStockRequest: boolean;
    showStockRequestCard: boolean;
    requestedPriceValue: string;
    discountPercentageValue: string;
    hasDiscountOverride: boolean;
    isSubmittingRequestPrice: boolean;
    onToggleExpanded: () => void;
    onQuantityChange: (nextQty: number) => void;
    onAddToBasket: () => void;
    onRequestedPriceValueChange: (value: string) => void;
    onDiscountPercentageChange: (value: string) => void;
    onRequestPrice: () => void;
    onStoreOrderQuantityChange: (nextQuantity: number) => void;
    onSubmitStockRequest: () => void;
    onOpenInsights: () => void;
    formatPrice: (price: number | string | null | undefined) => string;
    endoRequest: PartEndoRequestProps;
}

export default function PartResults({
    item,
    readOnly = false,
    isExpanded: isResultExpanded,
    qty,
    isAdding,
    isInBasket,
    basketItem,
    hasCustomer,
    customer,
    currentBranchCode,
    storeStock,
    storeOrderQty,
    stockRequestStatus,
    stockRequestError,
    isSubmittingStockRequest,
    showStockRequestCard,
    requestedPriceValue,
    discountPercentageValue,
    hasDiscountOverride,
    isSubmittingRequestPrice,
    onToggleExpanded,
    onQuantityChange,
    onAddToBasket,
    onRequestedPriceValueChange,
    onDiscountPercentageChange,
    onRequestPrice,
    onStoreOrderQuantityChange,
    onSubmitStockRequest,
    onOpenInsights,
    formatPrice,
    endoRequest,
}: PartResultsProps) {
    const [drawerDetailsExpanded, setDrawerDetailsExpanded] = useState(false);
    const isExpanded = readOnly ? drawerDetailsExpanded : isResultExpanded;
    const can = useCan();
    const canSeePrices = can("prices");
    const canRequestPrice = can("request-price");
    const canSeeStatistics = can("statistics");
    const canExpandDetails = can("expand-details");
    const canSeeBranchStock = can("stock-branch-meta");
    const showRequestCards = !readOnly && showStockRequestCard && can("anatrof-card");
    const showStockFeedback = showRequestCards && currentBranchCode !== "1006";
    const stockSummaryId = useId();
    const requestStatus =
        basketItem != null
            ? getBasketItemApprovalStatus(basketItem)
            : null;
    const hasPriceRequest =
        basketItem != null
            ? hasBasketItemPriceRequest(basketItem)
            : false;
    const erpPrice =
        basketItem != null
            ? getBasketItemBasePrice(basketItem)
            : getCustomerBasketUnitPrice(item, customer);
    const requestedPrice =
        basketItem != null && hasPriceRequest
            ? getBasketItemRequestedPrice(basketItem)
            : null;
    const hasRequestedPrice =
        requestedPrice != null &&
        requestedPrice > 0 &&
        Math.abs(requestedPrice - erpPrice) > 0.0001;
    const hasApprovedRequestedPrice =
        requestStatus === "approved" && hasRequestedPrice;
    const manufacturerDescription = String(item.MNF_DESCR ?? "").trim();
    const itemDescription = String(item.ITEM_DESCR ?? "").trim();
    const unitListPrice = getCustomerUnitListPrice(item, customer);
    const baseCustomerUnitPrice = getCustomerBasketUnitPrice(item, customer);
    const parsedDiscountPercentage = discountPercentageValue.trim()
        ? parseCustomerDiscountPercentage(discountPercentageValue)
        : 0;
    const hasInvalidDiscount =
        hasDiscountOverride && parsedDiscountPercentage == null;
    const discountedUnitPrice = applyCustomerDiscount(
        baseCustomerUnitPrice,
        parsedDiscountPercentage ?? 0
    );
    const hasActiveDiscount =
        parsedDiscountPercentage != null && parsedDiscountPercentage > 0;
    const unitPriceLabel = getCustomerUnitPriceLabel(customer);
    const retailOnlyPrices = usesRetailOnlyPriceDisplay(customer);
    const basketQuantity = basketItem != null
        ? Math.max(1, getBasketItemQty(basketItem))
        : null;
    const availableStock = Math.max(0, Math.floor(storeStock));
    const isOutOfStock = availableStock <= 0;
    const hasUnsavedBasketQuantity = basketQuantity != null && qty !== basketQuantity;
    const hasUnsavedBasketPrice =
        basketItem != null &&
        hasDiscountOverride &&
        !hasInvalidDiscount &&
        (erpPrice !== discountedUnitPrice ||
            getBasketItemEffectivePrice(basketItem) !== discountedUnitPrice);
    const isBasketActionMuted =
        basketItem != null &&
        !hasUnsavedBasketQuantity &&
        !hasUnsavedBasketPrice;
    const isBasketActionDisabled =
        isAdding ||
        isSubmittingRequestPrice ||
        isBasketActionMuted ||
        hasInvalidDiscount;
    const basketActionLabel = isAdding
        ? basketItem != null
            ? "Ενημέρωση..."
            : "Προσθήκη..."
        : isBasketActionMuted
            ? "Στο καλάθι"
            : basketItem != null
                ? "Ενημέρωση"
                : "Προσθήκη";

    const basketActionClassName = isBasketActionMuted
        ? "group inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-green-200 bg-green-50 px-3 text-xs font-semibold text-green-700 transition disabled:cursor-not-allowed disabled:opacity-70 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-300"
        : "group inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-brand-500 px-3 text-xs font-semibold text-white shadow-xs transition hover:bg-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 disabled:cursor-not-allowed disabled:opacity-40";
    const orderedStockBranchCodes = getStockBranchOrder(currentBranchCode);
    const myStockBranchCode = STOCK_BRANCH_CODES.includes(
        currentBranchCode.trim() as StockBranchCode
    )
        ? orderedStockBranchCodes[0]
        : null;

    const otherStockBranchCodes = (myStockBranchCode
        ? orderedStockBranchCodes.slice(1)
        : orderedStockBranchCodes
    ).slice().sort((a, b) => {
        const aHasStock = Number(item[STOCK_BRANCH_META[a].stockKey]) > 0;
        const bHasStock = Number(item[STOCK_BRANCH_META[b].stockKey]) > 0;

        if (aHasStock === bHasStock) return 0;
        return aHasStock ? -1 : 1;
    });
    const myStockValue = myStockBranchCode
        ? Number(item[STOCK_BRANCH_META[myStockBranchCode].stockKey])
        : 0;
    const myStockLocation = myStockBranchCode
        ? String(item[STOCK_BRANCH_META[myStockBranchCode].locationKey] ?? "").trim()
        : "";

    const statusBadgeClassName =
        item.STATUS_NOW === "1"
            ? "bg-green-100 text-green-700 dark:bg-green-500/10 dark:text-green-400"
            : item.STATUS_NOW === "0"
                ? "bg-red-100 text-red-700 dark:bg-red-500/10 dark:text-red-400"
                : "bg-yellow-100 text-yellow-700 dark:bg-yellow-500/10 dark:text-yellow-400";

    const renderStockSummary = (inline = false) => canSeeBranchStock && (
        <span
            id={inline ? stockSummaryId : undefined}
            className={`min-w-0 gap-x-2.5 text-left ${readOnly
                ? "inline-flex max-w-full flex-wrap items-baseline gap-y-1"
                : inline
                    ? "hidden max-w-full shrink-0 flex-nowrap items-center @xl:flex"
                    : `flex flex-nowrap items-center px-2.5 ${showStockFeedback ? "pb-1.5" : "pb-1 @xl:hidden"}`
                }`}
            role={inline ? undefined : "group"}
            aria-label={inline ? undefined : "Απόθεμα ανά κατάστημα"}
        >
            {inline && <span aria-hidden="true" className="shrink-0 text-xs text-gray-400 dark:text-gray-500">|</span>}
            {myStockBranchCode && (
                <span
                    className="flex min-w-0 max-w-full items-baseline gap-1.5"
                    title={myStockLocation
                        ? `${STOCK_BRANCH_META[myStockBranchCode].label}: ${item[STOCK_BRANCH_META[myStockBranchCode].stockKey] ?? 0} τεμ. · Θέση ${myStockLocation}`
                        : `${STOCK_BRANCH_META[myStockBranchCode].label}: ${item[STOCK_BRANCH_META[myStockBranchCode].stockKey] ?? 0} τεμ.`}
                >
                    <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${getBranchColor(myStockBranchCode)}`}
                    >
                        <span className="min-[1500px]:hidden">
                            {STOCK_BRANCH_META[myStockBranchCode].shortLabel}
                        </span>
                        <span className="hidden min-[1500px]:inline">
                            {STOCK_BRANCH_META[myStockBranchCode].label}
                        </span>
                    </span>

                    <span
                        className={`text-sm font-bold tabular-nums ${myStockValue > 0
                            ? "text-gray-800 dark:text-white/90"
                            : "text-amber-600 dark:text-amber-400"
                            }`}
                    >
                        {item[STOCK_BRANCH_META[myStockBranchCode].stockKey]}
                    </span>

                    {myStockLocation && (
                        <span className={`min-w-0 text-[10px] text-gray-500 dark:text-gray-400 ${readOnly
                            ? "[overflow-wrap:anywhere]"
                            : "hidden truncate 2xl:inline"}`}>
                            Θέση{" "}
                            <span className="font-semibold text-gray-700 dark:text-gray-200">
                                {myStockLocation}
                            </span>
                        </span>
                    )}
                </span>
            )}

            {otherStockBranchCodes.map((branchCode) => {
                const branchMeta = STOCK_BRANCH_META[branchCode];
                const stockValue = item[branchMeta.stockKey];
                const hasStock = Number(stockValue) > 0;

                return (
                    <span
                        key={branchCode}
                        title={`${branchMeta.label}: ${stockValue ?? 0} τεμ.`}
                        className={`inline-flex shrink-0 items-center gap-1 ${hasStock ? "" : "opacity-50"}`}
                    >
                        <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${getBranchColor(branchCode)}`}
                        >
                            <span className="min-[1500px]:hidden">
                                {branchMeta.shortLabel}
                            </span>
                            <span className="hidden min-[1500px]:inline">
                                {branchMeta.label}
                            </span>
                        </span>
                        <span className="text-sm font-bold tabular-nums text-gray-700 dark:text-gray-200">
                            {stockValue}
                        </span>
                    </span>
                );
            })}
        </span>
    );

    const itemCodeClassName = "min-w-0 max-w-[65%] shrink-0";
    const PartHeader = readOnly && !canExpandDetails ? "div" : "button";
    const requestCardColumns = showStockFeedback
        ? "xl:grid-cols-[minmax(0,1fr)_26rem] min-[1800px]:grid-cols-[minmax(0,1fr)_32rem]"
        : "xl:grid-cols-[minmax(0,1fr)_16.5rem] min-[1800px]:grid-cols-[minmax(0,1fr)_20.5rem]";

    return (
        <div className={`grid grid-cols-1 items-stretch gap-2 ${showRequestCards ? requestCardColumns : ""}`}>

            <div
                className={`${isExpanded ? "overflow-visible" : "overflow-hidden"} rounded-xl border border-gray-200 bg-white shadow-sm transition dark:border-gray-800 dark:bg-white/[0.03] ${isInBasket
                    ? "border-t-3 border-t-green-500 dark:border-t-green-400"
                    : ""
                    }`}
            >
                <div
                    className={`@container border-b transition-colors ${isInBasket
                        ? "border-gray-100 bg-green-50/80 hover:bg-green-100/70 dark:border-gray-800 dark:bg-green-500/10 dark:hover:bg-green-500/15"
                        : isExpanded
                            ? "border-brand-200 bg-brand-50/70 dark:border-brand-500/30 dark:bg-brand-500/10"
                            : "border-gray-100 bg-gray-50/80 hover:bg-brand-50/60 dark:border-gray-800 dark:bg-white/[0.02] dark:hover:bg-brand-500/5"
                        }`}
                >
                    <div className={`flex min-w-0 items-center gap-1.5 px-2.5 py-1 ${readOnly ? "flex-wrap" : ""}`}>
                        {canSeeStatistics && !readOnly ? (
                            <button
                                type="button"
                                onClick={onOpenInsights}
                                disabled={!hasCustomer}
                                title={hasCustomer ? "Στατιστικά και ανταγωνισμός" : "Επιλέξτε πρώτα πελάτη"}
                                aria-label={`Στατιστικά και ανταγωνισμός για ${item.ITEM_CODE}`}
                                className={`${itemCodeClassName} rounded-2xl transition enabled:hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30 disabled:cursor-not-allowed disabled:opacity-60`}
                            >
                                <ItemCodeBadge code={item.ITEM_CODE} showTooltip={false} wrap />
                            </button>
                        ) : (
                            <ItemCodeBadge code={item.ITEM_CODE} className={itemCodeClassName} wrap />
                        )}
                        <CopyCodeButton code={item.ITEM_CODE} />

                        <CopyCodeButton code={item.ITEM_CODE2} variant="text" showConfirmation />
                        <CopyCodeButton code={item.CODE1_0} variant="text" showConfirmation />

                        <PartHeader
                            {...(PartHeader === "button" && {
                                type: "button" as const,
                                onClick: canExpandDetails
                                    ? readOnly
                                        ? () => setDrawerDetailsExpanded((expanded) => !expanded)
                                        : onToggleExpanded
                                    : undefined,
                                disabled: !canExpandDetails,
                                "aria-expanded": canExpandDetails ? isExpanded : undefined,
                                "aria-label": isExpanded ? "Απόκρυψη λεπτομερειών" : "Προβολή λεπτομερειών",
                                "aria-describedby": !readOnly && !showStockFeedback && canSeeBranchStock
                                    ? stockSummaryId : undefined,
                            })}
                            className={`group flex min-w-0 items-center gap-3 text-left focus-visible:rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 disabled:cursor-default ${readOnly ? "flex-[1_1_16rem]" : "min-w-0 flex-1"}`}
                        >
                            <span
                                className={`min-w-0 flex-1 ${readOnly ? "overflow-hidden" : "overflow-x-auto overscroll-x-contain [scrollbar-width:thin]"}`}
                            >
                                <span
                                    className={`flex min-w-0 items-center gap-x-2 ${readOnly ? "flex-wrap gap-y-1" : "w-max min-w-full flex-nowrap"}`}
                                >
                                    {(itemDescription || manufacturerDescription) && (
                                        <span className={`shrink-0 text-sm text-gray-700 dark:text-gray-200 ${readOnly ? "max-w-full [overflow-wrap:anywhere]" : "whitespace-nowrap"}`}>
                                            {itemDescription}
                                            {itemDescription && manufacturerDescription ? ", " : ""}
                                            {manufacturerDescription && (
                                                <span className="font-medium text-gray-800 dark:text-white/90">
                                                    {manufacturerDescription}
                                                </span>
                                            )}
                                        </span>
                                    )}

                                    <span
                                        className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold leading-tight ${statusBadgeClassName}`}
                                    >
                                        {item.STATUS_LABEL}
                                    </span>

                                    {hasCustomer && (
                                        <GroupBadge
                                            code={item.GROUP_CODE}
                                            name={item.GROUP_NAME}
                                            icon={Layers2}
                                            tone="amber"
                                            size="xs"
                                            collapseNameOnMobile={!readOnly}
                                            className="shrink-0"
                                        />
                                    )}

                                    {!readOnly && !showStockFeedback && renderStockSummary(true)}

                                    {isInBasket && basketItem && (
                                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-semibold leading-tight text-green-700 dark:bg-green-500/10 dark:text-green-400">
                                            <ShoppingCart className="h-3 w-3" />
                                            <span className="hidden min-[1500px]:inline">Στο καλάθι:</span>
                                            {getBasketItemQty(basketItem)}
                                            <span className="hidden sm:inline">τεμ.</span>
                                        </span>
                                    )}

                                </span>
                            </span>

                            {canExpandDetails && (
                                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-gray-200 bg-white text-gray-500 shadow-sm transition group-hover:border-brand-300 group-hover:text-brand-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300 dark:group-hover:border-brand-500 dark:group-hover:text-brand-400">
                                    <ChevronDown
                                        className={`h-4 w-4 transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}
                                    />
                                </span>
                            )}
                        </PartHeader>
                    </div>
                    {!readOnly && (
                        <div className="overflow-x-auto overscroll-x-contain [scrollbar-width:thin]">
                            {renderStockSummary()}
                        </div>
                    )}
                </div>

                {hasCustomer && (
                    <div className={`flex min-w-0 flex-wrap px-2.5 py-1.5 ${readOnly
                        ? "items-baseline gap-x-4 gap-y-1.5"
                        : "items-center justify-end gap-x-2 gap-y-1.5 sm:gap-x-3"}`}>
                        {readOnly && renderStockSummary()}
                        <div className={readOnly
                            ? "order-last ml-auto flex min-w-0 flex-wrap items-baseline justify-end gap-x-4 gap-y-1.5"
                            : "contents"}>
                            {canRequestPrice && !readOnly && (
                                <RequestPriceBox
                                    status={requestStatus}
                                    hasPriceRequest={hasPriceRequest}
                                    requestedPrice={requestedPrice}
                                    value={requestedPriceValue}
                                    onChange={onRequestedPriceValueChange}
                                    onSubmit={onRequestPrice}
                                    submitting={isSubmittingRequestPrice || isAdding}
                                    allowApprovedEdits
                                    prominent
                                />
                            )}
                            {canRequestPrice && readOnly && requestedPrice != null && requestedPrice > 0 && (
                                <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
                                    <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                                        {requestStatus === "approved" ? "Εγκεκριμένη τιμή" : "Αιτούμενη τιμή"}
                                    </span>
                                    <strong className="text-base tabular-nums text-gray-900 dark:text-white">
                                        {formatPrice(requestedPrice)}
                                    </strong>
                                </span>
                            )}

                            {canSeePrices && (
                                <>
                                    <div className={`flex ${readOnly
                                        ? "min-w-0 flex-wrap items-baseline justify-end gap-x-4 gap-y-1.5"
                                        : "shrink-0 flex-col items-end gap-0.5"}`}>
                                        <div className={`flex items-baseline ${readOnly ? "gap-1.5 whitespace-nowrap" : "gap-2"}`}>
                                            <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                                                {unitPriceLabel}
                                            </span>
                                            {hasActiveDiscount ? (
                                                <DiscountedUnitPrice
                                                    originalPrice={formatCustomerSearchPrice(unitListPrice)}
                                                    discountedPrice={formatPrice(discountedUnitPrice)}
                                                />
                                            ) : hasApprovedRequestedPrice && !hasDiscountOverride ? (
                                                <span className="flex items-baseline gap-1.5 whitespace-nowrap">
                                                    <span className="text-sm font-medium tabular-nums text-gray-400 line-through decoration-red-400 dark:text-gray-500">
                                                        {hasCustomer
                                                            ? formatCustomerSearchPrice(unitListPrice)
                                                            : formatPrice(unitListPrice)}
                                                    </span>
                                                    <span className="text-base font-bold tabular-nums text-green-700 dark:text-green-400">
                                                        {formatPrice(requestedPrice)}
                                                    </span>
                                                </span>
                                            ) : (
                                                <span className="text-base font-bold tabular-nums text-gray-900 dark:text-white">
                                                    {hasCustomer
                                                        ? formatCustomerSearchPrice(unitListPrice)
                                                        : formatPrice(unitListPrice)}
                                                </span>
                                            )}
                                        </div>

                                        {hasCustomer && !retailOnlyPrices && (
                                            <div className="flex items-baseline gap-1.5 whitespace-nowrap text-gray-400 dark:text-gray-500">
                                                <span className={`font-semibold uppercase tracking-wide ${readOnly
                                                    ? "text-[11px] text-gray-500 dark:text-gray-400"
                                                    : "text-[10px]"}`}>
                                                    Λιανική
                                                </span>
                                                <span className={`tabular-nums ${readOnly
                                                    ? "text-base font-bold text-gray-900 dark:text-white"
                                                    : "text-xs"}`}>
                                                    {formatCustomerSearchPrice(item.PRICE_RETAIL)}
                                                </span>
                                            </div>
                                        )}

                                    </div>

                                    {!readOnly && (
                                        <label className="flex shrink-0 items-center gap-1.5">
                                            <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                                                Έκπτωση
                                            </span>
                                            <span className={`flex h-8 items-center overflow-hidden rounded-lg border bg-white shadow-xs transition focus-within:ring-2 dark:bg-gray-900 ${hasInvalidDiscount
                                                ? "border-red-400 focus-within:ring-red-400/30 dark:border-red-500"
                                                : "border-gray-200 focus-within:border-brand-400 focus-within:ring-brand-500/20 dark:border-gray-700"
                                                }`}>
                                                <input
                                                    type="text"
                                                    inputMode="decimal"
                                                    value={discountPercentageValue}
                                                    onChange={(event) => onDiscountPercentageChange(event.target.value)}
                                                    aria-label={`Ποσοστό έκπτωσης για ${item.ITEM_CODE}`}
                                                    aria-invalid={hasInvalidDiscount}
                                                    placeholder="0"
                                                    className="h-full w-12 border-0 bg-transparent px-2 text-right text-sm tabular-nums text-gray-900 outline-none focus:ring-0 dark:text-white"
                                                />
                                                <span className="border-l border-gray-200 px-2 text-xs font-semibold text-gray-500 dark:border-gray-700 dark:text-gray-400">
                                                    %
                                                </span>
                                            </span>
                                        </label>
                                    )}
                                    {readOnly && hasActiveDiscount && (
                                        <span className="text-xs text-gray-500 dark:text-gray-400">
                                            Έκπτωση {parsedDiscountPercentage}%
                                        </span>
                                    )}

                                    {!readOnly && <div className="hidden h-6 w-px bg-gray-200 dark:bg-gray-700 sm:block" />}
                                </>
                            )}
                        </div>

                        <div className={`flex shrink-0 gap-1.5 ${readOnly ? "items-baseline" : "items-center"}`}>
                            <div className={`flex leading-tight ${readOnly ? "items-baseline gap-1.5" : "flex-col items-end"}`}>
                                <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                                    Ποσότητα
                                </span>
                                {(!readOnly || !canSeeBranchStock || !myStockBranchCode) && (
                                    <span
                                        className={`text-[10px] font-medium tabular-nums ${qty > availableStock
                                            ? "text-red-600 dark:text-red-400"
                                            : "text-gray-400 dark:text-gray-500"}`}
                                    >
                                        {isOutOfStock ? "Μη διαθέσιμο" : `Διαθ.: ${availableStock}`}
                                    </span>
                                )}
                            </div>

                            {readOnly ? (
                                <span className="text-sm font-semibold tabular-nums text-gray-800 dark:text-gray-200">{qty}</span>
                            ) : (
                                <QuantityControl
                                    value={qty}
                                    onChange={onQuantityChange}
                                    size="sm"
                                />
                            )}
                        </div>

                        {!readOnly && (
                            <button
                                type="button"
                                onClick={onAddToBasket}
                                disabled={isBasketActionDisabled}
                                className={basketActionClassName}
                            >
                                {isAdding ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                    <ShoppingCart
                                        className={isBasketActionMuted
                                            ? "h-3.5 w-3.5 text-green-500 dark:text-green-300"
                                            : "h-3.5 w-3.5"}
                                    />
                                )}

                                <span>{basketActionLabel}</span>
                            </button>
                        )}
                    </div>
                )}

                <PartCardDetails
                    item={item}
                    isExpanded={canExpandDetails && isExpanded}
                    formatPrice={formatPrice}
                    customer={customer}
                    showPrices={canSeePrices}
                />

            </div>

            {showRequestCards && (
                <PartStockQuantityContainer
                    mtrl={item.MTRL}
                    showStockFeedback={showStockFeedback}
                    branchCode={currentBranchCode}
                    branchLabel={resolveBranchName(currentBranchCode)}
                    stock={storeStock}
                    quantity={storeOrderQty}
                    onQuantityChange={onStoreOrderQuantityChange}
                    onSubmitRequest={onSubmitStockRequest}
                    requestStatus={stockRequestStatus}
                    isSubmittingRequest={isSubmittingStockRequest}
                    requestError={stockRequestError}
                    endoRequest={endoRequest}
                />
            )}
        </div>
    );
}
