"use client";

import { useCallback, useId, useState } from "react";
import SalesPeriodDayPicker from "@/components/ui/date-picker/sales-period-day-picker";
import { Dropdown } from "@/components/ui/dropdown/Dropdown";
import { ChevronDown } from "@/lib/icons/lucide";

type DataTablePeriodPickerProps = {
  /** `null` = no period chosen yet. */
  days: number | null;
  dayOptions: readonly number[];
  formatDayLabel: (days: number) => string;
  onDaysChange: (days: number) => void;
  disabled?: boolean;
  ariaLabel?: string;
  selectClassName?: string;
  /** Button text while no period is chosen. */
  placeholder?: string;
};

export default function DataTablePeriodPicker({
  days,
  dayOptions,
  formatDayLabel,
  onDaysChange,
  disabled = false,
  ariaLabel = "Ημέρες δεδομένων πωλήσεων",
  selectClassName = "",
  placeholder = "Επιλέξτε περίοδο",
}: DataTablePeriodPickerProps) {
  const [open, setOpen] = useState(false);
  const listboxId = useId();
  const presetValues = new Set<number>(dayOptions);

  const close = useCallback(() => setOpen(false), []);

  const handleDaysChange = useCallback(
    (nextDays: number) => {
      onDaysChange(nextDays);
      close();
    },
    [close, onDaysChange]
  );

  return (
    <div className="relative min-w-0">
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={() => {
          if (!disabled) {
            setOpen((wasOpen) => !wasOpen);
          }
        }}
        className={`dropdown-toggle inline-flex min-w-0 max-w-full cursor-pointer items-center gap-1 border-0 bg-transparent font-semibold normal-case text-gray-700 outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-60 dark:text-gray-200 ${selectClassName}`}
      >
        <span className="truncate">
          {days == null ? placeholder : formatDayLabel(days)}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`h-3.5 w-3.5 shrink-0 opacity-60 transition ${open ? "rotate-180" : ""}`}
        />
      </button>

      <Dropdown
        isOpen={open}
        onClose={close}
        mobileViewportPanel
        className="w-[min(100vw-1.5rem,20.5rem)] p-0 lg:w-[20.5rem]"
      >
        <div id={listboxId} role="dialog" aria-label={ariaLabel} className="p-2">
          <div className="grid grid-cols-2 gap-1.5">
            {dayOptions.map((option) => {
              const selected = days != null && days === option && presetValues.has(days);

              return (
                <button
                  key={option}
                  type="button"
                  className={`rounded-lg px-2 py-2 text-center text-xs font-semibold transition ${
                    selected
                      ? "bg-brand-500 text-white shadow-sm"
                      : "bg-gray-50 text-gray-700 hover:bg-gray-100 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
                  }`}
                  onClick={() => handleDaysChange(option)}
                >
                  {formatDayLabel(option)}
                </button>
              );
            })}
          </div>

          <div className="mt-2 border-t border-gray-100 pt-2 dark:border-gray-800">
            <p className="px-1 pb-2 text-[10px] font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">
              Ή επιλέξτε ημερομηνία
            </p>
            <SalesPeriodDayPicker
              days={days}
              onDaysChange={handleDaysChange}
            />
          </div>
        </div>
      </Dropdown>
    </div>
  );
}