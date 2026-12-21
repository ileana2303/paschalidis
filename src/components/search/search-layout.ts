/** Viewport at which search/basket flows use a side-by-side layout (Tailwind `xl`). */
export const WIDE_LAYOUT_MEDIA_QUERY = "(min-width: 1280px)";

/**
 * Layout decisions for pages with a cart / order summary use the **split row
 * container width** (ResizeObserver), not the viewport. That stays stable when
 * the user zooms or when the app sidebar takes horizontal space.
 */
export const CART_SPLIT_ROW_MIN_PX = 1040;
/** Room for main results + docked summary (~25%) + part action columns. */
export const CART_SPLIT_DOCKED_SUMMARY_MIN_PX = 1480;

/** @deprecated Use {@link measureCartSplitLayout} via {@link useCartSplitLayout}. */
export const DOCKED_SUMMARY_LAYOUT_MIN_WIDTH = CART_SPLIT_DOCKED_SUMMARY_MIN_PX;
/** @deprecated Use cart split layout context instead. */
export const DOCKED_SUMMARY_LAYOUT_MEDIA_QUERY =
    `(min-width: ${CART_SPLIT_DOCKED_SUMMARY_MIN_PX}px)`;

export type CartSplitLayoutMode = "stacked" | "drawer" | "docked";

export interface CartSplitLayoutSnapshot {
    containerWidth: number;
    mode: CartSplitLayoutMode;
    isRowLayout: boolean;
    isDockedSummary: boolean;
    /** Drawer row: wider Κεντρικός / Ενδοδιακίνηση columns, narrower part card. */
    isCompactPartRows: boolean;
}

export function measureCartSplitLayout(containerWidth: number): CartSplitLayoutSnapshot {
    const width = Math.max(0, Math.floor(containerWidth));
    const isRowLayout = width >= CART_SPLIT_ROW_MIN_PX;
    const isDockedSummary = width >= CART_SPLIT_DOCKED_SUMMARY_MIN_PX;

    let mode: CartSplitLayoutMode = "stacked";
    if (isRowLayout) {
        mode = isDockedSummary ? "docked" : "drawer";
    }

    return {
        containerWidth: width,
        mode,
        isRowLayout,
        isDockedSummary,
        isCompactPartRows: isRowLayout && !isDockedSummary,
    };
}

export const SEARCH_PANEL_VIEWPORT_MAX_HEIGHT_CLASS =
    "max-h-[calc(100dvh-14rem)] lg:max-h-[calc(100dvh-10.5rem)]";

/** @deprecated Prefer {@link cartSplitPageShellClassName}. */
export const WIDE_PAGE_SHELL_HEIGHT_CLASSES =
    "xl:h-[calc(100dvh-9rem)] xl:min-h-0 xl:overflow-hidden";

export function cartSplitPageShellClassName(isRowLayout: boolean) {
    return isRowLayout
        ? "h-[calc(100dvh-9rem)] min-h-0 overflow-hidden"
        : "";
}

/** @deprecated Prefer {@link cartSplitRowClassName}. */
export const WIDE_SPLIT_ROW_CLASSES = "xl:min-h-0 xl:flex-1 xl:flex-row";

export function cartSplitRowClassName(isRowLayout: boolean) {
    return isRowLayout ? "min-h-0 flex-1 flex-row" : "";
}

export const WIDE_MAIN_COLUMN_CLASSES = "order-2 min-w-0";

export function cartSplitMainColumnClassName(options: {
    isRowLayout: boolean;
    hasCustomer: boolean;
    isDockedSummary: boolean;
    summaryOpen: boolean;
}) {
    const { isRowLayout, hasCustomer, isDockedSummary, summaryOpen } = options;

    if (!isRowLayout) {
        return "flex w-full min-w-0 flex-col";
    }

    if (!hasCustomer) {
        return "flex min-h-0 min-w-0 flex-1 flex-col";
    }

    if (isDockedSummary && summaryOpen) {
        return "flex min-h-0 min-w-0 flex-[1.65_1_0%] flex-col";
    }

    return "flex min-h-0 min-w-0 flex-1 flex-col";
}

/** Docked summary column width (no viewport breakpoint). */
export const CART_SPLIT_DOCKED_SUMMARY_WIDTH_CLASSES =
    "order-3 shrink-0 basis-[clamp(16.5rem,26%,22rem)] min-w-[16.5rem] max-w-[28rem]";

export function cartSplitSummaryColumnClassName(options: {
    isDockedSummary: boolean;
    summaryOpen: boolean;
}) {
    const { isDockedSummary, summaryOpen } = options;

    if (!isDockedSummary) {
        return "contents";
    }

    if (summaryOpen) {
        return `min-w-0 ${CART_SPLIT_DOCKED_SUMMARY_WIDTH_CLASSES}`;
    }

    return "order-3 w-8 shrink-0";
}

export const WIDE_COLLAPSED_SUMMARY_WIDTH_CLASSES = "w-8 shrink-0";

export function cartSplitResultsPanelClassName(isRowLayout: boolean) {
    return isRowLayout ? "h-full max-h-none flex-1" : "";
}