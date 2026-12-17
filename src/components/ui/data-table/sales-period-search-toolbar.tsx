"use client";

import type { ComponentProps } from "react";
import DataTablePeriodSearchToolbar from "@/components/ui/data-table/data-table-period-search-toolbar";
import {
  formatDaysLabel,
  SALES_PERIOD_DAY_OPTIONS,
} from "@/lib/utils/stock-feedback";

type BaseToolbarProps = ComponentProps<typeof DataTablePeriodSearchToolbar>;

export type SalesPeriodSearchToolbarProps = Omit<
  BaseToolbarProps,
  "dayOptions" | "formatDayLabel" | "periodWithCalendar"
> & {
  dayOptions?: readonly number[];
  formatDayLabel?: (days: number) => string;
};

/**
 * Sales period control: 2×2 presets + calendar (shared stock-feedback / company-stock behaviour).
 */
export default function SalesPeriodSearchToolbar({
  dayOptions = SALES_PERIOD_DAY_OPTIONS,
  formatDayLabel: formatDayLabelProp = formatDaysLabel,
  ...props
}: SalesPeriodSearchToolbarProps) {
  return (
    <DataTablePeriodSearchToolbar
      {...props}
      dayOptions={dayOptions}
      formatDayLabel={formatDayLabelProp}
      periodWithCalendar
    />
  );
}