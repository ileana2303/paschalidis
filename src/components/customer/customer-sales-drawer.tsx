"use client";

import { FormEvent, Fragment, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import CustomerDrawer from "@/components/customer/customer-drawer";
import DataTableEmptyState from "@/components/ui/data-table/data-table-empty-state";
import { Table, TableBody, TableHeader, TableRow } from "@/components/ui/table";
import { useFetchCustomerSalesMutation } from "@/hooks/queries/useApiMutations";
import {
    AlertCircle,
    ArrowDown,
    ArrowUp,
    ChartColumn,
    Layers2,
    Loader2,
} from "@/lib/icons/lucide";
import type { CustomerSalesRow, ICustomerInfo } from "@/lib/interface";
import {
    formatS1Amount,
    formatS1Date,
    formatS1Quantity,
    parseS1Date,
    toS1Number,
} from "@/lib/customers/s1-values";
import { useCustomerStore } from "@/stores/customerStore";
import { getSearchPartsHref } from "@/lib/utils/search-parts-navigation";

interface CustomerSalesDrawerProps {
    customer: ICustomerInfo;
    onClose: () => void;
}

const MIN_DAYS = 1;
const MAX_DAYS = 720;
const DEFAULT_DAYS = 90;
const DAY_PRESETS = [30, 90, 180, 365, 720] as const;
const CUSTOM_DAYS_DEBOUNCE_MS = 700;

type ColumnKey =
    | "TRNDATE"
    | "ITEM_CODE"
    | "ITEM_DESCR"
    | "GROUP_CODE"
    | "ZB2B_CODE"
    | "MAGAZI"
    | "QTY"
    | "PRICE"
    | "VALUE";

type SortKind = "date" | "number" | "text";

const COLUMNS: { key: ColumnKey; label: string; kind: SortKind }[] = [
    { key: "TRNDATE", label: "Ημερομηνία", kind: "date" },
    { key: "ITEM_CODE", label: "Κωδικός", kind: "text" },
    { key: "ITEM_DESCR", label: "Περιγραφή", kind: "text" },
    { key: "GROUP_CODE", label: "Ομάδα", kind: "text" },
    { key: "ZB2B_CODE", label: "B2B", kind: "text" },
    { key: "MAGAZI", label: "Κατάστημα", kind: "text" },
    { key: "QTY", label: "Ποσότητα", kind: "number" },
    { key: "PRICE", label: "Τιμή", kind: "number" },
    { key: "VALUE", label: "Αξία", kind: "number" },
];

const COLUMN_COUNT = COLUMNS.length;

const HEADER_CELL =
    "border-b border-gray-200 bg-gray-50 px-3 py-3 text-[10px] font-semibold uppercase tracking-wide text-gray-500 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-400";
const BODY_CELL =
    "max-w-80 truncate border-b border-gray-100 px-3 py-2.5 text-xs text-gray-700 dark:border-gray-800 dark:text-gray-200";

type SortState = { key: ColumnKey; direction: "asc" | "desc" };

function clampDays(value: number) {
    if (!Number.isFinite(value)) return DEFAULT_DAYS;
    return Math.min(MAX_DAYS, Math.max(MIN_DAYS, Math.round(value)));
}

function formatDaysLabel(days: number) {
    if (days === 365) return "1 έτος";
    if (days === 720) return "2 έτη";
    return days === 1 ? "1 ημέρα" : `${days} ημέρες`;
}

function compareRows(left: CustomerSalesRow, right: CustomerSalesRow, column: (typeof COLUMNS)[number]) {
    if (column.kind === "number") {
        return toS1Number(left[column.key]) - toS1Number(right[column.key]);
    }
    if (column.kind === "date") {
        return (parseS1Date(left[column.key])?.getTime() ?? 0) - (parseS1Date(right[column.key])?.getTime() ?? 0);
    }
    return String(left[column.key] ?? "").localeCompare(String(right[column.key] ?? ""), "el", {
        numeric: true,
    });
}

function cellText(row: CustomerSalesRow, key: ColumnKey) {
    switch (key) {
        case "TRNDATE":
            return formatS1Date(row.TRNDATE);
        case "QTY":
            return formatS1Quantity(row.QTY);
        case "PRICE":
        case "VALUE":
            return formatS1Amount(row[key]);
        case "MAGAZI":
            // S1 cuts the store name at 12 characters, which can leave a stray "\".
            return String(row.MAGAZI ?? "").replace(/\\+$/, "").trim();
        default:
            return String(row[key] ?? "").trim();
    }
}

function summarize(rows: CustomerSalesRow[]) {
    return rows.reduce(
        (totals, row) => ({
            qty: totals.qty + toS1Number(row.QTY),
            value: totals.value + toS1Number(row.VALUE),
            lines: totals.lines + 1,
        }),
        { qty: 0, value: 0, lines: 0 }
    );
}

export default function CustomerSalesDrawer({ customer, onClose }: CustomerSalesDrawerProps) {
    const router = useRouter();
    const setCustomer = useCustomerStore((state) => state.setCustomer);
    const sales = useFetchCustomerSalesMutation();
    const [days, setDays] = useState(DEFAULT_DAYS);
    const [customDays, setCustomDays] = useState(String(DEFAULT_DAYS));
    const [sort, setSort] = useState<SortState>({ key: "TRNDATE", direction: "desc" });
    const [grouped, setGrouped] = useState(false);

    const rows = useMemo(() => {
        const column = COLUMNS.find((item) => item.key === sort.key) ?? COLUMNS[0];
        const factor = sort.direction === "asc" ? 1 : -1;
        return [...(sales.data?.rows ?? [])].sort((left, right) => compareRows(left, right, column) * factor);
    }, [sales.data?.rows, sort]);

    const groups = useMemo(() => {
        if (!grouped) return [];
        const byCode = new Map<string, CustomerSalesRow[]>();
        for (const row of rows) {
            const code = String(row.GROUP_CODE ?? "").trim();
            byCode.set(code, [...(byCode.get(code) ?? []), row]);
        }
        return Array.from(byCode, ([code, groupRows]) => ({
            code,
            name: String(groupRows[0]?.GROUP_NAME ?? "").trim(),
            rows: groupRows,
            totals: summarize(groupRows),
        })).sort((left, right) => right.totals.value - left.totals.value);
    }, [grouped, rows]);

    const totals = useMemo(() => summarize(rows), [rows]);

    const load = (nextDays: number) => {
        const clamped = clampDays(nextDays);
        setDays(clamped);
        setCustomDays(String(clamped));
        sales.mutate({ trdr: String(customer.TRDR), days: clamped });
    };

    useEffect(() => {
        sales.mutate({ trdr: String(customer.TRDR), days: DEFAULT_DAYS });
        // Fetch once for the initial customer; later loads come from the controls.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [customer.TRDR]);

    // Typing a valid number of days reloads automatically after a short pause;
    // Enter or leaving the field applies it at once (clamped to 1–720).
    useEffect(() => {
        const typed = Number(customDays);
        if (!Number.isInteger(typed) || typed < MIN_DAYS || typed > MAX_DAYS || typed === days) return;
        const timer = window.setTimeout(() => load(typed), CUSTOM_DAYS_DEBOUNCE_MS);
        return () => window.clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [customDays]);

    const applyCustomDays = () => {
        if (!customDays.trim()) {
            setCustomDays(String(days));
            return;
        }
        const typed = clampDays(Number(customDays));
        if (typed === days) setCustomDays(String(days));
        else load(typed);
    };

    const submitCustomDays = (event: FormEvent) => {
        event.preventDefault();
        applyCustomDays();
    };

    const toggleSort = (key: ColumnKey) => {
        setSort((current) =>
            current.key === key
                ? { key, direction: current.direction === "asc" ? "desc" : "asc" }
                : { key, direction: COLUMNS.find((column) => column.key === key)?.kind === "text" ? "asc" : "desc" }
        );
    };

    const openItem = (row: CustomerSalesRow) => {
        const itemCode = String(row.ITEM_CODE ?? "").trim();
        if (!itemCode) return;
        setCustomer(customer);
        router.push(getSearchPartsHref(String(customer.TRDR), itemCode));
    };

    const renderRow = (row: CustomerSalesRow, index: number) => (
        <tr
            key={`${row.MTRL ?? "row"}-${row.TRNDATE ?? ""}-${index}`}
            onClick={() => openItem(row)}
            className="cursor-pointer hover:bg-brand-50/50 dark:hover:bg-brand-500/5"
        >
            {COLUMNS.map((column) => {
                const text = cellText(row, column.key);
                const numeric = column.kind === "number";
                return (
                    <td key={column.key} className={`${BODY_CELL} ${numeric ? "text-right tabular-nums" : ""}`}>
                        {column.key === "ITEM_CODE" && text ? (
                            <button
                                type="button"
                                onClick={(event) => {
                                    event.stopPropagation();
                                    openItem(row);
                                }}
                                title="Άνοιγμα είδους"
                                className="font-semibold text-brand-600 hover:underline focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-brand-400"
                            >
                                {text}
                            </button>
                        ) : (
                            <span title={text || undefined}>{text}</span>
                        )}
                    </td>
                );
            })}
        </tr>
    );

    return (
        <CustomerDrawer customer={customer} title="Πωλήσεις πελάτη" icon={<ChartColumn />} onClose={onClose}>
            <div className="flex shrink-0 flex-wrap items-end gap-3 border-b border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-800 dark:bg-white/[0.02] sm:px-6">
                <div className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                    Διάστημα
                    <div className="mt-1 flex flex-wrap gap-1.5" role="group" aria-label="Διάστημα πωλήσεων">
                        {DAY_PRESETS.map((preset) => (
                            <button
                                key={preset}
                                type="button"
                                disabled={sales.isPending}
                                aria-pressed={days === preset}
                                onClick={() => load(preset)}
                                className={`h-10 rounded-lg px-3 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                                    days === preset
                                        ? "bg-brand-500 text-white shadow-sm"
                                        : "border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-200 dark:hover:bg-gray-800"
                                }`}
                            >
                                {formatDaysLabel(preset)}
                            </button>
                        ))}
                    </div>
                </div>
                <form onSubmit={submitCustomDays} className="flex items-end gap-2">
                    <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                        Ημέρες ({MIN_DAYS}–{MAX_DAYS})
                        <input
                            type="number"
                            inputMode="numeric"
                            min={MIN_DAYS}
                            max={MAX_DAYS}
                            value={customDays}
                            onChange={(event) => setCustomDays(event.target.value)}
                            onBlur={applyCustomDays}
                            className="mt-1 block h-10 w-24 rounded-lg border border-gray-300 bg-white px-3 text-sm font-medium tabular-nums text-gray-800 outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-200/40 disabled:opacity-60 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                        />
                    </label>
                </form>
                <label className="ml-auto inline-flex h-10 cursor-pointer items-center gap-2 text-xs font-semibold text-gray-600 dark:text-gray-300">
                    <input
                        type="checkbox"
                        checked={grouped}
                        onChange={(event) => setGrouped(event.target.checked)}
                        disabled={rows.length === 0}
                        className="h-4 w-4 accent-brand-500"
                    />
                    <Layers2 className="h-4 w-4 text-brand-500" aria-hidden="true" />
                    Ομαδοποίηση ανά ομάδα
                </label>
            </div>

            <div className="min-h-0 flex-1 overflow-auto overscroll-contain">
                {sales.isPending ? (
                    <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-gray-500 dark:text-gray-400">
                        <Loader2 className="h-5 w-5 animate-spin text-brand-500" />
                        Φόρτωση πωλήσεων πελάτη…
                    </div>
                ) : sales.error ? (
                    <DataTableEmptyState
                        icon={<AlertCircle className="h-7 w-7" />}
                        title="Δεν ήταν δυνατή η φόρτωση"
                        description={sales.error.message}
                        action={(
                            <button
                                type="button"
                                onClick={() => load(days)}
                                className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600"
                            >
                                Δοκιμή ξανά
                            </button>
                        )}
                    />
                ) : rows.length === 0 ? (
                    <DataTableEmptyState
                        icon={<ChartColumn className="h-7 w-7" />}
                        title="Δεν βρέθηκαν πωλήσεις"
                        description={`Δεν υπάρχουν πωλήσεις τις τελευταίες ${days} ημέρες.`}
                    />
                ) : (
                    <Table className="whitespace-nowrap text-left">
                        <TableHeader className="sticky top-0 z-10">
                            <TableRow>
                                {COLUMNS.map((column) => {
                                    const active = sort.key === column.key;
                                    const numeric = column.kind === "number";
                                    return (
                                        <th
                                            key={column.key}
                                            aria-sort={active ? (sort.direction === "asc" ? "ascending" : "descending") : "none"}
                                            className={`${HEADER_CELL} ${numeric ? "text-right" : ""}`}
                                        >
                                            <button
                                                type="button"
                                                onClick={() => toggleSort(column.key)}
                                                className={`inline-flex items-center gap-1 uppercase hover:text-gray-800 dark:hover:text-white ${active ? "text-gray-800 dark:text-white" : ""}`}
                                            >
                                                {column.label}
                                                {active &&
                                                    (sort.direction === "asc" ? (
                                                        <ArrowUp className="h-3 w-3" aria-hidden="true" />
                                                    ) : (
                                                        <ArrowDown className="h-3 w-3" aria-hidden="true" />
                                                    ))}
                                            </button>
                                        </th>
                                    );
                                })}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {grouped
                                ? groups.map((group) => (
                                      <Fragment key={group.code || "__none__"}>
                                          <tr className="bg-gray-100/80 dark:bg-white/[0.04]">
                                              <td colSpan={COLUMN_COUNT - 3} className="border-b border-gray-200 px-3 py-2 text-xs font-semibold text-gray-800 dark:border-gray-800 dark:text-white">
                                                  {group.code || "Χωρίς ομάδα"}
                                                  {group.name && group.name !== group.code && (
                                                      <span className="ml-1.5 font-normal text-gray-500 dark:text-gray-400">{group.name}</span>
                                                  )}
                                                  <span className="ml-2 font-normal text-gray-500 dark:text-gray-400">
                                                      · {group.totals.lines} γραμμές
                                                  </span>
                                              </td>
                                              <td className="border-b border-gray-200 px-3 py-2 text-right text-xs font-semibold tabular-nums text-gray-800 dark:border-gray-800 dark:text-white">
                                                  {formatS1Quantity(group.totals.qty)}
                                              </td>
                                              <td className="border-b border-gray-200 dark:border-gray-800" />
                                              <td className="border-b border-gray-200 px-3 py-2 text-right text-xs font-semibold tabular-nums text-gray-800 dark:border-gray-800 dark:text-white">
                                                  {formatS1Amount(group.totals.value)}
                                              </td>
                                          </tr>
                                          {group.rows.map(renderRow)}
                                      </Fragment>
                                  ))
                                : rows.map(renderRow)}
                        </TableBody>
                        <tfoot className="sticky bottom-0 z-10">
                            <tr className="bg-gray-50 dark:bg-gray-950">
                                <td colSpan={COLUMN_COUNT - 3} className="border-t border-gray-200 px-3 py-3 text-xs font-semibold text-gray-700 dark:border-gray-800 dark:text-gray-200">
                                    Σύνολα · {totals.lines} γραμμές
                                </td>
                                <td className="border-t border-gray-200 px-3 py-3 text-right text-xs font-bold tabular-nums text-gray-900 dark:border-gray-800 dark:text-white">
                                    {formatS1Quantity(totals.qty)}
                                </td>
                                <td className="border-t border-gray-200 dark:border-gray-800" />
                                <td className="border-t border-gray-200 px-3 py-3 text-right text-xs font-bold tabular-nums text-gray-900 dark:border-gray-800 dark:text-white">
                                    {formatS1Amount(totals.value)}
                                </td>
                            </tr>
                        </tfoot>
                    </Table>
                )}
            </div>
        </CustomerDrawer>
    );
}
