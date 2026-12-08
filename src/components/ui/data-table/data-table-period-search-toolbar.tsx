"use client";

import type { ComponentProps } from "react";
import DataTableSearchBar from "@/components/ui/data-table/data-table-search-bar";

type SearchBarProps = ComponentProps<typeof DataTableSearchBar>;

type DataTablePeriodSearchToolbarProps = {
  periodLabel?: string;
  periodAriaLabel?: string;
  days: number;
  dayOptions: readonly number[];
  formatDayLabel: (days: number) => string;
  onDaysChange: (days: number) => void;
  periodDisabled?: boolean;
  searchBarProps: SearchBarProps;
};

const periodLabelClass =
  "flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-2.5 text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300 max-lg:max-w-[8.5rem] lg:gap-2 lg:px-3 lg:text-xs";
const periodSelectClass =
  "min-w-0 max-w-full border-0 bg-transparent text-[11px] font-semibold normal-case text-gray-700 outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60 lg:min-w-[110px] lg:text-xs dark:text-gray-200";

export default function DataTablePeriodSearchToolbar({
  periodLabel = "Περίοδος",
  periodAriaLabel = "Ημέρες δεδομένων πωλήσεων",
  days,
  dayOptions,
  formatDayLabel,
  onDaysChange,
  periodDisabled = false,
  searchBarProps,
}: DataTablePeriodSearchToolbarProps) {
  const periodField = (
    <label className={periodLabelClass}>
      <span className="shrink-0 max-lg:sr-only">{periodLabel}</span>
      <span className="hidden shrink-0 max-lg:inline" aria-hidden="true">
        Ημ.
      </span>
      <select
        value={days}
        onChange={(event) => onDaysChange(Number(event.target.value))}
        disabled={periodDisabled}
        aria-label={periodAriaLabel}
        className={periodSelectClass}
      >
        {dayOptions.map((option) => (
          <option key={option} value={option}>
            {formatDayLabel(option)}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <>
      <div className="flex w-full min-w-0 items-center gap-2 lg:hidden">
        {periodField}
        <DataTableSearchBar compact {...searchBarProps} className="min-w-0 flex-1" />
      </div>

      <div className="hidden w-full flex-col gap-2 lg:flex lg:w-auto lg:flex-row lg:items-center">
        <label className="flex h-10 items-center gap-2 rounded-xl border border-gray-300 bg-white px-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
          {periodLabel}:
          <select
            value={days}
            onChange={(event) => onDaysChange(Number(event.target.value))}
            disabled={periodDisabled}
            aria-label={periodAriaLabel}
            className="min-w-[110px] border-0 bg-transparent text-xs font-semibold text-gray-700 outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60 dark:text-gray-200"
          >
            {dayOptions.map((option) => (
              <option key={option} value={option}>
                {formatDayLabel(option)}
              </option>
            ))}
          </select>
        </label>
        <DataTableSearchBar {...searchBarProps} />
      </div>
    </>
  );
}