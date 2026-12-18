"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import CustomerBalanceBadge from "@/components/customer/customer-balance-badge";
import CustomerGroupBadge from "@/components/customer/customer-group-badge";
import PageBreadcrumb from "@/components/template-components/common/PageBreadCrumb";
import DataTable from "@/components/ui/data-table/data-table";
import DataTableEmptyState from "@/components/ui/data-table/data-table-empty-state";
import DataTableBranchSearchToolbar from "@/components/ui/data-table/data-table-branch-search-toolbar";
import DataTableHeader from "@/components/ui/data-table/data-table-header";
import DataTableSelectionCheckbox from "@/components/ui/data-table/data-table-selection-checkbox";
import NumberBadge from "@/components/ui/data-table/number-badge";
import { LineDetailsToggle } from "@/components/ui/line-details";
import {
  ChevronLeft,
  Clock3,
  Loader2,
  ShoppingCart,
  Trash2,
} from "@/lib/icons/lucide";
import {
  useDeleteBasketItemsMutation,
  useFetchAllClientBasketsMutation,
  useFetchBasketItemsMutation,
  useFetchCustomerByTrdrMutation,
} from "@/hooks/queries/useApiMutations";
import type { ICustomerInfo } from "@/lib/interface";
import { normalizeBranchCode } from "@/lib/auth/branches";
import { useAuthStore } from "@/stores/authStore";
import { useCustomerStore } from "@/stores/customerStore";
import { useSessionState } from "@/hooks/useSessionState";
import { useLoadOnChange } from "@/hooks/useLoadOnChange";
import {
  BASKET_BRANCH_OPTIONS,
  DEFAULT_PAGE_SIZE,
  DEFAULT_SEARCH,
  formatLastBasketAction,
  formatPrice,
  getBasketRows,
  isBasketBranchCode,
  type BasketBranchCode,
  type BasketListRow,
} from "@/lib/utils/all-baskets";
import { formatMinutesAgoEl } from "@/lib/utils/date";
import toast from "react-hot-toast";
import BasketLinesPreview from "./basket-lines-preview";

function BasketElapsedTimeBadge({
  value,
  nowMs,
}: {
  value: string;
  nowMs: number;
}) {
  const label = formatMinutesAgoEl(value, nowMs);

  if (!label) return null;

  return (
    <span
      className="inline-flex w-fit items-center gap-1.5 rounded-full bg-gray-100 px-2.5 py-1 text-xs font-bold text-gray-700 ring-1 ring-inset ring-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:ring-gray-700"
      title="Χρόνος από την τελευταία ενέργεια"
    >
      <Clock3 aria-hidden="true" className="size-3.5 shrink-0" />
      {label}
    </span>
  );
}

function BasketCustomerDetails({ row }: { row: BasketListRow }) {
  return (
    <div className="mt-1 space-y-1.5 text-xs font-normal text-gray-500 dark:text-gray-400">
      <div className="flex flex-wrap gap-x-2 gap-y-0.5">
        <span>Κωδικός: {row.CUSTOMER_CODE || "—"}</span>
        <span>ΑΦΜ: {row.AFM || "—"}</span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <CustomerGroupBadge customer={row} />
        <CustomerBalanceBadge balance={row.YPOLOIPO} />
      </div>
    </div>
  );
}

export default function AllBasketsClient() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const setCustomer = useCustomerStore((state) => state.setCustomer);
  const { mutateAsync: fetchAllClientBaskets } =
    useFetchAllClientBasketsMutation();
  const { mutateAsync: fetchBasketItems } = useFetchBasketItemsMutation();
  const { mutateAsync: deleteBasketItems } = useDeleteBasketItemsMutation();
  const { mutateAsync: fetchCustomerByTrdr } = useFetchCustomerByTrdrMutation();

  const [searchInput, setSearchInput] = useSessionState(
    "all-baskets-search-input",
    ""
  );
  const [appliedSearch, setAppliedSearch] = useSessionState(
    "all-baskets-applied-search",
    DEFAULT_SEARCH
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [totalcount, setTotalcount] = useState(0);
  const [rows, setRows] = useState<BasketListRow[]>([]);
  const [loading, setLoading] = useState(true);
  const loggedInBranchCode = normalizeBranchCode(user?.mainBranch);
  const defaultBranchCode = isBasketBranchCode(loggedInBranchCode)
    ? loggedInBranchCode
    : BASKET_BRANCH_OPTIONS[0].code;
  const [selectedBranchOverride, setSelectedBranchCode] =
    useState<BasketBranchCode | null>(null);
  const selectedBranchCode = selectedBranchOverride ?? defaultBranchCode;
  const [deletingSelected, setDeletingSelected] = useState(false);
  const [navigatingTrdr, setNavigatingTrdr] = useState<string | null>(null);
  const [selectedTrdrs, setSelectedTrdrs] = useState<Set<string>>(new Set());
  const [expandedTrdrs, setExpandedTrdrs] = useState<Set<string>>(new Set());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const latestRequest = useRef(0);
  const normalizedSearch = searchInput.trim() || DEFAULT_SEARCH;

  useEffect(() => {
    const intervalId = window.setInterval(() => setNowMs(Date.now()), 60_000);

    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (normalizedSearch === appliedSearch || deletingSelected) return;

    const timeoutId = window.setTimeout(() => {
      setAppliedSearch(normalizedSearch);
      setPage(1);
    }, 300);

    return () => window.clearTimeout(timeoutId);
  }, [appliedSearch, deletingSelected, normalizedSearch, setAppliedSearch]);

  const loadData = useCallback(async () => {
    if (!user) {
      return;
    }

    const request = ++latestRequest.current;
    setLoading(true);

    try {
      const data = await fetchAllClientBaskets({
        search: appliedSearch,
        page,
        pageSize,
        branch: selectedBranchCode,
      });

      if (request !== latestRequest.current) return;

      setRows(getBasketRows(data));
      setSelectedTrdrs(new Set());
      setExpandedTrdrs(new Set());
      setTotalcount(Number(data.totalcount) || 0);
    } catch (err) {
      if (request !== latestRequest.current) return;

      setRows([]);
      setSelectedTrdrs(new Set());
      setTotalcount(0);
      toast.error(
        err instanceof Error
          ? err.message
          : "Αποτυχία φόρτωσης καλαθιών πελατών"
      );
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [
    appliedSearch,
    fetchAllClientBaskets,
    page,
    pageSize,
    selectedBranchCode,
    user,
  ]);

  useLoadOnChange(loadData);

  const handleSearchOrRefresh = useCallback(() => {
    if (normalizedSearch !== appliedSearch) {
      setAppliedSearch(normalizedSearch);
      setPage(1);
      return;
    }

    void loadData();
  }, [appliedSearch, loadData, normalizedSearch, setAppliedSearch]);

  const customerCacheRef = useRef(new Map<string, ICustomerInfo>());
  const customerLookupsRef = useRef(new Map<string, Promise<ICustomerInfo>>());
  const navigationTrdrRef = useRef<string | null>(null);

  const getBasketHref = useCallback(
    (trdr: string) => `/basket?trdr=${encodeURIComponent(trdr)}&from=all-baskets`,
    []
  );

  const resolveCustomer = useCallback(
    (row: BasketListRow) => {
      const normalizedTrdr = String(row.TRDR ?? "").trim();
      const cachedCustomer = customerCacheRef.current.get(normalizedTrdr);

      if (cachedCustomer) {
        return Promise.resolve(cachedCustomer);
      }

      const pendingLookup = customerLookupsRef.current.get(normalizedTrdr);

      if (pendingLookup) {
        return pendingLookup;
      }

      // The complete record is resolved by TRDR server-side - the customer name
      // is only passed as a search hint, never as the match criterion.
      const lookup = fetchCustomerByTrdr({
        trdr: normalizedTrdr,
        name: row.CUSTOMER_NAME?.trim() || undefined,
      })
        .then((customer) => {
          customerCacheRef.current.set(normalizedTrdr, customer);
          return customer;
        })
        .finally(() => {
          customerLookupsRef.current.delete(normalizedTrdr);
        });

      customerLookupsRef.current.set(normalizedTrdr, lookup);

      return lookup;
    },
    [fetchCustomerByTrdr]
  );

  // Warms both the customer record and the basket route while the user is still
  // deciding, so the click itself has nothing left to wait for.
  const handleBasketRowPrefetch = useCallback(
    (row: BasketListRow) => {
      const normalizedTrdr = String(row.TRDR ?? "").trim();

      if (!normalizedTrdr || customerCacheRef.current.has(normalizedTrdr)) {
        return;
      }

      router.prefetch(getBasketHref(normalizedTrdr));
      void resolveCustomer(row).catch(() => {
        // Prefetch failures are silent - the click path reports them.
      });
    },
    [getBasketHref, resolveCustomer, router]
  );

  const handleBasketRowClick = useCallback(
    async (row: BasketListRow) => {
      const normalizedTrdr = String(row.TRDR ?? "").trim();

      if (!normalizedTrdr || deletingSelected) {
        return;
      }

      if (navigationTrdrRef.current === normalizedTrdr) {
        return;
      }

      const basketHref = getBasketHref(normalizedTrdr);
      const cachedCustomer = customerCacheRef.current.get(normalizedTrdr);

      if (cachedCustomer) {
        setCustomer(cachedCustomer);
        router.push(basketHref);
        return;
      }

      navigationTrdrRef.current = normalizedTrdr;
      setNavigatingTrdr(normalizedTrdr);
      router.prefetch(basketHref);

      try {
        const customer = await resolveCustomer(row);

        // A click on another row while this lookup was running wins.
        if (navigationTrdrRef.current !== normalizedTrdr) {
          return;
        }

        setCustomer(customer);
        router.push(basketHref);
      } catch (err) {
        if (navigationTrdrRef.current !== normalizedTrdr) {
          return;
        }

        const message =
          err instanceof Error
            ? err.message
            : "Αποτυχία φόρτωσης στοιχείων πελάτη";
        toast.error(`${message} Το καλάθι ανοίγει χωρίς τα στοιχεία πελάτη.`);

        // The basket itself is keyed by TRDR, so it stays usable even when the
        // customer record could not be resolved.
        router.push(basketHref);
      } finally {
        if (navigationTrdrRef.current === normalizedTrdr) {
          navigationTrdrRef.current = null;
          setNavigatingTrdr(null);
        }
      }
    },
    [
      deletingSelected,
      getBasketHref,
      resolveCustomer,
      router,
      setCustomer,
    ]
  );

  const deleteClientBaskets = useCallback(
    async (basketsToDelete: BasketListRow[]) => {
      const basketResponses = await Promise.all(
        basketsToDelete.map((row) => fetchBasketItems({ trdr: String(row.TRDR).trim() }))
      );
      const basketIds = Array.from(
        new Set(
          basketResponses.flatMap((basket) =>
            basket.rows
              .map((item) => String(item.BASKETID ?? "").trim())
              .filter(Boolean)
          )
        )
      );

      if (basketIds.length === 0) {
        throw new Error("Δεν βρέθηκαν γραμμές καλαθιού για διαγραφή.");
      }

      await deleteBasketItems({
        basketIds,
        tableAction: "USRCUST",
        method: "DELETE",
        s1Key: "1305",
      });

      setSelectedTrdrs(new Set());
      await loadData();
    },
    [deleteBasketItems, fetchBasketItems, loadData]
  );

  const handleDeleteSelectedBaskets = useCallback(async () => {
    if (selectedTrdrs.size === 0 || deletingSelected) {
      return;
    }

    const selectedRows = rows.filter((row) =>
      selectedTrdrs.has(String(row.TRDR).trim())
    );

    if (selectedRows.length === 0) {
      return;
    }

    if (
      !window.confirm(
        `Διαγραφή ${selectedRows.length} επιλεγμένων καλαθιών πελατών;`
      )
    ) {
      return;
    }

    setDeletingSelected(true);

    try {
      await deleteClientBaskets(selectedRows);
      toast.success(
        selectedRows.length === 1
          ? "Το επιλεγμένο καλάθι διαγράφηκε."
          : `Διαγράφηκαν ${selectedRows.length} καλάθια πελατών.`
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Αποτυχία διαγραφής επιλεγμένων καλαθιών";
      toast.error(message);
    } finally {
      setDeletingSelected(false);
    }
  }, [
    deleteClientBaskets,
    deletingSelected,
    rows,
    selectedTrdrs,
  ]);

  const toggleBasketSelection = useCallback((trdr: string) => {
    const normalizedTrdr = String(trdr).trim();

    setSelectedTrdrs((current) => {
      const next = new Set(current);
      if (next.has(normalizedTrdr)) {
        next.delete(normalizedTrdr);
      } else {
        next.add(normalizedTrdr);
      }
      return next;
    });
  }, []);

  const toggleBasketPreview = (trdr: string) => {
    setExpandedTrdrs((current) => {
      const next = new Set(current);
      if (next.has(trdr)) next.delete(trdr);
      else next.add(trdr);
      return next;
    });
  };

  const currentRowTrdrs = useMemo(
    () => rows.map((row) => String(row.TRDR).trim()).filter(Boolean),
    [rows]
  );
  const selectedOnPageCount = currentRowTrdrs.filter((trdr) =>
    selectedTrdrs.has(trdr)
  ).length;
  const allRowsSelected =
    currentRowTrdrs.length > 0 && selectedOnPageCount === currentRowTrdrs.length;
  const someRowsSelected = selectedOnPageCount > 0 && !allRowsSelected;
  const toggleAllBaskets = useCallback(() => {
    setSelectedTrdrs(
      allRowsSelected ? new Set() : new Set(currentRowTrdrs)
    );
  }, [allRowsSelected, currentRowTrdrs]);

  const totalPages = useMemo(() => {
    return Math.max(1, Math.ceil(totalcount / pageSize));
  }, [pageSize, totalcount]);

  const canGoPrevious = page > 1;
  const canGoNext = page < totalPages;
  const isDeleting = deletingSelected;

  return (
    <div className="min-w-0 w-full max-w-full">
      <PageBreadcrumb pageTitle="Καλάθια Πελατών" />

      <DataTable className="mt-4">
        <DataTableHeader
          title="Καλάθια Πελατών"
          description="Αναζήτηση και προβολή όλων των καλαθιών πελατών."
          count={totalcount}
          collapseDescriptionOnMobile
          action={
            <DataTableBranchSearchToolbar
              branchLabel="Κατάστημα"
              branchSelect={(
                <select
                  value={selectedBranchCode}
                  onChange={(event) => {
                    const nextBranchCode = normalizeBranchCode(event.target.value);

                    if (!isBasketBranchCode(nextBranchCode)) {
                      return;
                    }

                    setSelectedBranchCode(nextBranchCode);
                    setPage(1);
                  }}
                  disabled={loading || isDeleting}
                  className="min-w-0 flex-1 border-0 bg-transparent text-xs font-semibold text-gray-700 outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60 lg:min-w-[140px] lg:flex-none dark:text-gray-200"
                >
                  {BASKET_BRANCH_OPTIONS.map((branch) => (
                    <option key={branch.code} value={branch.code}>
                      {branch.label}
                    </option>
                  ))}
                </select>
              )}
              menuItems={(
                <button
                  type="button"
                  onClick={() => void handleDeleteSelectedBaskets()}
                  disabled={selectedOnPageCount === 0 || isDeleting || loading}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-3 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:border-gray-200 disabled:text-gray-300 dark:border-red-500/30 dark:bg-gray-900 dark:text-red-400 dark:hover:bg-red-500/10 dark:disabled:border-gray-700 dark:disabled:text-gray-600"
                >
                  {deletingSelected ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                  Διαγραφή επιλεγμένων
                  {selectedOnPageCount > 0 ? ` (${selectedOnPageCount})` : ""}
                </button>
              )}
              desktopPrefix={(
                <button
                  type="button"
                  onClick={() => void handleDeleteSelectedBaskets()}
                  disabled={selectedOnPageCount === 0 || isDeleting || loading}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-3 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:border-gray-200 disabled:text-gray-300 dark:border-red-500/30 dark:bg-gray-900 dark:text-red-400 dark:hover:bg-red-500/10 dark:disabled:border-gray-700 dark:disabled:text-gray-600"
                >
                  {deletingSelected ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                  Διαγραφή επιλεγμένων
                  {selectedOnPageCount > 0 ? ` (${selectedOnPageCount})` : ""}
                </button>
              )}
              searchBarProps={{
                value: searchInput,
                onChange: setSearchInput,
                onRefresh: handleSearchOrRefresh,
                isRefreshing: loading,
                refreshDisabled: loading || isDeleting,
                placeholder: "Όνομα, κωδικός πελάτη, ομάδα ή ΑΦΜ…",
              }}
            />
          }
        />

        {loading ? (
          <div className="flex items-center justify-center px-5 py-16 text-gray-500 dark:text-gray-400">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Φόρτωση καλαθιών...
          </div>
        ) : rows.length === 0 ? (
          <DataTableEmptyState
            icon={<ShoppingCart className="h-7 w-7" />}
            title="Δεν βρέθηκαν καλάθια"
            description="Δεν βρέθηκαν καλάθια για τα τρέχοντα κριτήρια αναζήτησης."
          />
        ) : (
          <>
            <ul className="flex flex-col gap-3 p-4 lg:hidden">
              {rows.map((row) => {
                const trdr = String(row.TRDR).trim();
                const isSelected = selectedTrdrs.has(trdr);
                const expanded = expandedTrdrs.has(trdr);
                const detailsId = `basket-lines-mobile-${trdr}`;
                return (
                  <li key={row.TRDR} className="overflow-hidden rounded-xl border border-gray-200 shadow-theme-xs transition hover:border-brand-300 focus-within:ring-2 focus-within:ring-brand-500/30 dark:border-gray-800">
                    <article
                      role="link"
                      tabIndex={0}
                      onClick={() => void handleBasketRowClick(row)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          void handleBasketRowClick(row);
                        }
                      }}
                      className={`bg-white p-4 transition dark:bg-gray-900 ${
                        navigatingTrdr === trdr ? "opacity-60" : ""
                      }`}
                    >
                      <div
                        className="mb-3 flex items-start gap-3"
                        onClick={(event) => event.stopPropagation()}
                        onKeyDown={(event) => event.stopPropagation()}
                      >
                        <DataTableSelectionCheckbox
                          ariaLabel={`Επιλογή καλαθιού πελάτη ${row.CUSTOMER_NAME || row.TRDR}`}
                          checked={isSelected}
                          onCheckedChange={() => toggleBasketSelection(row.TRDR)}
                          disabled={isDeleting}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-gray-900 dark:text-white">
                            {row.CUSTOMER_NAME || "—"}
                          </p>
                          <BasketCustomerDetails row={row} />
                        </div>
                        <LineDetailsToggle
                          expanded={expanded}
                          controls={detailsId}
                          label={`ειδών καλαθιού ${row.CUSTOMER_NAME || trdr}`}
                          onToggle={() => toggleBasketPreview(trdr)}
                        />
                      </div>
                      <p className="mt-2 border-t border-gray-100 pt-3 text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400">
                        <span className="mb-1.5 block font-semibold uppercase tracking-wide text-gray-400">
                          Τελευταία ενέργεια
                        </span>
                        <span className="flex flex-col items-start gap-1.5">
                          <BasketElapsedTimeBadge
                            value={row.MAX_ORA || row.MAXDATE}
                            nowMs={nowMs}
                          />
                          <span className="tabular-nums">
                            {formatLastBasketAction(row.MAX_ORA || row.MAXDATE)}
                          </span>
                        </span>
                      </p>
                      <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-gray-100 pt-3 text-center dark:border-gray-800">
                        <div>
                          <dt className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                            Γραμμές
                          </dt>
                          <dd className="mt-1">
                            <NumberBadge value={row.BASKETROWS || "0"} className="min-w-0 w-full" />
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                            Τεμάχια
                          </dt>
                          <dd className="mt-1">
                            <NumberBadge
                              value={row.TOT_QTY || "0"}
                              variant="brand"
                              className="min-w-0 w-full"
                            />
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                            Σύνολο
                          </dt>
                          <dd className="mt-1 text-sm font-semibold tabular-nums text-gray-800 dark:text-gray-100">
                            {formatPrice(row.TOTAL_VALUE)}
                          </dd>
                        </div>
                      </dl>
                    </article>
                    {expanded && (
                      <BasketLinesPreview id={detailsId} trdr={trdr} branch={selectedBranchCode} username={user?.username} />
                    )}
                  </li>
                );
              })}
            </ul>
            <div className="hidden max-w-full overflow-x-auto overscroll-x-contain lg:block">
            <table className="w-full min-w-[36rem] table-fixed divide-y divide-gray-100 dark:divide-gray-800">
              <colgroup>
                <col className="w-16" />
                <col />
                <col className="w-[24%]" />
                <col className="w-[10%]" />
                <col className="w-[10%]" />
                <col className="w-[12%]" />
              </colgroup>
              <thead className="sticky top-0 z-10 bg-gray-50 dark:bg-gray-950">
                <tr>
                  <th className="py-3 pl-1 text-left">
                    <DataTableSelectionCheckbox
                      ariaLabel="Επιλογή όλων των καλαθιών της σελίδας"
                      checked={allRowsSelected}
                      indeterminate={someRowsSelected}
                      onCheckedChange={toggleAllBaskets}
                      disabled={isDeleting}
                    />
                  </th>
                  <th className="py-3 pr-2 pl-1 text-left text-xs font-semibold uppercase tracking-[0.08em] text-gray-500">
                    Πελάτης
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-gray-500">
                    Τελευταια ενέργεια
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-[0.08em] text-gray-500">
                    Γραμμές
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-[0.08em] text-gray-500">
                    Τεμάχια
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-[0.08em] text-gray-500">
                    Σύνολο
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {rows.map((row) => {
                  const trdr = String(row.TRDR).trim();
                  const expanded = expandedTrdrs.has(trdr);
                  const detailsId = `basket-lines-desktop-${trdr}`;
                  return (
                    <Fragment key={row.TRDR}>
                      <tr
                        role="link"
                        tabIndex={0}
                        aria-busy={navigatingTrdr === String(row.TRDR).trim()}
                        onClick={() => void handleBasketRowClick(row)}
                        onMouseEnter={() => handleBasketRowPrefetch(row)}
                        onFocus={() => handleBasketRowPrefetch(row)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            void handleBasketRowClick(row);
                          }
                        }}
                        className={`cursor-pointer transition hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 dark:hover:bg-white/[0.04] ${
                          navigatingTrdr === String(row.TRDR).trim() ? "opacity-60" : ""
                        }`}
                      >
                        <td
                          className="py-3 pl-1"
                          onClick={(event) => event.stopPropagation()}
                          onKeyDown={(event) => event.stopPropagation()}
                        >
                          <div className="flex items-center gap-1">
                            <DataTableSelectionCheckbox
                              ariaLabel={`Επιλογή καλαθιού πελάτη ${row.CUSTOMER_NAME || row.TRDR}`}
                              checked={selectedTrdrs.has(trdr)}
                              onCheckedChange={() => toggleBasketSelection(row.TRDR)}
                              disabled={isDeleting}
                            />
                            <LineDetailsToggle
                              expanded={expanded}
                              controls={detailsId}
                              label={`ειδών καλαθιού ${row.CUSTOMER_NAME || trdr}`}
                              onToggle={() => toggleBasketPreview(trdr)}
                            />
                          </div>
                        </td>
                        <td className="break-words py-3 pr-2 pl-1 text-sm font-medium text-gray-800 dark:text-white/90">
                          <p>{row.CUSTOMER_NAME || "—"}</p>
                          <BasketCustomerDetails row={row} />
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                          <div className="flex flex-col items-start gap-1.5">
                            <BasketElapsedTimeBadge
                              value={row.MAX_ORA || row.MAXDATE}
                              nowMs={nowMs}
                            />
                            <span className="whitespace-nowrap tabular-nums">
                              {formatLastBasketAction(row.MAX_ORA || row.MAXDATE)}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right text-sm text-gray-600 dark:text-gray-300">
                          <NumberBadge
                            value={row.BASKETROWS || "0"}
                            className="min-w-[64px]"
                          />
                        </td>
                        <td className="px-4 py-3 text-right text-sm text-gray-600 dark:text-gray-300">
                          <NumberBadge
                            value={row.TOT_QTY || "0"}
                            variant="brand"
                            className="min-w-[64px]"
                          />
                        </td>
                        <td className="px-4 py-3 text-right text-sm font-medium text-gray-700 dark:text-gray-200">
                          {formatPrice(row.TOTAL_VALUE)}
                        </td>
                      </tr>
                      {expanded && (
                        <tr className="border-t-0">
                          <td colSpan={6} className="p-0">
                            <BasketLinesPreview id={detailsId} trdr={trdr} branch={selectedBranchCode} username={user?.username} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
            </div>
          </>
        )}
      </DataTable>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Σελίδα {page} από {totalPages} · Σύνολο {totalcount}
        </p>

        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
            Ανά Σελίδα
            <select
              value={pageSize}
              onChange={(event) => {
                setPageSize(Number(event.target.value));
                setPage(1);
              }}
              className="border-0 bg-transparent text-sm font-medium text-gray-700 outline-none focus:ring-0 dark:text-gray-200"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </label>
          
          <button
            type="button"
            disabled={!canGoPrevious}
            onClick={() => setPage((prev) => Math.max(1, prev - 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-600 transition hover:border-brand-500 hover:text-brand-600 disabled:opacity-40 dark:border-gray-700 dark:text-gray-300"
          >
            <ChevronLeft className="h-4 w-4" />
            Προηγούμενη
          </button>

          <button
            type="button"
            disabled={!canGoNext}
            onClick={() => setPage((prev) => prev + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-600 transition hover:border-brand-500 hover:text-brand-600 disabled:opacity-40 dark:border-gray-700 dark:text-gray-300"
          >
            Επόμενη
            <ChevronLeft className="h-4 w-4 rotate-180" />
          </button>
        </div>
      </div>
    </div>
  );
}
