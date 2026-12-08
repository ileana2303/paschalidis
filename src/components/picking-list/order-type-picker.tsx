import { Layers2 } from "@/lib/icons/lucide";
import {
  PICKING_ORDER_TYPE_OPTIONS,
  PICKING_OTHER_ORDER_TYPE_OPTION,
  type PickingOrderType,
  type PickingOrderTypeFilter,
} from "@/lib/picking-list";

type OrderTypePickerProps = {
  selectedType: PickingOrderTypeFilter;
  counts: Readonly<Record<PickingOrderType, number>>;
  onSelect: (type: PickingOrderTypeFilter) => void;
};

export default function OrderTypePicker({
  selectedType,
  counts,
  onSelect,
}: OrderTypePickerProps) {
  const otherCount = counts.OTHER;
  const options = otherCount > 0 || selectedType === "OTHER"
    ? [...PICKING_ORDER_TYPE_OPTIONS, PICKING_OTHER_ORDER_TYPE_OPTION]
    : PICKING_ORDER_TYPE_OPTIONS;
  const totalCount = Object.values(counts).reduce(
    (total, count) => total + count,
    0
  );

  return (
    <OrderTypeFilterPicker
      selectedType={selectedType === "ALL" ? null : selectedType}
      options={options.map((option) => ({
        ...option,
        count: counts[option.value],
      }))}
      totalCount={totalCount}
      onSelect={(type) => onSelect(type ?? "ALL")}
    />
  );
}

type FilterOption<T extends string> = {
  value: T;
  label: string;
  tone: string;
  selectedTone: string;
  count: number;
};

export function OrderTypeFilterPicker<T extends string>({
  selectedType,
  options,
  totalCount,
  onSelect,
  title = "Τύπος παραγγελίας",
  description = "Φιλτράρετε τις παραγγελίες ανά τύπο παραγγελίας.",
}: {
  selectedType: T | null;
  options: readonly FilterOption<T>[];
  totalCount: number;
  onSelect: (type: T | null) => void;
  title?: string;
  description?: string;
}) {
  const allSelected = selectedType === null;

  const allOptions: { value: T | "ALL"; label: string; count: number }[] = [
    { value: "ALL", label: "Όλες", count: totalCount },
    ...options.map((option) => ({
      value: option.value,
      label: option.label,
      count: option.count,
    })),
  ];
  const selectedValue = selectedType ?? "ALL";

  return (
    <section className="border-b border-gray-100 bg-gray-50/60 px-3 py-2.5 sm:px-5 sm:py-4 dark:border-gray-800 dark:bg-white/[0.015]">
      <div className="mb-2 hidden lg:mb-3 lg:block">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-white">
          <Layers2 aria-hidden="true" className="size-4 shrink-0 text-brand-500" />
          {title}
        </h3>
        <p className="mt-1 text-xs leading-5 text-gray-500 dark:text-gray-400">
          {description}
        </p>
      </div>

      <label className="flex h-10 w-full items-center gap-2 rounded-xl border border-gray-300 bg-white px-3 text-xs font-semibold text-gray-500 lg:hidden dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
        <span className="shrink-0">{title}</span>
        <select
          value={selectedValue}
          onChange={(event) => {
            const value = event.target.value;
            onSelect(value === "ALL" ? null : (value as T));
          }}
          className="min-w-0 flex-1 border-0 bg-transparent text-xs font-semibold text-gray-700 outline-none focus:ring-0 dark:text-gray-200"
        >
          {allOptions.map((option) => (
            <option key={String(option.value)} value={option.value}>
              {option.label} ({option.count})
            </option>
          ))}
        </select>
      </label>

      <div
        role="radiogroup"
        aria-label={title}
        className="hidden flex-wrap gap-2 lg:flex"
      >
        <button
          type="button"
          role="radio"
          aria-checked={allSelected}
          onClick={() => onSelect(null)}
          className={[
            "inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset transition",
            allSelected
              ? "bg-gray-900 text-white ring-gray-900 shadow-theme-xs dark:bg-white dark:text-gray-900 dark:ring-white"
              : "bg-white text-gray-600 ring-gray-300 hover:bg-gray-100 hover:text-gray-900 dark:bg-gray-900 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-gray-800 dark:hover:text-white",
          ].join(" ")}
        >
          Όλες
          <span className={allSelected ? "text-white/75 dark:text-gray-600" : "text-gray-400"}>
            {totalCount}
          </span>
        </button>

        {options.map((option) => {
          const selected = selectedType === option.value;

          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onSelect(option.value)}
              className={[
                "inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset transition",
                selected ? option.selectedTone : option.tone,
              ].join(" ")}
            >
              {option.label}
              <span className={selected ? "text-white/75" : "opacity-65"}>
                {option.count}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
