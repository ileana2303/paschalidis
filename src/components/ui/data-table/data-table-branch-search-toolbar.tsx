"use client";

import type { ReactNode } from "react";
import type { ComponentProps } from "react";
import DataTableMobileToolsMenu from "@/components/ui/data-table/data-table-mobile-tools-menu";
import DataTableSearchBar from "@/components/ui/data-table/data-table-search-bar";

type SearchBarProps = ComponentProps<typeof DataTableSearchBar>;

type DataTableBranchSearchToolbarProps = {
  branchLabel: ReactNode;
  branchSelect: ReactNode;
  menuItems?: ReactNode;
  menuAriaLabel?: string;
  searchBarProps: SearchBarProps;
  /** Extra controls shown inline on desktop only (e.g. delete button). */
  desktopPrefix?: ReactNode;
};

export default function DataTableBranchSearchToolbar({
  branchLabel,
  branchSelect,
  menuItems,
  menuAriaLabel = "Φίλτρα και ενέργειες",
  searchBarProps,
  desktopPrefix,
}: DataTableBranchSearchToolbarProps) {
  const branchField = (
    <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border border-gray-300 bg-white px-3 text-xs font-semibold uppercase tracking-wide text-gray-500 lg:flex-none dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
      {branchLabel}
      {branchSelect}
    </label>
  );

  const hasMenu = menuItems != null;

  return (
    <>
      <div className="flex w-full flex-col gap-2 lg:hidden">
        <DataTableSearchBar compact {...searchBarProps} />
        <div className="flex gap-2">
          {branchField}
          {hasMenu ? (
            <DataTableMobileToolsMenu ariaLabel={menuAriaLabel}>
              {menuItems}
            </DataTableMobileToolsMenu>
          ) : null}
        </div>
      </div>

      <div className="hidden w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center lg:flex lg:justify-end">
        {desktopPrefix}
        {branchField}
        <DataTableSearchBar {...searchBarProps} className="w-full sm:min-w-[16rem] sm:flex-1 lg:max-w-sm" />
      </div>
    </>
  );
}