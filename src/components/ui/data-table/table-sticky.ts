/**
 * Horizontal column pinning for wide scrollable tables.
 * Below `xl`, columns scroll normally so middle fields stay readable on phones/tablets.
 *
 * Pattern: `sticky top-0 left-auto xl:left-0` (headers with vertical + horizontal pin)
 *          `xl:sticky xl:left-0 xl:z-10` (body cells)
 *          Edge borders/shadows only at `xl:` (see stock-feedback / suffix tables).
 */

export const TABLE_PIN_LEFT_HEADER =
    "sticky top-0 z-30 left-auto xl:left-0";

export const TABLE_PIN_RIGHT_HEADER =
    "sticky top-0 z-30 right-auto xl:right-0";

export const TABLE_PIN_LEFT_BODY = "xl:sticky xl:left-0 xl:z-10";

export const TABLE_PIN_RIGHT_BODY = "xl:sticky xl:right-0 xl:z-10";

export const TABLE_PIN_LEFT_SHADOW =
    "xl:border-r xl:border-gray-200 xl:shadow-[8px_0_12px_-12px_rgba(16,24,40,0.45)] dark:xl:border-gray-700";

export const TABLE_PIN_RIGHT_SHADOW =
    "xl:border-l xl:border-gray-200 xl:shadow-[-8px_0_12px_-12px_rgba(16,24,40,0.45)] dark:xl:border-gray-700";