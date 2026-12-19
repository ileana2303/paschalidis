"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { DayPicker } from "react-day-picker";
import { el } from "react-day-picker/locale";
import CustomerDrawer from "@/components/customer/customer-drawer";
import CustomerStatementDocument from "@/components/customer/customer-statement-document";
import DataTableEmptyState from "@/components/ui/data-table/data-table-empty-state";
import { Dropdown } from "@/components/ui/dropdown/Dropdown";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { useFetchCustomerStatementMutation } from "@/hooks/queries/useApiMutations";
import {
    AlertCircle,
    CalendarDays,
    ChevronDown,
    Loader2,
    Receipt,
} from "@/lib/icons/lucide";
import type { CustomerStatementRow, ICustomerInfo } from "@/lib/interface";
import {
    formatS1Amount,
    formatS1AmountOrBlank,
    formatS1Date,
    parseS1Date,
    toIsoDate,
    toS1Date,
    toS1Number,
} from "@/lib/customers/s1-values";

interface CustomerStatementDrawerProps {
    customer: ICustomerInfo;
    onClose: () => void;
}

const EMPTY_TYPE = "__EMPTY__";

/** Series whose movements are wholesale orders, opened with getData (SALDOC). */
/** Any series whose description contains "Τιμολόγιο" (accents and case ignored). */
const INVOICE_SERIES_KEYWORD = "τιμολογιο";

function normalizeGreek(value: string) {
    return value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("el");
}

function getWholesaleOrderFindoc(row: CustomerStatementRow) {
    const findoc = String(row.FINDOC ?? "").trim();
    const series = normalizeGreek(String(row.SEIRA_PERIGRAFI ?? ""));
    return findoc && series.includes(INVOICE_SERIES_KEYWORD) ? findoc : "";
}

const COLUMNS = [
    { key: "AA", label: "Α/Α", numeric: true },
    { key: "IMEROMINIA", label: "Ημερομηνία" },
    { key: "PARASTATIKO", label: "Παραστατικό" },
    { key: "FINDOC", label: "FINDOC", numeric: true },
    { key: "SEIRA_PERIGRAFI", label: "Σειρά" },
    { key: "TYPOS_KINISIS", label: "Τύπος κίνησης" },
    { key: "COMMENTS", label: "Σχόλια" },
    { key: "XREOSI", label: "Χρέωση", amount: true },
    { key: "PISTOSI", label: "Πίστωση", amount: true },
    { key: "YPOLOIPO", label: "Υπόλοιπο", amount: true },
] as const;

/** Amounts and numeric ids are right-aligned with tabular digits. */
function isRightAligned(column: (typeof COLUMNS)[number]) {
    return "amount" in column || "numeric" in column;
}

const HEADER_CELL =
    "border-b border-gray-200 bg-gray-50 px-3 py-3 text-[10px] font-semibold uppercase tracking-wide text-gray-500 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-400";
const BODY_CELL =
    "max-w-80 truncate border-b border-gray-100 px-3 py-2.5 text-xs text-gray-700 dark:border-gray-800 dark:text-gray-200";

/** Spec: the statement starts on 1 January of the current year by default. */
function getDefaultFromDate() {
    return `${new Date().getFullYear()}-01-01`;
}

function isCarryOver(row: CustomerStatementRow) {
    const aa = String(row.AA ?? "").trim();
    return aa !== "" && toS1Number(aa) === 0;
}

function cellText(row: CustomerStatementRow, key: (typeof COLUMNS)[number]["key"]) {
    switch (key) {
        case "IMEROMINIA":
            return formatS1Date(row.IMEROMINIA);
        case "SEIRA_PERIGRAFI":
            // "SEIRA - SEIRA_PERIGRAFI" in one column, e.g. "Β ΤΔΑ - Τιμολόγιο Δ Αποστολής SPARE".
            return [row.SEIRA, row.SEIRA_PERIGRAFI]
                .map((value) => String(value ?? "").trim())
                .filter(Boolean)
                .join(" - ");
        case "XREOSI":
        case "PISTOSI":
            return formatS1AmountOrBlank(row[key]);
        case "YPOLOIPO":
            return formatS1Amount(row.YPOLOIPO);
        default:
            return String(row[key] ?? "").trim();
    }
}

function StatementDatePicker({
    value,
    onChange,
    disabled,
}: {
    value: string;
    onChange: (value: string) => void;
    disabled?: boolean;
}) {
    const [open, setOpen] = useState(false);
    const selected = useMemo(() => parseS1Date(value) ?? undefined, [value]);
    // Open on the most recent month (today), not on the selected start date.
    const [month, setMonth] = useState<Date>(() => new Date());
    const close = useCallback(() => setOpen(false), []);

    return (
        <div className="relative mt-1">
            <button
                type="button"
                disabled={disabled}
                aria-label="Επιλογή αρχικής ημερομηνίας κινήσεων"
                aria-haspopup="dialog"
                aria-expanded={open}
                onClick={() => {
                    if (!open) setMonth(new Date());
                    setOpen((wasOpen) => !wasOpen);
                }}
                className="dropdown-toggle inline-flex h-10 w-full min-w-48 items-center justify-between gap-3 rounded-lg border border-gray-300 bg-white px-3 text-sm font-medium text-gray-800 outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-200/40 disabled:cursor-not-allowed disabled:opacity-60 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
            >
                <span className="inline-flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-brand-500" aria-hidden="true" />
                    {formatS1Date(value) || "—"}
                </span>
                <ChevronDown
                    className={`h-4 w-4 text-gray-400 transition ${open ? "rotate-180" : ""}`}
                    aria-hidden="true"
                />
            </button>

            <Dropdown
                isOpen={open}
                onClose={close}
                className="left-0 right-auto w-[min(100vw-2rem,20.5rem)] p-2"
            >
                <div role="dialog" aria-label="Επιλογή αρχικής ημερομηνίας">
                    <DayPicker
                        mode="single"
                        locale={el}
                        captionLayout="dropdown"
                        reverseYears
                        navLayout="after"
                        month={month}
                        onMonthChange={setMonth}
                        startMonth={new Date(2000, 0, 1)}
                        endMonth={new Date()}
                        showOutsideDays
                        fixedWeeks
                        selected={selected}
                        onSelect={(date) => {
                            if (!date) return;
                            onChange(toIsoDate(date));
                            close();
                        }}
                        disabled={{ after: new Date() }}
                        className="sales-period-day-picker"
                    />
                </div>
            </Dropdown>
        </div>
    );
}

export default function CustomerStatementDrawer({
    customer,
    onClose,
}: CustomerStatementDrawerProps) {
    const [from, setFrom] = useState(getDefaultFromDate);
    const [movementType, setMovementType] = useState("");
    const [expandedOrders, setExpandedOrders] = useState<ReadonlySet<string>>(() => new Set());
    const statement = useFetchCustomerStatementMutation();

    // Keep the S1 order (by AA): YPOLOIPO is a running balance, so the rows
    // only make sense read top-to-bottom in that order.
    const allRows = useMemo(
        () =>
            [...(statement.data?.rows ?? [])].sort(
                (left, right) => toS1Number(left.AA) - toS1Number(right.AA)
            ),
        [statement.data?.rows]
    );
    const carryOver = allRows.find(isCarryOver);
    const movements = useMemo(() => allRows.filter((row) => !isCarryOver(row)), [allRows]);
    // Spec: the final balance is the YPOLOIPO of the last row — never recomputed.
    const finalBalance = allRows.at(-1)?.YPOLOIPO;

    const movementTypes = useMemo(
        () =>
            Array.from(
                new Set(movements.map((row) => String(row.TYPOS_KINISIS ?? "").trim()).filter(Boolean))
            ).sort((left, right) => left.localeCompare(right, "el")),
        [movements]
    );
    const hasRowsWithoutMovementType = movements.some((row) => !String(row.TYPOS_KINISIS ?? "").trim());
    const filteredMovements = useMemo(
        () =>
            movementType === ""
                ? movements
                : movements.filter((row) => {
                      const value = String(row.TYPOS_KINISIS ?? "").trim();
                      return movementType === EMPTY_TYPE ? !value : value === movementType;
                  }),
        [movementType, movements]
    );

    const toggleOrder = (findoc: string) => {
        setExpandedOrders((current) => {
            const next = new Set(current);
            if (next.has(findoc)) next.delete(findoc);
            else next.add(findoc);
            return next;
        });
    };

    const load = (fromDate: string) => {
        setMovementType("");
        setExpandedOrders(new Set());
        statement.mutate({ trdr: String(customer.TRDR), from: toS1Date(fromDate) });
    };

    useEffect(() => {
        statement.mutate({ trdr: String(customer.TRDR), from: toS1Date(from) });
        // Fetch once for the initial customer; later loads come from the form.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [customer.TRDR]);

    // Picking a date reloads the statement right away (no refresh button).
    const changeFrom = (nextFrom: string) => {
        setFrom(nextFrom);
        load(nextFrom);
    };

    return (
        <CustomerDrawer
            customer={customer}
            title="Καρτέλα πελάτη"
            icon={<Receipt />}
            onClose={onClose}
        >
            <div className="flex shrink-0 flex-wrap items-end gap-3 border-b border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-800 dark:bg-white/[0.02] sm:px-6">
                <label className="min-w-48 text-xs font-semibold text-gray-600 dark:text-gray-300">
                    Κινήσεις από
                    <StatementDatePicker value={from} onChange={changeFrom} disabled={statement.isPending} />
                </label>
                <span className="pb-2.5 text-xs text-gray-500 dark:text-gray-400">έως σήμερα</span>
                <label className="min-w-52 text-xs font-semibold text-gray-600 dark:text-gray-300">
                    Τύπος κίνησης
                    <span className="relative mt-1 block">
                        <select
                            value={movementType}
                            onChange={(event) => setMovementType(event.target.value)}
                            disabled={statement.isPending || movements.length === 0}
                            className="h-10 w-full appearance-none rounded-lg border border-gray-300 bg-white py-2 pl-3 pr-9 text-sm font-medium text-gray-800 outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-200/40 disabled:cursor-not-allowed disabled:opacity-60 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                        >
                            <option value="">Όλοι οι τύποι</option>
                            {movementTypes.map((type) => (
                                <option key={type} value={type}>{type}</option>
                            ))}
                            {hasRowsWithoutMovementType && <option value={EMPTY_TYPE}>Χωρίς τύπο</option>}
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
                    </span>
                </label>
                {!statement.isPending && statement.data && (
                    <span className="ml-auto text-xs tabular-nums text-gray-500 dark:text-gray-400">
                        {filteredMovements.length === movements.length
                            ? `${movements.length} κινήσεις`
                            : `${filteredMovements.length} από ${movements.length} κινήσεις`}
                    </span>
                )}
            </div>

            {!statement.isPending && !statement.error && carryOver && (
                <div className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-200 bg-brand-50/60 px-4 py-2.5 text-sm dark:border-gray-800 dark:bg-brand-500/5 sm:px-6">
                    <span className="font-semibold text-gray-700 dark:text-gray-200">
                        Υπόλοιπο από μεταφορά
                        <span className="ml-1 font-normal text-gray-500 dark:text-gray-400">
                            (πριν από {formatS1Date(from)})
                        </span>
                    </span>
                    <span className="font-semibold tabular-nums text-gray-900 dark:text-white">
                        {formatS1Amount(carryOver.YPOLOIPO)}
                    </span>
                </div>
            )}

            <div className="min-h-0 flex-1 overflow-auto overscroll-contain">
                {statement.isPending ? (
                    <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-gray-500 dark:text-gray-400">
                        <Loader2 className="h-5 w-5 animate-spin text-brand-500" />
                        Φόρτωση καρτέλας πελάτη…
                    </div>
                ) : statement.error ? (
                    <DataTableEmptyState
                        icon={<AlertCircle className="h-7 w-7" />}
                        title="Δεν ήταν δυνατή η φόρτωση"
                        description={statement.error.message}
                        action={(
                            <button
                                type="button"
                                onClick={() => load(from)}
                                className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600"
                            >
                                Δοκιμή ξανά
                            </button>
                        )}
                    />
                ) : movements.length === 0 ? (
                    <DataTableEmptyState
                        icon={<Receipt className="h-7 w-7" />}
                        title="Δεν βρέθηκαν κινήσεις"
                        description="Δεν υπάρχουν κινήσεις πελάτη για το επιλεγμένο διάστημα."
                    />
                ) : filteredMovements.length === 0 ? (
                    <DataTableEmptyState
                        icon={<Receipt className="h-7 w-7" />}
                        title="Δεν βρέθηκαν κινήσεις"
                        description="Δεν υπάρχουν κινήσεις για τον επιλεγμένο τύπο."
                        action={(
                            <button
                                type="button"
                                onClick={() => setMovementType("")}
                                className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600"
                            >
                                Καθαρισμός φίλτρου
                            </button>
                        )}
                    />
                ) : (
                    <Table className="whitespace-nowrap text-left">
                        <TableHeader className="sticky top-0 z-10">
                            <TableRow>
                                {COLUMNS.map((column) => (
                                    <TableCell
                                        key={column.key}
                                        isHeader
                                        className={`${HEADER_CELL} ${isRightAligned(column) ? "text-right" : ""}`}
                                    >
                                        {column.label}
                                    </TableCell>
                                ))}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredMovements.map((row, index) => {
                                const orderFindoc = getWholesaleOrderFindoc(row);
                                const expanded = orderFindoc !== "" && expandedOrders.has(orderFindoc);
                                return (
                                    <Fragment key={row.FINDOC ? `${row.FINDOC}-${row.AA}` : `row-${row.AA ?? index}`}>
                                        <TableRow
                                            className={expanded ? "bg-brand-50/60 dark:bg-brand-500/10" : "hover:bg-brand-50/50 dark:hover:bg-brand-500/5"}
                                        >
                                            {COLUMNS.map((column) => {
                                                const text = cellText(row, column.key);
                                                return (
                                                    <TableCell
                                                        key={column.key}
                                                        className={`${BODY_CELL} ${isRightAligned(column) ? "text-right tabular-nums" : ""}`}
                                                    >
                                                        {column.key === "PARASTATIKO" && orderFindoc ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => toggleOrder(orderFindoc)}
                                                                aria-expanded={expanded}
                                                                title={expanded ? "Απόκρυψη παραστατικού" : "Προβολή παραστατικού"}
                                                                className="inline-flex items-center gap-1 font-semibold text-brand-600 hover:underline focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-brand-400"
                                                            >
                                                                <ChevronDown
                                                                    className={`h-3.5 w-3.5 transition ${expanded ? "rotate-180" : ""}`}
                                                                    aria-hidden="true"
                                                                />
                                                                {text}
                                                            </button>
                                                        ) : (
                                                            <span title={text || undefined}>{text}</span>
                                                        )}
                                                    </TableCell>
                                                );
                                            })}
                                        </TableRow>
                                        {expanded && (
                                            <tr>
                                                <td colSpan={COLUMNS.length} className="border-b border-gray-200 p-0 dark:border-gray-800">
                                                    <CustomerStatementDocument findoc={orderFindoc} trdr={String(customer.TRDR)} />
                                                </td>
                                            </tr>
                                        )}
                                    </Fragment>
                                );
                            })}
                        </TableBody>
                    </Table>
                )}
            </div>

            {!statement.isPending && !statement.error && allRows.length > 0 && (
                <div className="flex shrink-0 items-center justify-between gap-3 border-t border-gray-200 bg-gray-50 px-4 py-3 text-sm dark:border-gray-800 dark:bg-gray-950 sm:px-6">
                    <span className="font-semibold text-gray-700 dark:text-gray-200">Τελικό υπόλοιπο</span>
                    <span className="text-base font-bold tabular-nums text-gray-900 dark:text-white">
                        {formatS1Amount(finalBalance)}
                    </span>
                </div>
            )}
        </CustomerDrawer>
    );
}
