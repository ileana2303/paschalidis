"use client";

import { useEffect, useMemo, useState } from "react";
import { DayPicker } from "react-day-picker";
import { el } from "react-day-picker/locale";
import {
  getAthensCalendarDayDifference,
  getAthensDateDaysAgo,
  salesPeriodDaysFromAthensDate,
} from "@/lib/utils/date";

type SalesPeriodDayPickerProps = {
  /** `null` = no period chosen yet (nothing highlighted, calendar opens on today). */
  days: number | null;
  onDaysChange: (days: number) => void;
  onDateSelect?: () => void;
};

const MAX_SALES_PERIOD_DAYS = 31;

function isSalesPeriodDateSelectable(date: Date) {
  const diff = getAthensCalendarDayDifference(date);
  return diff >= 0 && diff <= MAX_SALES_PERIOD_DAYS;
}

export default function SalesPeriodDayPicker({
  days,
  onDaysChange,
  onDateSelect,
}: SalesPeriodDayPickerProps) {
  const selected = useMemo(
    () => (days == null ? undefined : getAthensDateDaysAgo(days)),
    [days]
  );
  const [month, setMonth] = useState<Date>(() => selected ?? new Date());

  useEffect(() => {
    if (selected) setMonth(selected);
  }, [selected]);

  return (
    <DayPicker
      mode="single"
      locale={el}
      captionLayout="dropdown"
      navLayout="after"
      month={month}
      onMonthChange={setMonth}
      endMonth={new Date()}
      showOutsideDays
      fixedWeeks
      selected={selected}
      onSelect={(date) => {
        if (!date || !isSalesPeriodDateSelectable(date)) {
          return;
        }

        onDaysChange(salesPeriodDaysFromAthensDate(date));
        onDateSelect?.();
      }}
      disabled={(date) => !isSalesPeriodDateSelectable(date)}
      className="sales-period-day-picker"
    />
  );
}