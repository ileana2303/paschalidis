"use client";

import { useMemo, useState } from "react";
import { SupplierSearch, type CompanyStockSuggestedSupplier } from "./suggested-supplier-cell";
import SummaryInfoCard from "@/components/ui/summary-panel/summary-info-card";
import SummaryMetricGrid from "@/components/ui/summary-panel/summary-metric-grid";
import SummaryPanel, {
    SummaryPanelMessage,
} from "@/components/ui/summary-panel/summary-panel";
import SummaryPrimaryAction from "@/components/ui/summary-panel/summary-primary-action";
import StockBasketLine from "@/components/stock/stock-basket-line";
import {
    Check,
    ChevronDown,
    Loader2,
    Package,
    Pencil,
    X,
    RefreshCw,
    Send,
    Trash2,
    Truck,
    Warehouse,
} from "@/lib/icons/lucide";

export interface CompanyStockBasketLine {
    id: string;
    basketId: string;
    mtrl: string;
    code: string;
    name: string;
    quantity: number;
    supplierName?: string;
    supplierTrdr?: string;
    supplierCode?: string;
}

interface CompanyStockOrderSummaryProps {
    branchLabel: string;
    lines: CompanyStockBasketLine[];
    selectedSupplierTrdr: string | null;
    onSelectedSupplierTrdrChange: (trdr: string) => void;
    onSubmitSelectedSupplier: (trdr: string) => void;
    onChangeSupplier: (lines: CompanyStockBasketLine[], supplier: CompanyStockSuggestedSupplier) => void;
    onChangeLineQuantity?: (line: CompanyStockBasketLine, quantity: number) => void;
    updatingBasketIds?: Set<string>;
    onRemoveSupplierBasket?: (
        basketKey: string,
        lines: CompanyStockBasketLine[]
    ) => void;
    removingSupplierBasketKeys?: Set<string>;
    loading?: boolean;
    error?: string;
    isSubmitting?: boolean;
    collapsed?: boolean;
    onToggleCollapse?: () => void;
    onRefresh?: () => void;
}

interface SupplierBasketGroup {
    key: string;
    trdr: string;
    supplierCode: string;
    supplierName: string;
    lines: CompanyStockBasketLine[];
    totalQuantity: number;
}

function normalize(value: unknown) {
    return String(value ?? "").trim();
}

function compareText(first: string, second: string) {
    return first.localeCompare(second, "el", {
        numeric: true,
        sensitivity: "base",
    });
}

function groupBasketLines(lines: CompanyStockBasketLine[]) {
    const groups = new Map<string, SupplierBasketGroup>();

    for (const line of lines) {
        const trdr = normalize(line.supplierTrdr);
        const key = trdr || "__without_trdr__";
        const existing = groups.get(key);

        if (existing) {
            existing.lines.push(line);
            existing.totalQuantity += line.quantity;
            if (!existing.supplierName) {
                existing.supplierName = normalize(line.supplierName);
            }
            if (!existing.supplierCode) {
                existing.supplierCode = normalize(line.supplierCode);
            }
            continue;
        }

        groups.set(key, {
            key,
            trdr,
            supplierCode: normalize(line.supplierCode),
            supplierName: normalize(line.supplierName),
            lines: [line],
            totalQuantity: line.quantity,
        });
    }

    return Array.from(groups.values())
        .map((group) => ({
            ...group,
            lines: [...group.lines].sort(
                (first, second) =>
                    compareText(first.code, second.code) ||
                    compareText(first.name, second.name)
            ),
        }))
        .sort((first, second) => {
            if (!first.trdr) return 1;
            if (!second.trdr) return -1;
            return compareText(first.trdr, second.trdr);
        });
}

export default function CompanyStockOrderSummary({
    branchLabel,
    lines,
    selectedSupplierTrdr,
    onSelectedSupplierTrdrChange,
    onSubmitSelectedSupplier,
    onChangeSupplier,
    onChangeLineQuantity,
    updatingBasketIds,
    onRemoveSupplierBasket,
    removingSupplierBasketKeys,
    loading = false,
    error = "",
    isSubmitting = false,
    collapsed = false,
    onToggleCollapse,
    onRefresh,
}: CompanyStockOrderSummaryProps) {
    const [editor, setEditor] = useState<{ key: string; location: "header" | "footer" } | null>(null);
    const busy = loading || isSubmitting || !!updatingBasketIds?.size || !!removingSupplierBasketKeys?.size;
    const supplierGroups = useMemo(() => groupBasketLines(lines), [lines]);
    const totalQuantity = lines.reduce(
        (total, line) => total + line.quantity,
        0
    );
    const selectedGroup = supplierGroups.find(
        (group) => group.trdr === selectedSupplierTrdr
    );

    function editButton(group: SupplierBasketGroup, location: "header" | "footer") {
        const saving = group.lines.some((line) => updatingBasketIds?.has(line.basketId));
        const open = editor?.key === group.key && editor.location === location;
        return (
            <button
                type="button"
                disabled={busy}
                aria-expanded={open}
                aria-label={open ? "Κλείσιμο αναζήτησης" : `Αλλαγή προμηθευτή: ${group.supplierName || group.trdr}`}
                title={open ? "Κλείσιμο αναζήτησης" : "Αλλαγή προμηθευτή"}
                onClick={() => {
                    onSelectedSupplierTrdrChange(group.trdr);
                    setEditor(open ? null : { key: group.key, location });
                }}
                className="relative inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-brand-500 hover:bg-brand-100 disabled:opacity-50 dark:text-brand-300 dark:hover:bg-brand-500/20"
            >
                {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : open ? (
                    <X className="h-4 w-4" />
                ) : (
                    <Pencil className="h-3.5 w-3.5" />
                )}
            </button>
        );
    }

    const search = selectedGroup && editor?.key === selectedGroup.key && (
        <SupplierSearch
            inline
            disabled={busy}
            onSelect={(supplier) => {
                setEditor(null);
                if (supplier.trdr !== selectedGroup.trdr) {
                    onChangeSupplier(selectedGroup.lines, supplier);
                }
            }}
        />
    );

    return (
        <SummaryPanel
            label="Σύνοψη Κεντρικού Εφοδιασμού"
            href="/company-stock-requests"
            title={
                selectedGroup?.supplierName
                    ? `ΠΑΡΑΓΓΕΛΙΑ ΠΡΟΣ ΠΡΟΜΗΘΕΥΤΗ: ${selectedGroup.supplierName}`
                    : "Καλάθι Ανατροφοδοσίας Εταιρίας"
            }
            collapsible
            collapsed={collapsed}
            onToggleCollapse={onToggleCollapse}
            collapseTitle="Απόκρυψη καλαθιού"
            actions={
                onRefresh ? (
                    <button
                        type="button"
                        onClick={onRefresh}
                        disabled={busy}
                        title="Ανανέωση"
                        aria-label="Ανανέωση καλαθιών κεντρικού εφοδιασμού"
                        className="flex h-8 w-8 items-center justify-center rounded-full text-gray-400 transition hover:bg-gray-100 hover:text-gray-600 disabled:cursor-not-allowed disabled:opacity-60 dark:hover:bg-gray-800 dark:hover:text-gray-200"
                    >
                        <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                    </button>
                ) : undefined
            }
            loading={loading}
            error={error}
            asideClassName={collapsed
                ? ""
                : "xl:max-h-full xl:min-h-0 xl:self-stretch"}
            fitContentWhenStacked
            footer={(
                <div className="space-y-3">
                    <div
                        className={[
                            "rounded-xl border px-3 py-3 transition",
                            selectedGroup
                                ? "border-brand-200 bg-brand-50 text-brand-700 shadow-sm dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300"
                                : "border-gray-200 bg-gray-50 text-gray-500 dark:border-gray-800 dark:bg-gray-900/50 dark:text-gray-400",
                        ].join(" ")}
                    >
                        <div className="flex items-center gap-2">
                            <span
                                className={[
                                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
                                    selectedGroup
                                        ? "bg-brand-500 text-white"
                                        : "bg-gray-200 text-gray-400 dark:bg-gray-800",
                                ].join(" ")}
                            >
                                <Truck className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                                <p className="text-[10px] font-bold uppercase tracking-wide">
                                    Επιλεγμένος προμηθευτής
                                </p>
                                <div className="flex items-center gap-1">
                                    <p className="truncate text-xs font-semibold text-gray-900 dark:text-white">
                                        {selectedGroup
                                            ? selectedGroup.supplierName || "Χωρίς όνομα"
                                            : "Επιλέξτε καλάθι προμηθευτή"}
                                    </p>
                                    {selectedGroup && editButton(selectedGroup, "footer")}
                                </div>
                                {selectedGroup && (
                                    <p className="mt-0.5 text-[10px] font-medium tabular-nums opacity-80">
                                        TRDR {selectedGroup.trdr || "—"}
                                        {selectedGroup.supplierCode
                                            ? ` · Κωδικός ${selectedGroup.supplierCode}`
                                            : ""}
                                    </p>
                                )}
                            </div>
                        </div>
                        {editor?.location === "footer" && search}
                    </div>
                    <SummaryPrimaryAction
                        label="Αποστολή SoftOne"
                        loading={isSubmitting}
                        disabled={!selectedGroup?.trdr || busy || !!search}
                        onClick={() => {
                            if (selectedGroup?.trdr) {
                                onSubmitSelectedSupplier(selectedGroup.trdr);
                            }
                        }}
                        icon={<Send className="h-4 w-4" />}
                    />
                </div>
            )}
        >
            {/* <SummaryInfoCard
                label="Κατάστημα"
                title={branchLabel || "—"}
                description="Κεντρικός εφοδιασμός εταιρείας"
                icon={<Warehouse className="h-4 w-4" />}
            /> */}

            {/* <SummaryMetricGrid
                metrics={[
                    {
                        id: "supplier-baskets",
                        label: "Καλάθια TRDR",
                        value: supplierGroups.length,
                        tone: "brand",
                    },
                    {
                        id: "quantity",
                        label: "Ποσότητα",
                        value: totalQuantity,
                    },
                ]}
            /> */}

            <section className="mt-5">
                <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-gray-800 dark:text-white/90">
                        Παραγγελίες ανά Προμηθευτή
                    </p>
                    {supplierGroups.length > 0 && (
                        <span className="text-xs text-gray-400">
                            {supplierGroups.length}{" "}
                            {supplierGroups.length === 1 ? "παραγγελία" : "παραγγελίες"}
                        </span>
                    )}
                </div>

                {lines.length === 0 ? (
                    <div className="mt-4 rounded-2xl border border-dashed border-gray-300 p-6 text-center dark:border-gray-700">
                        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-gray-100 text-gray-400 dark:bg-gray-800 dark:text-gray-500">
                            <Package className="h-5 w-5" />
                        </div>
                        <p className="mt-3 text-sm text-gray-400">
                            Δεν έχουν προστεθεί είδη στο καλάθι.
                        </p>
                    </div>
                ) : (
                    <div
                        className="mt-4 space-y-3"
                        role="radiogroup"
                        aria-label="Επιλογή καλαθιού προμηθευτή για S1"
                    >
                        {supplierGroups.map((group) => {
                            const selected = group.trdr === selectedSupplierTrdr;

                            return (
                                <article
                                    key={group.key}
                                    className={[
                                        "overflow-hidden rounded-2xl border transition",
                                        selected
                                            ? "border-brand-300 bg-brand-50/40 ring-1 ring-brand-100 dark:border-brand-500/50 dark:bg-brand-500/10 dark:ring-brand-500/20"
                                            : "border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-900/40",
                                    ].join(" ")}
                                >
                                    <div className="flex items-start">
                                        <div className="relative flex min-w-0 flex-1 items-start gap-3 p-3">
                                            <button
                                                type="button"
                                                role="radio"
                                                aria-checked={selected}
                                                aria-label={group.supplierName || group.trdr || "Χωρίς προμηθευτή"}
                                                disabled={busy}
                                                onClick={() => {
                                                    setEditor(null);
                                                    onSelectedSupplierTrdrChange(group.trdr);
                                                }}
                                                className="absolute inset-0 rounded-xl focus-visible:outline-offset-[-2px]"
                                            />
                                            <span
                                                className={[
                                                    "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition",
                                                    selected
                                                        ? "border-brand-500 bg-brand-500 text-white"
                                                        : "border-gray-300 bg-white text-transparent dark:border-gray-600 dark:bg-gray-900",
                                                ].join(" ")}
                                            >
                                                <Check className="h-3 w-3" />
                                            </span>

                                            <span className="min-w-0 flex-1">
                                                <span className="flex min-w-0 items-center gap-1.5">
                                                    <Truck className="h-3.5 w-3.5 shrink-0 text-brand-500" />
                                                    <span className="truncate text-sm font-semibold text-gray-800 dark:text-white/90">
                                                        {group.supplierName || "Χωρίς όνομα προμηθευτή"}
                                                    </span>
                                                    {editButton(group, "header")}
                                                </span>
                                                <span className="mt-1 block text-[11px] text-gray-500 dark:text-gray-400">
                                                    TRDR {group.trdr || "—"}
                                                    {group.supplierCode
                                                        ? ` · Κωδικός ${group.supplierCode}`
                                                        : ""}
                                                </span>
                                                <span className="mt-2 flex flex-wrap gap-1.5">
                                                    <span className="rounded-full bg-white px-2 py-1 text-[10px] font-semibold text-gray-600 ring-1 ring-gray-200 dark:bg-gray-900 dark:text-gray-300 dark:ring-gray-700">
                                                        {group.lines.length}{" "}
                                                        {group.lines.length === 1 ? "γραμμή" : "γραμμές"}
                                                    </span>
                                                    <span className="rounded-full bg-white px-2 py-1 text-[10px] font-semibold tabular-nums text-brand-600 ring-1 ring-brand-100 dark:bg-gray-900 dark:text-brand-300 dark:ring-brand-500/20">
                                                        {group.totalQuantity} τεμ.
                                                    </span>
                                                    {selected && (
                                                        <span className="inline-flex items-center gap-1 rounded-full bg-brand-500 px-2 py-1 text-[10px] font-semibold text-white shadow-sm">
                                                            <Truck className="h-3 w-3" />
                                                            Επιλεγμένος προμηθευτής
                                                        </span>
                                                    )}
                                                </span>
                                            </span>

                                            <ChevronDown
                                                className={[
                                                    "mt-1 h-4 w-4 shrink-0 text-gray-400 transition-transform",
                                                    selected ? "rotate-180" : "",
                                                ].join(" ")}
                                            />
                                        </div>
                                        {onRemoveSupplierBasket && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    onRemoveSupplierBasket(
                                                        group.key,
                                                        group.lines
                                                    )
                                                }
                                                disabled={busy}
                                                title="Διαγραφή καλαθιού προμηθευτή"
                                                aria-label={`Διαγραφή καλαθιού ${group.supplierName || group.trdr}`}
                                                className="mr-3 mt-3 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-gray-400 transition hover:bg-red-50 hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                                            >
                                                {removingSupplierBasketKeys?.has(
                                                    group.key
                                                ) ? (
                                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                ) : (
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                )}
                                            </button>
                                        )}
                                    </div>

                                    {selected && editor?.location === "header" && search && (
                                        <div className="px-3 pb-3">{search}</div>
                                    )}

                                    {selected && (
                                        <div className="divide-y divide-gray-100 border-t border-brand-100 bg-white/70 dark:divide-gray-800 dark:border-brand-500/20 dark:bg-gray-950/30">
                                            {group.lines.map((line) => (
                                                <StockBasketLine
                                                    key={line.id}
                                                    idPrefix="company-stock"
                                                    code={line.code}
                                                    name={line.name}
                                                    quantity={line.quantity}
                                                    mtrl={line.mtrl}
                                                    basketId={line.basketId}
                                                    updating={busy}
                                                    onQuantityChange={
                                                        onChangeLineQuantity
                                                            ? (quantity) =>
                                                                onChangeLineQuantity(line, quantity)
                                                            : undefined
                                                    }
                                                />
                                            ))}
                                        </div>
                                    )}
                                </article>
                            );
                        })}
                    </div>
                )}
            </section>
        </SummaryPanel>
    );
}
