import type { BasketHistoryRow } from "@/lib/basket-history";

type BasketHistoryCustomerBlockProps = {
  row: Pick<BasketHistoryRow, "CUSTOMER_NAME">;
  className?: string;
};

export default function BasketHistoryCustomerBlock({
  row,
  className = "",
}: BasketHistoryCustomerBlockProps) {
  const name = row.CUSTOMER_NAME.trim();
  if (!name) {
    return null;
  }

  return (
    <div
      className={[
        "min-w-0 w-fit max-w-full rounded-lg border border-brand-100 bg-brand-50/50 px-2.5 py-2 dark:border-brand-500/20 dark:bg-brand-500/5",
        className,
      ].join(" ")}
    >
      <p className="text-sm font-semibold text-gray-900 dark:text-white">{name}</p>
    </div>
  );
}