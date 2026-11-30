// Shared widths for tables that show item codes, descriptions, and four stock values.
export const stockTableLayout = {
    table: "[--stock-code-width:15rem] @xl:[--stock-code-width:16rem]",
    code: "w-[var(--stock-code-width)]",
    item: "w-44 @xl:w-52",
    availability: "w-76 @xl:w-80",
    availabilityGrid: "grid grid-cols-4 gap-1.5",
    availabilityLabel: "flex min-h-6 items-center justify-center text-[10px] font-medium leading-3 [overflow-wrap:anywhere]",
};
