/** Viewport at which search/basket flows use a side-by-side layout (Tailwind `xl`). */
export const WIDE_LAYOUT_MEDIA_QUERY = "(min-width: 1280px)";

export const SEARCH_PANEL_VIEWPORT_MAX_HEIGHT_CLASS =
    "max-h-[calc(100dvh-14rem)] lg:max-h-[calc(100dvh-10.5rem)]";

/** Tailwind classes for the wide split-pane page shell (use with `xl:` prefix). */
export const WIDE_PAGE_SHELL_HEIGHT_CLASSES =
    "xl:h-[calc(100dvh-9rem)] xl:min-h-0 xl:overflow-hidden";

export const WIDE_SPLIT_ROW_CLASSES = "xl:min-h-0 xl:flex-1 xl:flex-row";

export const WIDE_MAIN_COLUMN_CLASSES =
    "xl:order-1 xl:min-h-0 xl:flex-1 xl:shrink";

export const WIDE_SUMMARY_COLUMN_CLASSES = "xl:order-2 xl:min-h-0 xl:[&>aside]:h-full";

export const WIDE_COLLAPSED_SUMMARY_WIDTH_CLASSES = "xl:w-8 xl:shrink-0";