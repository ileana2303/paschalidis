"use client";

import { useMemo, useState } from "react";
import { Modal } from "@/components/ui/modal";
import {
  useGroupSuffixesQuery,
  useSuffixItemsListQuery,
  useSuffixItemsSummaryQuery,
} from "@/hooks/queries/useSuffixManagementQuery";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Package,
  RefreshCw,
  Search,
} from "@/lib/icons/lucide";
import type {
  SuffixItemsListRow,
  SuffixItemsSummaryRow,
} from "@/lib/suffix-management/types";
import {
  formatElNumber,
  formatEuro,
  parseSoftOneNumber,
} from "@/lib/utils/number";

/** LIST can return thousands of items; render them in pages. */
const LIST_PAGE_SIZE = 100;

/** Columns the item list never shows. */
const HIDDEN_LIST_COLUMNS = new Set(["ITEM_OMOIO"]);

/** Store balances arrive as one YP<store> column per store. */
const STORE_COLUMN = /^YP(\d+)$/;

type ColumnKind = "code" | "text" | "qty" | "total" | "price" | "status";

type ListColumn = { key: string; label: string; kind: ColumnKind };

/** Known columns in display order; store columns go right after the description. */
const LEADING_COLUMNS: ListColumn[] = [
  { key: "ITEM_CODE", label: "Κωδικός", kind: "code" },
  { key: "ITEM_DESCR", label: "Περιγραφή", kind: "text" },
];

const TRAILING_COLUMNS: ListColumn[] = [
  { key: "TOTAL_AVAIL", label: "Σύνολο", kind: "total" },
  { key: "NET_QTY_AVAILABLE", label: "Καθαρό διαθ.", kind: "qty" },
  { key: "PRICE_WHOLE", label: "Χονδρική", kind: "price" },
  { key: "PRICE_RETAIL", label: "Λιανική", kind: "price" },
  { key: "STANDCOST", label: "Κόστος", kind: "price" },
  { key: "PRICEW01", label: "P1", kind: "price" },
  { key: "PRICEW05", label: "P5", kind: "price" },
  { key: "STATUS_LABEL", label: "Κατάσταση", kind: "status" },
  { key: "GROUP_CODE", label: "Group", kind: "text" },
  { key: "MTRGROUP", label: "MTRGROUP", kind: "text" },
  { key: "MTRL", label: "MTRL", kind: "text" },
];

const KNOWN_COLUMNS = new Set(
  [...LEADING_COLUMNS, ...TRAILING_COLUMNS].map(({ key }) => key)
);

const TABLE_HEAD_CLASS_NAME =
  "bg-gray-50 text-[10px] uppercase tracking-normal text-gray-500 dark:bg-gray-900 dark:text-gray-400 [&_th]:sticky [&_th]:top-0 [&_th]:z-10 [&_th]:bg-gray-50 dark:[&_th]:bg-gray-900";

const SECONDARY_BUTTON_CLASS_NAME =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 text-xs font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800";

function toNumber(value: string | undefined) {
  return parseSoftOneNumber(value);
}

/** NULL fields are omitted by SqlData, so a missing value shows as a dash. */
function cellText(value: string | undefined) {
  return value?.trim() ? value : "—";
}

function countText(value: string | undefined) {
  const parsed = toNumber(value);
  return parsed === null ? "—" : formatElNumber(parsed);
}

function errorText(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function ErrorNotice({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
      <span className="flex gap-2">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        {message}
      </span>
      <button type="button" onClick={onRetry} className="shrink-0 font-semibold underline">
        Δοκιμή ξανά
      </button>
    </div>
  );
}

function EmptyNotice({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed border-gray-200 p-4 text-center text-sm text-gray-500 dark:border-gray-800 dark:text-gray-400">
      {children}
    </p>
  );
}

function SummarySkeleton() {
  return (
    <div className="animate-pulse rounded-2xl border border-gray-200 p-5 dark:border-gray-800">
      <div className="h-3 w-16 rounded bg-gray-100 dark:bg-gray-800" />
      <div className="mt-3 h-9 w-32 rounded bg-gray-100 dark:bg-gray-800" />
    </div>
  );
}

/** COUNT summary: only the item count matters here. */
function SummaryCard({
  row,
  actions,
}: {
  row: SuffixItemsSummaryRow;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-brand-100 bg-brand-50/60 p-5 dark:border-brand-500/20 dark:bg-brand-500/5">
      <div className="flex items-start gap-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-white">
          <Package className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-700 dark:text-brand-300">
            Είδη
          </p>
          <p className="text-3xl font-bold leading-tight tabular-nums text-gray-900 dark:text-white">
            {countText(row.EIDI)}
          </p>
        </div>
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** Known columns first, then stores by number, then anything new the ERP adds. */
function listColumns(rows: SuffixItemsListRow[]): ListColumn[] {
  const present = new Set<string>();
  rows.forEach((row) => Object.keys(row).forEach((key) => present.add(key)));

  const stores = Array.from(present)
    .filter((key) => STORE_COLUMN.test(key))
    .sort((first, second) => Number(first.slice(2)) - Number(second.slice(2)))
    .map((key): ListColumn => ({ key, label: `Υπ. ${key.slice(2)}`, kind: "qty" }));
  const extra = Array.from(present)
    .filter(
      (key) =>
        !KNOWN_COLUMNS.has(key) &&
        !HIDDEN_LIST_COLUMNS.has(key) &&
        !STORE_COLUMN.test(key)
    )
    .map((key): ListColumn => ({ key, label: key, kind: "text" }));
  const isPresent = ({ key }: ListColumn) => present.has(key);

  return [
    ...LEADING_COLUMNS.filter(isPresent),
    ...stores,
    ...TRAILING_COLUMNS.filter(isPresent),
    ...extra,
  ];
}

function headerAlign(kind: ColumnKind) {
  return kind === "qty" || kind === "total" || kind === "price" ? "text-right" : "";
}

function ListCell({ column, value }: { column: ListColumn; value: string | undefined }) {
  switch (column.kind) {
    case "code":
      return (
        <td className="sticky left-0 z-[1] whitespace-nowrap bg-white px-3 py-2 font-mono font-semibold text-gray-900 group-hover:bg-gray-50 dark:bg-gray-900 dark:text-white dark:group-hover:bg-gray-800">
          {cellText(value)}
        </td>
      );
    case "text":
      return (
        <td className="max-w-72 px-3 py-2">
          <span className="block truncate" title={value || undefined}>
            {cellText(value)}
          </span>
        </td>
      );
    case "qty":
    case "total": {
      const parsed = toNumber(value);
      return (
        <td
          className={`whitespace-nowrap px-3 py-2 text-right tabular-nums ${
            column.kind === "total"
              ? "font-semibold text-gray-900 dark:text-white"
              : parsed
                ? ""
                : "text-gray-300 dark:text-gray-600"
          }`}
        >
          {parsed === null ? "—" : formatElNumber(parsed)}
        </td>
      );
    }
    case "price": {
      const missing = !toNumber(value);
      // A missing wholesale price is what the summary counts, so flag it.
      const flag = missing && column.key === "PRICE_WHOLE";
      return (
        <td
          className={`whitespace-nowrap px-3 py-2 text-right tabular-nums ${
            flag
              ? "font-semibold text-amber-600 dark:text-amber-400"
              : missing
                ? "text-gray-300 dark:text-gray-600"
                : ""
          }`}
        >
          {missing ? "—" : formatEuro(value)}
        </td>
      );
    }
    case "status":
      return (
        <td className="whitespace-nowrap px-3 py-2">
          {value?.trim() ? (
            <span className="inline-flex rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-700 dark:bg-gray-800 dark:text-gray-300">
              {value}
            </span>
          ) : (
            "—"
          )}
        </td>
      );
  }
}

function ItemsTable({ rows }: { rows: SuffixItemsListRow[] }) {
  const [search, setSearch] = useState("");
  const [visible, setVisible] = useState(LIST_PAGE_SIZE);
  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("el");
    if (!term) return rows;
    return rows.filter((row) =>
      [row.ITEM_CODE, row.ITEM_DESCR].some((value) =>
        value?.toLocaleLowerCase("el").includes(term)
      )
    );
  }, [rows, search]);
  const shown = useMemo(() => filtered.slice(0, visible), [filtered, visible]);
  const columns = useMemo(() => listColumns(rows), [rows]);

  if (rows.length === 0) {
    return <EmptyNotice>Δεν βρέθηκαν είδη για αυτό το επίθεμα.</EmptyNotice>;
  }

  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800">
      <div className="border-b border-gray-100 bg-gray-50/60 p-3 dark:border-gray-800 dark:bg-gray-900/40">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setVisible(LIST_PAGE_SIZE);
            }}
            placeholder="Αναζήτηση σε κωδικό ή περιγραφή"
            className="h-9 w-full rounded-lg border border-gray-300 bg-white pl-9 pr-3 text-sm text-gray-700 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
          />
        </label>
      </div>

      {filtered.length === 0 ? (
        <p className="p-6 text-center text-sm text-gray-500">
          Κανένα είδος δεν ταιριάζει με την αναζήτηση.
        </p>
      ) : (
        <div className="max-h-[28rem] overflow-auto overscroll-contain">
          <table className="w-full divide-y divide-gray-100 text-left text-xs dark:divide-gray-800">
            <thead className={TABLE_HEAD_CLASS_NAME}>
              <tr>
                {columns.map((column) => (
                  <th
                    key={column.key}
                    className={`whitespace-nowrap px-3 py-2.5 font-semibold ${headerAlign(column.kind)} ${
                      column.kind === "code" ? "left-0 z-20" : ""
                    }`}
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-700 dark:divide-gray-800 dark:text-gray-300">
              {shown.map((row, index) => (
                <tr
                  key={row.MTRL ?? row.ITEM_CODE ?? index}
                  className="group hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  {columns.map((column) => (
                    <ListCell key={column.key} column={column} value={row[column.key]} />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 border-t border-gray-100 px-3 py-2 text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400">
        <span>
          {formatElNumber(shown.length)} από {formatElNumber(filtered.length)} είδη
          {filtered.length !== rows.length
            ? ` (σύνολο ${formatElNumber(rows.length)})`
            : ""}
        </span>
        {shown.length < filtered.length ? (
          <button
            type="button"
            onClick={() => setVisible((count) => count + LIST_PAGE_SIZE)}
            className={SECONDARY_BUTTON_CLASS_NAME}
          >
            Εμφάνιση περισσότερων
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** Suffix edit modal: summary on open, the item list on demand. */
export function SuffixItemsPanel({ sufix }: { sufix: string }) {
  const [showList, setShowList] = useState(false);
  const summary = useSuffixItemsSummaryQuery(sufix);
  const list = useSuffixItemsListQuery(sufix, showList);
  const summaryRow = summary.data?.rows[0];
  const hasItems = (toNumber(summaryRow?.EIDI) ?? 0) > 0;

  return (
    <div className="space-y-4">
      {summary.isPending ? (
        <SummarySkeleton />
      ) : summary.isError ? (
        <ErrorNotice
          message={errorText(summary.error, "Αποτυχία φόρτωσης της σύνοψης.")}
          onRetry={() => void summary.refetch()}
        />
      ) : summaryRow ? (
        <SummaryCard
          row={summaryRow}
          actions={
            hasItems ? (
              <>
                {showList && !list.isPending ? (
                  <button
                    type="button"
                    onClick={() => void list.refetch()}
                    disabled={list.isFetching}
                    title="Ανανέωση ειδών"
                    aria-label="Ανανέωση ειδών"
                    className={`${SECONDARY_BUTTON_CLASS_NAME} w-9 px-0`}
                  >
                    {list.isFetching ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setShowList((current) => !current)}
                  aria-expanded={showList}
                  className={SECONDARY_BUTTON_CLASS_NAME}
                >
                  {showList ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                  {showList ? "Απόκρυψη ειδών" : "Προβολή ειδών"}
                </button>
              </>
            ) : null
          }
        />
      ) : (
        <EmptyNotice>Δεν βρέθηκαν είδη για αυτό το επίθεμα.</EmptyNotice>
      )}

      {showList ? (
        list.isPending ? (
          <div className="flex items-center gap-2 rounded-xl border border-gray-200 p-4 text-sm text-gray-500 dark:border-gray-800">
            <Loader2 className="h-4 w-4 animate-spin" />
            Φόρτωση {countText(summaryRow?.EIDI)} ειδών...
          </div>
        ) : list.isError ? (
          <ErrorNotice
            message={errorText(list.error, "Αποτυχία φόρτωσης των ειδών.")}
            onRetry={() => void list.refetch()}
          />
        ) : (
          <ItemsTable rows={list.data.rows} />
        )
      ) : null}
    </div>
  );
}

function sumOf(rows: SuffixItemsSummaryRow[], key: keyof SuffixItemsSummaryRow) {
  return rows.reduce((total, row) => total + (toNumber(row[key]) ?? 0), 0);
}

/** Group page: every suffix in a group, each with its summary. */
export function GroupSuffixesModal({
  zgroup,
  onClose,
}: {
  zgroup: string;
  onClose: () => void;
}) {
  const query = useGroupSuffixesQuery(zgroup);
  const rows = useMemo(() => query.data?.rows ?? [], [query.data?.rows]);
  const totals = useMemo(
    () => ({
      EIDI: sumOf(rows, "EIDI"),
      ME_YPOLOIPO: sumOf(rows, "ME_YPOLOIPO"),
      XORIS_XONDRIKI: sumOf(rows, "XORIS_XONDRIKI"),
      TEMACHIA: sumOf(rows, "TEMACHIA"),
    }),
    [rows]
  );

  return (
    <Modal isOpen onClose={onClose} className="m-4 max-w-5xl">
      <div className="p-6 sm:p-8">
        <div className="flex flex-col gap-4 pr-12 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
              Groups
            </p>
            <h3 className="mt-1 text-xl font-semibold text-gray-900 dark:text-white">
              Επιθέματα του {zgroup}
            </h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Όλα τα επιθέματα της ομάδας με τη σύνοψη του καθενός.
            </p>
          </div>
          {rows.length > 0 ? (
            <div className="rounded-xl border border-brand-100 bg-brand-50/60 px-4 py-2 text-right dark:border-brand-500/20 dark:bg-brand-500/5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-700 dark:text-brand-300">
                Είδη · {formatElNumber(rows.length)} επιθέματα
              </p>
              <p className="text-2xl font-bold tabular-nums text-gray-900 dark:text-white">
                {formatElNumber(totals.EIDI)}
              </p>
            </div>
          ) : null}
        </div>

        <div className="mt-6">
          {query.isPending ? (
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Φόρτωση επιθεμάτων...
            </div>
          ) : query.isError ? (
            <ErrorNotice
              message={errorText(query.error, "Αποτυχία φόρτωσης των επιθεμάτων.")}
              onRetry={() => void query.refetch()}
            />
          ) : rows.length === 0 ? (
            <EmptyNotice>Η ομάδα δεν έχει επιθέματα.</EmptyNotice>
          ) : (
            <div className="max-h-[60vh] overflow-auto overscroll-contain rounded-xl border border-gray-200 dark:border-gray-800">
              <table className="w-full divide-y divide-gray-100 text-left text-xs dark:divide-gray-800">
                <thead className={TABLE_HEAD_CLASS_NAME}>
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">Επίθεμα</th>
                    <th className="px-3 py-2.5 font-semibold">Όνομα</th>
                    <th className="px-3 py-2.5 text-right font-semibold text-brand-700 dark:text-brand-300">
                      Είδη
                    </th>
                    <th className="px-3 py-2.5 text-right font-semibold">Με υπόλοιπο</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Χωρίς χονδρική</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Τεμάχια</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-gray-700 dark:divide-gray-800 dark:text-gray-300">
                  {rows.map((row, index) => (
                    <tr key={row.SUFIX ?? index} className="hover:bg-gray-50 dark:hover:bg-gray-800/60">
                      <td className="whitespace-nowrap px-3 py-2 font-mono font-semibold text-gray-900 dark:text-white">
                        {cellText(row.SUFIX)}
                      </td>
                      <td className="px-3 py-2">{cellText(row.SUFIX_NAME)}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-right text-sm font-bold tabular-nums text-gray-900 dark:text-white">
                        {countText(row.EIDI)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                        {countText(row.ME_YPOLOIPO)}
                      </td>
                      <td
                        className={`whitespace-nowrap px-3 py-2 text-right tabular-nums ${
                          (toNumber(row.XORIS_XONDRIKI) ?? 0) > 0
                            ? "text-amber-600 dark:text-amber-400"
                            : ""
                        }`}
                      >
                        {countText(row.XORIS_XONDRIKI)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                        {countText(row.TEMACHIA)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="sticky bottom-0 bg-gray-50 text-gray-900 dark:bg-gray-900 dark:text-white">
                  <tr className="border-t border-gray-200 dark:border-gray-700">
                    <td className="px-3 py-2.5 font-semibold" colSpan={2}>
                      Σύνολο
                    </td>
                    <td className="px-3 py-2.5 text-right text-sm font-bold tabular-nums">
                      {formatElNumber(totals.EIDI)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                      {formatElNumber(totals.ME_YPOLOIPO)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                      {formatElNumber(totals.XORIS_XONDRIKI)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                      {formatElNumber(totals.TEMACHIA)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
