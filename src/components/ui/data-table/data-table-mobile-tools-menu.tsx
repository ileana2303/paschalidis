"use client";

import type { ReactNode } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { SlidersHorizontal, X } from "@/lib/icons/lucide";

interface DataTableMobileToolsMenuProps {
  children: ReactNode;
  label?: string;
  ariaLabel?: string;
}

export default function DataTableMobileToolsMenu({
  children,
  label = "Ενέργειες",
  ariaLabel = "Φίλτρα και ενέργειες",
}: DataTableMobileToolsMenuProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [open]);

  return (
    <div ref={rootRef} className="relative shrink-0 lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={ariaLabel}
        className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3 text-xs font-semibold text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
      >
        {open ? (
          <X className="h-4 w-4" aria-hidden="true" />
        ) : (
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
        )}
        <span>{label}</span>
      </button>

      {open ? (
        <div
          id={panelId}
          className="absolute right-0 top-[calc(100%+0.5rem)] z-30 w-[min(20rem,calc(100vw-2rem))] rounded-xl border border-gray-200 bg-white p-3 shadow-theme-lg dark:border-gray-700 dark:bg-gray-900"
        >
          <div className="flex max-h-[min(70dvh,24rem)] flex-col gap-2 overflow-y-auto">
            {children}
          </div>
        </div>
      ) : null}
    </div>
  );
}