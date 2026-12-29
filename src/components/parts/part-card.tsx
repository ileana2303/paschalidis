import ItemCodeBadge from "@/components/ui/item-code-badge";
import { useId, useState } from "react";
import { ChartColumn, ChevronDown, Layers2, Loader2, ShoppingCart } from "@/lib/icons/lucide";
import GroupBadge from "@/components/ui/group-badge";
import {
    getBranchColor,
    getBranchStockHeaderChipClassName,
    getBranchStockQtyClassName,
} from "@/lib/branch-colors";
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
    getCustomerBasketAddPriceError,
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
import { resolvePartAvailabilityPresentation } from "@/lib/utils/part-availability";
import { useCartSplitLayout } from "@/context/CartSplitLayoutContext";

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
    onOpenForensics: () => void;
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
    onOpenForensics,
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
    const showRequestCardsBase =
        !readOnly && showStockRequestCard && can("anatrof-card");
    const availability = resolvePartAvailabilityPresentation(
        item,
        currentBranchCode
    );
    const {
        borderClassName: availabilityBorderClassName,
        panelClassName: availabilityPanelClassName,
        showReducedDetails,
        statusTitle: availabilityStatusTitle,
    } = availability;
    const showRequestCards = showRequestCardsBase;
    const showStockRequest = showRequestCards;
    const isCompanyStockRequest = currentBranchCode === "1006";
    const showBranchStockInHeader =
        canSeeBranchStock && !showReducedDetails;
    const showBranchLocationInHeader =
        canSeeBranchStock && showReducedDetails;
    const showBranchMetaInHeader =
        showBranchStockInHeader || showBranchLocationInHeader;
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
    const isBasketPriceMissingForAdd =
        basketItem == null && customer != null && baseCustomerUnitPrice <= 0;
    const isBasketActionDisabled =
        isAdding ||
        isSubmittingRequestPrice ||
        isBasketActionMuted ||
        hasInvalidDiscount ||
        isBasketPriceMissingForAdd;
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
    const myStockLocation = myStockBranchCode
        ? String(item[STOCK_BRANCH_META[myStockBranchCode].locationKey] ?? "").trim()
        : "";

    const renderBranchStockChip = (
        branchCode: StockBranchCode,
        {
            location = "",
            locationOnly = false,
        }: { location?: string; locationOnly?: boolean } = {}
    ) => {
        const branchMeta = STOCK_BRANCH_META[branchCode];
        const stockRaw = item[branchMeta.stockKey];
        const locationLabel = location || "—";
        const stockTitle = locationOnly
            ? `${branchMeta.label}: Θέση ${locationLabel}`
            : location
              ? `${branchMeta.label}: ${stockRaw ?? 0} τεμ. · Θέση ${location}`
              : `${branchMeta.label}: ${stockRaw ?? 0} τεμ.`;

        return (
            <span
                key={branchCode}
                title={stockTitle}
                className={`max-w-full flex-wrap ${getBranchStockHeaderChipClassName(branchCode)}`}
            >
                <span
                    className={`shrink-0 rounded-full px-1.5 py-px text-[10px] font-bold leading-tight ${getBranchColor(branchCode)}`}
                >
                    <span className="min-[1500px]:hidden">
                        {branchMeta.shortLabel}
                    </span>
                    <span className="hidden min-[1500px]:inline">
                        {branchMeta.label}
                    </span>
                </span>
                {locationOnly ? (
                    <span className="min-w-0 text-[10px] text-gray-600 [overflow-wrap:anywhere] dark:text-gray-300">
                        Θέση{" "}
                        <span className="font-semibold text-gray-800 dark:text-gray-100">
                            {locationLabel}
                        </span>
                    </span>
                ) : (
                    <>
                        <span
                            className={`min-w-[1.1rem] text-center text-sm font-extrabold tabular-nums leading-none ${getBranchStockQtyClassName(stockRaw)}`}
                        >
                            {stockRaw}
                        </span>
                        {location ? (
                            <span
                                className={`min-w-0 text-[10px] text-gray-600 [overflow-wrap:anywhere] dark:text-gray-300 ${readOnly ? "" : "hidden 2xl:inline"}`}
                            >
                                Θέση{" "}
                                <span className="font-semibold text-gray-800 dark:text-gray-100">
                                    {location}
                                </span>
                            </span>
                        ) : null}
                    </>
                )}
            </span>
        );
    };

    const stockSummaryWrapClassName =
        "flex w-full min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1";

    const renderStockSummary = (inline = false) => showBranchMetaInHeader && (
        <span
            id={inline ? stockSummaryId : undefined}
            className={`${stockSummaryWrapClassName} text-left ${readOnly
                ? "inline-flex max-w-full"
                : inline
                    ? "hidden @xl:flex"
                    : `${showStockRequest ? "px-2.5 pb-1.5 pt-0.5" : "px-2.5 pb-1 @xl:hidden"}`
                }`}
            role={inline ? undefined : "group"}
            aria-label={
                inline
                    ? undefined
                    : showBranchLocationInHeader
                      ? "Θέση στο κατάστημα"
                      : "Απόθεμα ανά κατάστημα"
            }
        >
            {inline && (
                <span
                    aria-hidden="true"
                    className="hidden shrink-0 text-xs text-gray-400 @min-[70rem]:inline dark:text-gray-500"
                >
                    |
                </span>
            )}
            {myStockBranchCode &&
                renderBranchStockChip(myStockBranchCode, {
                    location: myStockLocation,
                    locationOnly: showBranchLocationInHeader,
                })}
            {showBranchStockInHeader &&
                otherStockBranchCodes.map((branchCode) =>
                    renderBranchStockChip(branchCode)
                )}
        </span>
    );

    const { isRowLayout, isCompactPartRows, isDockedSummary, containerWidth } =
        useCartSplitLayout();

    const itemCodeClassName = [
        "min-w-0 shrink-0 max-w-[65%]",
        isCompactPartRows && "max-w-[56%]",
    ]
        .filter(Boolean)
        .join(" ");

    const PartHeader = readOnly && !canExpandDetails ? "div" : "button";

    let requestCardColumns = "";
    if (showRequestCards && isRowLayout) {
        if (showStockRequest) {
            if (isCompactPartRows) {
                requestCardColumns = "grid-cols-[minmax(0,1fr)_31rem]";
            } else if (isDockedSummary && containerWidth >= 1680) {
                requestCardColumns = "grid-cols-[minmax(0,1fr)_32rem]";
            } else {
                requestCardColumns = "grid-cols-[minmax(0,1fr)_26rem]";
            }
        } else if (isCompactPartRows) {
            requestCardColumns = "grid-cols-[minmax(0,1fr)_19rem]";
        } else if (isDockedSummary && containerWidth >= 1680) {
            requestCardColumns = "grid-cols-[minmax(0,1fr)_20.5rem]";
        } else {
            requestCardColumns = "grid-cols-[minmax(0,1fr)_16.5rem]";
        }
    }

    return (
        <div className={`grid grid-cols-1 items-stretch gap-2 ${showRequestCards ? requestCardColumns : ""}`}>

            <div
                title={availabilityStatusTitle || undefined}
                className={`${isExpanded ? "overflow-visible" : "overflow-hidden"} rounded-xl bg-white shadow-sm transition dark:bg-white/[0.03] ${availabilityBorderClassName} ${availabilityPanelClassName} ${isInBasket
                    ? "ring-2 ring-green-500/35 dark:ring-green-400/30"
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
                    <div className={`flex min-w-0 items-center gap-1 px-2.5 py-1 ${isCompactPartRows ? "px-2 py-0.5" : ""} ${readOnly ? "flex-wrap" : ""}`}>
                        <ItemCodeBadge code={item.ITEM_CODE} className={itemCodeClassName} wrap />
                        {canSeeStatistics && !readOnly && (
                            <button
                                type="button"
                                onClick={onOpenInsights}
                                disabled={!hasCustomer}
                                title={hasCustomer ? "Στατιστικά και ανταγωνισμός" : "Επιλέξτε πρώτα πελάτη"}
                                aria-label={`Στατιστικά και ανταγωνισμός για ${item.ITEM_CODE}`}
                                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-gray-500 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 enabled:hover:bg-brand-500/10 enabled:hover:text-brand-700 disabled:opacity-40 dark:text-gray-400 dark:enabled:hover:text-brand-300"
                            >
                                <ChartColumn className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                        )}

                        <span aria-hidden="true" className="shrink-0 select-none text-gray-400 dark:text-gray-500">·</span>
                        <CopyCodeButton code={item.ITEM_CODE2} variant="text" showConfirmation />
                        <span aria-hidden="true" className="shrink-0 select-none text-gray-400 dark:text-gray-500">·</span>
                        <CopyCodeButton code={item.CODE1_0} variant="text" showConfirmation />
                        {(itemDescription || manufacturerDescription) && (
                            <span aria-hidden="true" className="shrink-0 select-none text-gray-400 dark:text-gray-500">·</span>
                        )}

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
                                "aria-describedby": !readOnly && !showStockRequest && showBranchMetaInHeader
                                    ? stockSummaryId : undefined,
                            })}
                            className={`group flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-left focus-visible:rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 disabled:cursor-default ${readOnly ? "flex-[1_1_16rem]" : "min-w-0 flex-1"}`}
                        >
                            <span
                                className={`min-w-0 flex-1 ${readOnly ? "overflow-hidden" : "w-full min-w-0"}`}
                            >
                                <span
                                    className={`flex w-full min-w-0 flex-wrap items-center gap-x-2 gap-y-1`}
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

                                    {!readOnly && !showStockRequest && (
                                        <span className="w-full min-w-0 @[44rem]:w-auto @[44rem]:max-w-full">
                                            {renderStockSummary(true)}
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
                    {!readOnly && showBranchMetaInHeader && (
                        <div className="w-full min-w-0">
                            {renderStockSummary()}
                        </div>
                    )}
                </div>

                {hasCustomer && (
                    <div className={`flex min-w-0 flex-wrap px-2.5 py-1.5 ${isCompactPartRows ? "gap-x-1.5 px-2 py-1" : ""} ${readOnly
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
                                {showReducedDetails &&
                                canSeeBranchStock &&
                                myStockBranchCode ? (
                                    <span className="min-w-0 text-[10px] font-medium text-gray-500 [overflow-wrap:anywhere] dark:text-gray-400">
                                        Θέση{" "}
                                        <span className="font-semibold text-gray-700 dark:text-gray-200">
                                            {myStockLocation || "—"}
                                        </span>
                                    </span>
                                ) : (
                                    !showReducedDetails &&
                                    (!readOnly ||
                                        !canSeeBranchStock ||
                                        !myStockBranchCode) && (
                                        <span
                                            className={`text-[10px] font-medium tabular-nums ${qty > availableStock
                                                ? "text-red-600 dark:text-red-400"
                                                : "text-gray-400 dark:text-gray-500"}`}
                                        >
                                            {isOutOfStock
                                                ? "Μη διαθέσιμο"
                                                : `Διαθ.: ${availableStock}`}
                                        </span>
                                    )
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
                                title={
                                    isBasketPriceMissingForAdd
                                        ? getCustomerBasketAddPriceError(item, customer) ?? undefined
                                        : undefined
                                }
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
                    omitUnreliableStock={showReducedDetails}
                />

            </div>

            {showRequestCards && (
                <PartStockQuantityContainer
                    mtrl={item.MTRL}
                    showStockRequest={showStockRequest}
                    isCompanyStockRequest={isCompanyStockRequest}
                    branchCode={currentBranchCode}
                    branchLabel={resolveBranchName(currentBranchCode)}
                    stock={storeStock}
                    quantity={storeOrderQty}
                    onQuantityChange={onStoreOrderQuantityChange}
                    onSubmitRequest={onSubmitStockRequest}
                    onOpenForensics={canSeeStatistics && currentBranchCode ? onOpenForensics : undefined}
                    requestStatus={stockRequestStatus}
                    isSubmittingRequest={isSubmittingStockRequest}
                    requestError={stockRequestError}
                    endoRequest={endoRequest}
                />
            )}
        </div>
    );
}
