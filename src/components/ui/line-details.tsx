import { ChevronDown } from "@/lib/icons/lucide";

export const LINE_DETAILS_GRID =
  "grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-x-3 sm:grid-cols-[1.75rem_minmax(8rem,12rem)_4.75rem_minmax(8rem,13rem)_minmax(0,1fr)]";

export const LINE_DETAILS_HEADER =
  "border-y border-gray-200 bg-gray-50 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-400";

export function LineDetailsToggle({
  expanded,
  controls,
  label,
  onToggle,
}: {
  expanded: boolean;
  controls: string;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={expanded}
      aria-controls={expanded ? controls : undefined}
      aria-label={`${expanded ? "Σύμπτυξη" : "Ανάπτυξη"} ${label}`}
      className={[
        "inline-flex size-9 shrink-0 items-center justify-center rounded-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30",
        expanded
          ? "bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300"
          : "text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800 dark:hover:text-gray-300",
      ].join(" ")}
    >
      <ChevronDown
        aria-hidden="true"
        strokeWidth={2.25}
        className={`size-5 transition-transform ${expanded ? "rotate-180" : ""}`}
      />
    </button>
  );
}
