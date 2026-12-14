"use client";

import ItemCodeBadge from "@/components/ui/item-code-badge";
import { useLayoutEffect, useMemo, useState } from "react";
import { isAxiosError } from "axios";
import PageBreadcrumb from "@/components/template-components/common/PageBreadCrumb";
import SearchBar from "@/components/search/search-bar";
import ResultsFilterInput from "@/components/search/results-filter-input";
import type { IItem, SimilarItemResult } from "@/lib/interface";
import { Check } from "@/lib/icons/lucide";
import {
    useSearchItemsMutation,
    useSetSimilarItemMutation,
} from "@/hooks/queries/useApiMutations";
import { useSearchSetSimilarStore } from "@/stores/searchSetSimilarStore";
import { similarItemGroup, value } from "@/lib/utils/search-set-similar";
import CopyCodeButton from "@/components/ui/copy-code-button";
import DataTableSelectionCheckbox from "@/components/ui/data-table/data-table-selection-checkbox";
import SimilarAssignmentSummary, {
    activeSelectorClass,
    idleSelectorClass,
    selectorClass,
} from "./similar-assignment-summary";

type SearchSide = "left" | "right";

function ItemDetails({ item }: { item: IItem }) {
    return (
        <>
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                    <div className="flex min-w-0 items-center gap-1.5">
                        <ItemCodeBadge code={item.ITEM_CODE} wrap />
                        <CopyCodeButton code={item.ITEM_CODE} className="h-6 w-6" />
                    </div>
                    <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
                        {value(item.ITEM_DESCR) || "Χωρίς περιγραφή"}
                    </p>
                </div>
                <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                    MTRL {value(item.MTRL) || "—"}
                </span>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                <div>
                    <dt className="text-gray-400">CODE1_0</dt>
                    <dd className="mt-0.5 break-all font-medium text-gray-700 dark:text-gray-200">
                        {value(item.CODE1_0) || "—"}
                    </dd>
                </div>
                <div>
                    <dt className="text-gray-400">CODE2</dt>
                    <dd className="mt-0.5 break-all font-medium text-gray-700 dark:text-gray-200">
                        {value(item.ITEM_CODE2) || "—"}
                    </dd>
                </div>
                <div className="col-span-2">
                    <dt className="text-gray-400">Κωδικός ομοίου / APVCODE</dt>
                    <dd className="mt-0.5 break-all font-medium text-gray-700 dark:text-gray-200">
                        {value(item.ITEM_OMOIO) || "—"}
                    </dd>
                </div>
            </dl>
        </>
    );
}

export default function SearchSetSimilarClient() {
    const leftSearch = useSearchSetSimilarStore((state) => state.leftSearch);
    const setLeftSearch = useSearchSetSimilarStore((state) => state.setLeftSearch);
    const rightSearch = useSearchSetSimilarStore((state) => state.rightSearch);
    const setRightSearch = useSearchSetSimilarStore((state) => state.setRightSearch);
    const leftItems = useSearchSetSimilarStore((state) => state.leftItems);
    const setLeftItems = useSearchSetSimilarStore((state) => state.setLeftItems);
    const rightItems = useSearchSetSimilarStore((state) => state.rightItems);
    const setRightItems = useSearchSetSimilarStore((state) => state.setRightItems);
    const hasSearched = useSearchSetSimilarStore((state) => state.hasSearched);
    const setHasSearchedSide = useSearchSetSimilarStore(
        (state) => state.setHasSearchedSide
    );
    const clearSearchState = useSearchSetSimilarStore((state) => state.clearState);
    useLayoutEffect(() => {
        clearSearchState();
        return clearSearchState;
    }, [clearSearchState]);
    const [selection, setSelection] = useState(() => new Map<string, IItem>());
    const [reference, setReference] = useState<IItem | null>(null);
    const [error, setError] = useState("");
    const [result, setResult] = useState<{
        updated: number;
        unchanged: number;
        rows: (SimilarItemResult & { code: string })[];
    } | null>(null);
    const [textFilter, setTextFilter] = useState("");
    const [rightTextFilter, setRightTextFilter] = useState("");
    const { mutateAsync: searchLeftItems, isPending: isSearchingLeft } =
        useSearchItemsMutation();
    const { mutateAsync: searchRightItems, isPending: isSearchingRight } =
        useSearchItemsMutation();
    const { mutateAsync: setSimilarItem, isPending: saving } = useSetSimilarItemMutation();
    const busy = saving || isSearchingLeft || isSearchingRight;
    const referenceMtrl = value(reference?.MTRL);

    const normalizedTextFilter = textFilter.trim().toLocaleLowerCase("el-GR");
    const filteredLeftItems = useMemo(() => {
        if (!normalizedTextFilter) {
            return leftItems;
        }

        return leftItems.filter((item) =>
            [item.ITEM_CODE, item.ITEM_DESCR, item.MNF_DESCR].some((field) =>
                value(field).toLocaleLowerCase("el-GR").includes(normalizedTextFilter)
            )
        );
    }, [leftItems, normalizedTextFilter]);

    const normalizedRightTextFilter = rightTextFilter
        .trim()
        .toLocaleLowerCase("el-GR");
    const filteredRightItems = useMemo(() => {
        if (!normalizedRightTextFilter) {
            return rightItems;
        }

        return rightItems.filter((item) =>
            [item.ITEM_CODE, item.ITEM_DESCR, item.MNF_DESCR].some((field) =>
                value(field)
                    .toLocaleLowerCase("el-GR")
                    .includes(normalizedRightTextFilter)
            )
        );
    }, [rightItems, normalizedRightTextFilter]);

    const runSearch = async (side: SearchSide) => {
        const term = (side === "left" ? leftSearch : rightSearch).trim();
        if (!term || busy) return;

        if (side === "left") {
            setTextFilter("");
        } else {
            setRightTextFilter("");
        }

        setError("");
        setHasSearchedSide(side, true);

        try {
            const result = await (
                side === "left" ? searchLeftItems(term) : searchRightItems(term)
            );
            const rows = result.success && Array.isArray(result.rows) ? result.rows : [];

            if (side === "left") {
                setLeftItems(rows);
                setSelection((current) => {
                    const next = new Map(current);
                    for (const row of rows) {
                        const key = value(row.MTRL);
                        if (next.has(key)) next.set(key, row);
                    }
                    return next;
                });
            } else {
                setRightItems(rows);
            }

            if (!result.success) {
                setError(result.message || "Η αναζήτηση δεν ολοκληρώθηκε.");
            }
        } catch (requestError) {
            setError(
                requestError instanceof Error
                    ? requestError.message
                    : "Η αναζήτηση δεν είναι διαθέσιμη προσωρινά."
            );
            if (side === "left") {
                setLeftItems([]);
            } else {
                setRightItems([]);
                setRightTextFilter("");
            }
        }
    };

    const changeSelection = (items: IItem[], checked: boolean) => {
        setSelection((current) => {
            const next = new Map(current);
            for (const item of items) {
                const key = value(item.MTRL);
                if (!key || key === referenceMtrl) continue;
                if (checked) next.set(key, item);
                else next.delete(key);
            }
            return next;
        });
    };

    const assignSimilarCodes = async (allowReassign: boolean) => {
        if (!reference || !referenceMtrl || selection.size === 0 || busy) return;
        const group = similarItemGroup(reference);
        if (!group.code1) return;
        setError("");
        setResult(null);

        try {
            const response = await setSimilarItem({
                referenceMtrl,
                group,
                items: Array.from(selection, ([mtrl, item]) => ({
                    mtrl,
                    currentGroup: similarItemGroup(item),
                })),
                allowReassign,
            });

            const outcomes = new Map(response.items.map((item) => [item.mtrl, item]));
            const refreshItem = (item: IItem) => {
                const outcome = outcomes.get(value(item.MTRL));
                const confirmedGroup = !outcome ? undefined
                    : outcome.status === "failed" ? outcome.currentGroup : response.group;
                return confirmedGroup
                    ? { ...item, CODE1_0: confirmedGroup.code1, ITEM_OMOIO: confirmedGroup.apvCode }
                    : item;
            };
            const latest = useSearchSetSimilarStore.getState();
            setLeftItems(latest.leftItems.map(refreshItem));
            setRightItems(latest.rightItems.map(refreshItem));
            setSelection((current) => new Map(Array.from(current)
                .filter(([mtrl]) => !outcomes.has(mtrl) || outcomes.get(mtrl)?.status === "failed")
                .map(([mtrl, item]) => [mtrl, refreshItem(item)])));
            setResult({
                updated: response.items.filter(({ status }) => status === "updated").length,
                unchanged: response.items.filter(({ status }) => status === "unchanged").length,
                rows: response.items.map((outcome) => ({
                    ...outcome,
                    code: selection.get(outcome.mtrl)?.ITEM_CODE || outcome.mtrl,
                })),
            });
        } catch (requestError) {
            const message = isAxiosError<{ message?: string }>(requestError)
                ? requestError.response?.data?.message : undefined;
            setError(message || "Η απάντηση δεν ελήφθη. Η επιλογή διατηρήθηκε. Σε νέα υποβολή θα ελεγχθεί πρώτα η τρέχουσα ομάδα στο ERP.");
        }
    };

    const selectableVisible = filteredLeftItems.filter((item) => {
        const key = value(item.MTRL);
        return Boolean(key && key !== referenceMtrl);
    });
    const visibleSelected = selectableVisible.filter((item) => selection.has(value(item.MTRL))).length;
    const allVisibleSelected = selectableVisible.length > 0 && visibleSelected === selectableVisible.length;
    const failureCount = result?.rows.filter(({ status }) => status === "failed").length ?? 0;

    const emptyMessage = (side: SearchSide, count: number) => {
        if (!hasSearched[side]) {
            return side === "left"
                ? "Αναζητήστε τους κωδικούς που θέλετε να αντιστοιχίσετε."
                : "Αναζητήστε το προϊόν που ανήκει στην ομάδα προορισμού.";
        }
        return count === 0 ? "Δεν βρέθηκαν αποτελέσματα." : "";
    };

    const loadingSide = isSearchingLeft
        ? "left"
        : isSearchingRight
          ? "right"
          : null;

    return (
        <div className="flex min-h-0 flex-col md:min-h-[calc(100dvh-9rem)] lg:h-[calc(100dvh-9rem)] lg:overflow-hidden">
            <div className="shrink-0">
                <PageBreadcrumb pageTitle="Ορισμός Ομοίων Ανταλλακτικών" />
            </div>

            <SimilarAssignmentSummary
                items={[...selection.values()]}
                reference={reference}
                saving={saving}
                busy={busy}
                onRemove={(mtrl) => {
                    const item = selection.get(mtrl);
                    if (item) changeSelection([item], false);
                }}
                onClear={() => setSelection(new Map())}
                onClearReference={() => setReference(null)}
                onConfirm={(allowReassign) => void assignSimilarCodes(allowReassign)}
            />
            {error && (
                <p role="alert" className="mb-4 shrink-0 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
                    {error}
                </p>
            )}
            {result && (
                <section aria-label="Αποτέλεσμα αντιστοίχισης" className={`mb-4 shrink-0 rounded-xl border px-4 py-3 text-sm ${
                    failureCount
                        ? "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-200"
                        : "border-green-200 bg-green-50 text-green-800 dark:border-green-500/25 dark:bg-green-500/10 dark:text-green-200"
                }`}>
                    <p role="status" className="font-semibold">
                        {result.updated} ενημερώθηκαν · {result.unchanged} ήταν ήδη στην ομάδα
                        {failureCount > 0 && ` · ${failureCount} χρειάζονται έλεγχο`}
                    </p>
                    <details className="mt-1" open={failureCount > 0 || undefined}>
                        <summary className="w-fit cursor-pointer text-xs font-medium">Αποτέλεσμα ανά κωδικό</summary>
                        <ul className="mt-2 max-h-24 space-y-1 overflow-auto">
                            {result.rows.map(({ mtrl, code, status, message }) => (
                                <li key={mtrl}>
                                    <strong className="font-mono">{code}</strong>{" · "}
                                    {status === "updated" ? "Ενημερώθηκε" : status === "unchanged"
                                        ? "Ήδη στην ομάδα" : message || "Η αντιστοίχιση δεν επιβεβαιώθηκε."}
                                </li>
                            ))}
                        </ul>
                    </details>
                </section>
            )}

            <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-3">
                <section className="flex min-h-[min(28rem,55dvh)] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3 lg:col-span-2 lg:min-h-0">
                    <header className="shrink-0 border-b border-gray-100 p-5 dark:border-gray-800">
                        <div className="mb-4">
                            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                                Κωδικοί προς ενημέρωση
                            </h2>
                        </div>
                        <SearchBar
                            value={leftSearch}
                            onChange={setLeftSearch}
                            onSearch={() => void runSearch("left")}
                            onClear={() => {
                                setLeftSearch("");
                                setLeftItems([]);
                                setTextFilter("");
                                setHasSearchedSide("left", false);
                            }}
                            placeholder="Κωδικός, όνομα ή περιγραφή..."
                            loading={loadingSide === "left"}
                            clearOnFocus={false}
                        />
                    </header>

                    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                        {emptyMessage("left", leftItems.length) ? (
                            <div className="flex h-full min-h-48 items-center justify-center px-6 text-center text-sm text-gray-500">
                                {emptyMessage("left", leftItems.length)}
                            </div>
                        ) : (
                            <>
                                <div className="z-10 flex shrink-0 flex-wrap items-center gap-2 border-b border-gray-100 bg-white px-4 py-2 dark:border-gray-800 dark:bg-[#0f172a]">
                                    <div className="flex items-center gap-2">
                                        <DataTableSelectionCheckbox
                                            checked={allVisibleSelected}
                                            indeterminate={visibleSelected > 0 && !allVisibleSelected}
                                            onCheckedChange={(checked) => changeSelection(selectableVisible, checked)}
                                            disabled={busy || selectableVisible.length === 0}
                                            ariaLabel="Επιλογή όλων των εμφανιζόμενων κωδικών"
                                        />
                                        <span className="text-xs font-medium text-gray-600 dark:text-gray-300">Όλα τα εμφανιζόμενα</span>
                                    </div>
                                    <p className="truncate text-sm text-gray-500">
                                        {normalizedTextFilter
                                            ? `Βρέθηκαν ${filteredLeftItems.length} από τα ${leftItems.length}`
                                            : `Βρέθηκαν ${leftItems.length} αποτελέσματα`}
                                    </p>

                                    <ResultsFilterInput
                                        value={textFilter}
                                        onChange={setTextFilter}
                                        ariaLabel="Φιλτράρισμα πρώτων αποτελεσμάτων"
                                    />
                                </div>

                                <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-2">
                                    {filteredLeftItems.length === 0 ? (
                                        <div className="flex min-h-48 items-center justify-center px-6 text-center text-sm text-gray-500">
                                            Δεν βρέθηκαν ανταλλακτικά με το επιλεγμένο φίλτρο.
                                        </div>
                                    ) : (
                                        <div className="grid gap-3 xl:grid-cols-2">
                                            {filteredLeftItems.map((item, index) => {
                                                const itemKey = `${value(item.MTRL)}-${index}`;
                                                const mtrl = value(item.MTRL);
                                                const selected = selection.has(mtrl);
                                                const isReference = Boolean(mtrl && mtrl === referenceMtrl);
                                                return (
                                                    <article
                                                        key={itemKey}
                                                        className={`relative rounded-xl border p-4 text-left transition ${
                                                            selected
                                                                ? "border-brand-500 bg-brand-50/60 ring-2 ring-brand-500/15 dark:bg-brand-950/20"
                                                                : "border-gray-200 hover:border-brand-300 hover:shadow-sm dark:border-gray-800"
                                                        }`}
                                                    >
                                                        <ItemDetails item={item} />
                                                        <div className="mt-3 flex items-center gap-2">
                                                            {isReference ? (
                                                                <span className={`${selectorClass} ${activeSelectorClass}`}>Προϊόν αναφοράς</span>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    role="checkbox"
                                                                    aria-checked={selected}
                                                                    aria-label={`Επιλογή ${item.ITEM_CODE}`}
                                                                    disabled={busy || !mtrl}
                                                                    onClick={() => changeSelection([item], !selected)}
                                                                    className={`${selectorClass} ${selected ? activeSelectorClass : idleSelectorClass}`}
                                                                >
                                                                    {selected && <Check aria-hidden="true" className="size-3.5" />}
                                                                    {selected ? "Επιλεγμένο" : "Επιλογή"}
                                                                </button>
                                                            )}
                                                        </div>
                                                    </article>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            </>
                        )}
                    </div>
                </section>

                <section className="flex min-h-[min(24rem,50dvh)] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3 lg:min-h-0">
                    <header className="shrink-0 border-b border-gray-100 p-5 dark:border-gray-800">
                        <div className="mb-4">
                            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                                Προϊόν αναφοράς
                            </h2>
                        </div>
                        <SearchBar
                            value={rightSearch}
                            onChange={setRightSearch}
                            onSearch={() => void runSearch("right")}
                            onClear={() => {
                                setRightSearch("");
                                setRightItems([]);
                                setRightTextFilter("");
                                setHasSearchedSide("right", false);
                            }}
                            placeholder="Αναζήτηση ομοίου..."
                            loading={loadingSide === "right"}
                            clearOnFocus={false}
                        />
                    </header>

                    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                        {emptyMessage("right", rightItems.length) ? (
                            <div className="flex h-full min-h-48 items-center justify-center px-6 text-center text-sm text-gray-500">
                                {emptyMessage("right", rightItems.length)}
                            </div>
                        ) : (
                            <>
                                <div className="z-10 flex shrink-0 flex-wrap items-center gap-2 border-b border-gray-100 bg-white px-4 py-2 dark:border-gray-800 dark:bg-[#0f172a]">
                                    <p className="truncate text-sm text-gray-500">
                                        {normalizedRightTextFilter
                                            ? `Βρέθηκαν ${filteredRightItems.length} από τα ${rightItems.length}`
                                            : `Βρέθηκαν ${rightItems.length} αποτελέσματα`}
                                    </p>

                                    <ResultsFilterInput
                                        value={rightTextFilter}
                                        onChange={setRightTextFilter}
                                        ariaLabel="Φιλτράρισμα αποτελεσμάτων ομοίων"
                                    />
                                </div>

                                <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-2">
                                    {filteredRightItems.length === 0 ? (
                                        <div className="flex min-h-48 items-center justify-center px-6 text-center text-sm text-gray-500">
                                            Δεν βρέθηκαν ανταλλακτικά με το επιλεγμένο φίλτρο.
                                        </div>
                                    ) : (
                                        <div className="space-y-3">
                                            {filteredRightItems.map((item, index) => {
                                                const mtrl = value(item.MTRL);
                                                const selected = Boolean(mtrl && mtrl === referenceMtrl);
                                                const canSelect = Boolean(mtrl && value(item.CODE1_0));
                                                return (
                                                    <article
                                                        key={`${value(item.MTRL)}-${index}`}
                                                        className={`rounded-xl border p-4 transition ${
                                                            selected
                                                                ? "border-brand-500 bg-brand-50/60 ring-2 ring-brand-500/15 dark:bg-brand-950/20"
                                                                : "border-gray-200 dark:border-gray-800"
                                                        }`}
                                                    >
                                                        <ItemDetails item={item} />
                                                        <button
                                                            type="button"
                                                            aria-pressed={selected}
                                                            aria-label={`Προϊόν αναφοράς ${item.ITEM_CODE}`}
                                                            onClick={() => {
                                                                changeSelection([item], false);
                                                                setReference(item);
                                                            }}
                                                            disabled={busy || !canSelect}
                                                            className={`mt-3 ${selectorClass} ${selected ? activeSelectorClass : idleSelectorClass}`}
                                                        >
                                                            {selected && <Check aria-hidden="true" className="size-3.5" />}
                                                            {selected ? "Προϊόν αναφοράς" : canSelect ? "Επιλογή αναφοράς" : "Χωρίς CODE1"}
                                                        </button>
                                                    </article>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            </>
                        )}
                    </div>
                </section>
            </div>
        </div>
    );
}
