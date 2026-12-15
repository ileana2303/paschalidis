"use client";

import { useEffect, useRef, useState } from "react";
import CopyCodeButton from "@/components/ui/copy-code-button";
import DataTableSelectionCheckbox from "@/components/ui/data-table/data-table-selection-checkbox";
import ItemCodeBadge from "@/components/ui/item-code-badge";
import { useCan } from "@/hooks/usePermissions";
import { Loader2, Pencil, X } from "@/lib/icons/lucide";
import { MASS_EDIT_DESCRIPTIONS_PERMISSION } from "@/lib/auth/permissions";
import type { IItem } from "@/lib/interface";
import { saveItemDescriptions, type DescriptionUpdateOutcome } from "./save-item-descriptions";

const GRID_COLUMNS = "sm:grid-cols-[11rem_minmax(0,1fr)_11rem]";

type EditItemSearchResultsProps = {
    items: IItem[];
    busy: boolean;
    onOpenItem: (item: IItem) => void;
    onSavingChange: (saving: boolean) => void;
    onDescriptionSaved: (key: string, description: string) => void;
};

type BatchOutcome = {
    updated: number;
    failed: Extract<DescriptionUpdateOutcome, { success: false }>[];
};

function itemKey(item: IItem) {
    return String(item.MTRL ?? "").trim();
}

export default function EditItemSearchResults({
    items, busy, onOpenItem, onSavingChange, onDescriptionSaved,
}: EditItemSearchResultsProps) {
    const canEditDescriptionsInBulk = useCan()(MASS_EDIT_DESCRIPTIONS_PERMISSION);
    const [selected, setSelected] = useState(() => new Map<string, string>());
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState("");
    const [progress, setProgress] = useState<{ completed: number; total: number } | null>(null);
    const [outcome, setOutcome] = useState<BatchOutcome | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const savingRef = useRef(false);
    const locked = busy || progress !== null;
    const visible = new Map(items.flatMap((item) => {
        const key = itemKey(item);
        return key ? [[key, item.ITEM_CODE || key] as const] : [];
    }));
    const selectedVisible = Array.from(visible.keys()).filter((key) => selected.has(key)).length;
    const hiddenCount = selected.size - selectedVisible;
    const allVisibleSelected = visible.size > 0 && selectedVisible === visible.size;
    const description = draft.trim();

    useEffect(() => {
        if (editing) inputRef.current?.focus();
    }, [editing]);

    function clearSelection() {
        setSelected(new Map());
        setEditing(false);
        setDraft("");
    }

    function changeSelection(entries: Iterable<[string, string]>, checked: boolean) {
        setSelected((current) => {
            const next = new Map(current);
            for (const [key, code] of entries) {
                if (checked) next.set(key, code);
                else next.delete(key);
            }
            return next;
        });
    }

    async function saveDescriptions() {
        if (!canEditDescriptionsInBulk || locked || savingRef.current || !description || selected.size === 0) return;

        const queue = Array.from(selected, ([key, code]) => ({ key, code }));
        const succeeded = new Set<string>();
        const failures: BatchOutcome["failed"] = [];
        const initialProgress = { completed: 0, total: queue.length };
        savingRef.current = true;
        onSavingChange(true);
        setOutcome(null);
        setProgress(initialProgress);

        try {
            await saveItemDescriptions(queue, description, (result) => {
                if (result.success) {
                    succeeded.add(result.key);
                    onDescriptionSaved(result.key, description);
                } else {
                    failures.push(result);
                }
                setProgress({ completed: succeeded.size + failures.length, total: queue.length });
            });
            setOutcome({ updated: succeeded.size, failed: failures });
            if (failures.length === 0) clearSelection();
            else setSelected((current) => new Map([...current].filter(([key]) => !succeeded.has(key))));
        } finally {
            setProgress(null);
            onSavingChange(false);
            savingRef.current = false;
        }
    }

    if (!items.length && !selected.size && !outcome) return null;

    return (
        <div className="space-y-3">
            {canEditDescriptionsInBulk && selected.size > 0 && (
                <div role="group" aria-label="Ενέργειες επιλεγμένων ειδών" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-brand-200 bg-brand-50/45 px-3 py-2 text-gray-600 dark:border-brand-500/25 dark:bg-brand-500/5 dark:text-gray-300">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="rounded-full bg-brand-100 px-2.5 py-1 text-xs font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                            {selected.size} επιλεγμένα
                        </span>
                        <button
                            type="button"
                            disabled={locked}
                            onClick={clearSelection}
                            aria-label="Καθαρισμός επιλογής"
                            title="Καθαρισμός επιλογής"
                            className="inline-flex size-8 items-center justify-center rounded-full text-gray-600 transition enabled:hover:bg-brand-100 focus-visible:outline-2 focus-visible:outline-brand-500 disabled:opacity-50 dark:text-gray-300 dark:enabled:hover:bg-brand-500/20"
                        >
                            <X aria-hidden="true" className="size-4" />
                        </button>
                        {hiddenCount > 0 && <span className="text-xs">{hiddenCount} εκτός τρέχουσας αναζήτησης</span>}
                    </div>
                    <button
                        type="button"
                        disabled={locked}
                        aria-expanded={editing}
                        aria-controls={editing ? "bulk-description-editor" : undefined}
                        onClick={() => setEditing((open) => !open)}
                        className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg bg-white px-3 text-sm font-semibold text-brand-700 ring-1 ring-inset ring-brand-200 transition enabled:hover:bg-brand-100 focus-visible:outline-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-gray-900 dark:text-brand-300 dark:ring-brand-500/30 dark:enabled:hover:bg-brand-500/15"
                    >
                        <Pencil aria-hidden="true" className="size-3.5" />
                        Αλλαγή περιγραφής
                    </button>
                </div>
            )}

            {canEditDescriptionsInBulk && editing && selected.size > 0 && (
                <form
                    id="bulk-description-editor"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void saveDescriptions();
                    }}
                    className="space-y-3 rounded-xl border border-brand-200 bg-brand-50/45 p-4 dark:border-brand-500/25 dark:bg-brand-500/5"
                >
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                        <label htmlFor="bulk-item-description" className="text-sm font-semibold text-gray-900 dark:text-white">
                            Νέα περιγραφή
                        </label>
                        <span id="bulk-description-scope" className="text-xs text-gray-600 dark:text-gray-300">
                            {selected.size === 1 ? "Εφαρμόζεται σε 1 είδος" : `Εφαρμόζεται σε ${selected.size} είδη`}
                        </span>
                    </div>
                    <ul aria-label="Επιλεγμένοι κωδικοί" className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto p-0.5">
                        {Array.from(selected, ([key, code]) => (
                            <li key={key} className="min-w-0">
                                <button
                                    type="button"
                                    disabled={locked}
                                    aria-label={`Αφαίρεση ${code} από την επιλογή`}
                                    onClick={() => changeSelection([[key, code]], false)}
                                    className="inline-flex max-w-56 items-center gap-1.5 rounded-full bg-white px-2.5 py-1 font-mono text-xs font-semibold text-brand-700 ring-1 ring-inset ring-brand-200 enabled:hover:bg-brand-100 disabled:opacity-50 dark:bg-brand-500/10 dark:text-brand-200 dark:ring-brand-500/30 dark:enabled:hover:bg-brand-500/20"
                                >
                                    <span className="truncate">{code}</span>
                                    <X aria-hidden="true" className="size-3 shrink-0" />
                                </button>
                            </li>
                        ))}
                    </ul>
                    <input
                        ref={inputRef}
                        id="bulk-item-description"
                        type="text"
                        aria-describedby="bulk-description-scope"
                        value={draft}
                        onChange={(event) => setDraft(event.target.value)}
                        disabled={locked}
                        required
                        className="min-h-10 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 focus-visible:outline-2 focus-visible:outline-brand-500 disabled:opacity-60 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                    />
                    <div className="flex flex-wrap items-center justify-end gap-2">
                        {progress && (
                            <span role="status" className="mr-auto text-xs text-gray-600 dark:text-gray-300">
                                Επεξεργάστηκαν {progress.completed} από {progress.total}
                            </span>
                        )}
                        <button type="button" disabled={locked} onClick={() => setEditing(false)} className="rounded-lg px-3 py-2 text-sm font-semibold text-gray-700 enabled:hover:bg-white disabled:opacity-50 dark:text-gray-200 dark:enabled:hover:bg-gray-800">
                            Κλείσιμο
                        </button>
                        <button type="submit" disabled={locked || !description} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white enabled:hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50">
                            {progress && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
                            {progress ? "Αποθήκευση…" : selected.size === 1 ? "Εφαρμογή σε 1 είδος" : `Εφαρμογή σε ${selected.size} είδη`}
                        </button>
                    </div>
                </form>
            )}

            {canEditDescriptionsInBulk && outcome && (
                <section
                    aria-label="Αποτέλεσμα μαζικής αλλαγής"
                    className={`rounded-xl border px-4 py-3 text-sm ${outcome.failed.length
                        ? "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-200"
                        : "border-green-200 bg-green-50 text-green-800 dark:border-green-500/25 dark:bg-green-500/10 dark:text-green-200"}`}
                >
                    <p role="status" className="font-semibold">
                        Ενημερώθηκαν {outcome.updated} από {outcome.updated + outcome.failed.length} είδη.
                    </p>
                    {outcome.failed.length > 0 && (
                        <ul className="mt-2 max-h-32 space-y-1 overflow-auto">
                            {outcome.failed.map(({ key, code, message }) => (
                                <li key={key}><strong className="font-mono">{code}</strong> · {message}</li>
                            ))}
                        </ul>
                    )}
                </section>
            )}

            {items.length > 0 && (
                <div className={`items-center gap-3 rounded-xl bg-gray-50 px-3 py-2.5 text-xs font-semibold text-gray-600 dark:bg-gray-800/45 dark:text-gray-300 ${canEditDescriptionsInBulk ? "flex" : "hidden sm:flex"}`}>
                    {canEditDescriptionsInBulk && (
                        <>
                            <DataTableSelectionCheckbox
                                checked={allVisibleSelected}
                                indeterminate={selectedVisible > 0 && !allVisibleSelected}
                                onCheckedChange={(checked) => changeSelection(visible, checked)}
                                ariaLabel="Επιλογή όλων των εμφανιζόμενων ειδών"
                                disabled={locked || visible.size === 0}
                            />
                            <span className="sm:sr-only">Όλα</span>
                        </>
                    )}
                    <div className={`hidden min-w-0 flex-1 items-center gap-4 sm:grid ${GRID_COLUMNS}`}>
                        <span>Κωδικός</span>
                        <span>Περιγραφή</span>
                        <span className="text-right">Κωδικός 2</span>
                    </div>
                </div>
            )}

            {items.map((item) => {
                const key = itemKey(item);
                const checked = canEditDescriptionsInBulk && Boolean(key && selected.has(key));
                return (
                    <div
                        key={item.MTRL}
                        className={`flex items-start gap-3 rounded-xl border transition-colors ${checked
                            ? "border-brand-200 bg-brand-50/35 dark:border-brand-500/30 dark:bg-brand-500/5"
                            : "border-gray-200 dark:border-gray-800"}`}
                    >
                        {canEditDescriptionsInBulk && (
                            <div className="pl-3 pt-4">
                                <DataTableSelectionCheckbox
                                    checked={checked}
                                    onCheckedChange={(next) => changeSelection([[key, item.ITEM_CODE || key]], next)}
                                    ariaLabel={`Επιλογή είδους ${item.ITEM_CODE || key}`}
                                    disabled={locked || !key}
                                />
                            </div>
                        )}
                        <div
                            onClick={() => { if (!locked) onOpenItem(item); }}
                            onKeyDown={(event) => {
                                if (!locked && event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
                                    event.preventDefault();
                                    onOpenItem(item);
                                }
                            }}
                            role="button"
                            aria-disabled={locked}
                            tabIndex={locked ? -1 : 0}
                            className={`grid min-w-0 flex-1 gap-2 py-3 pr-3 text-left transition hover:bg-brand-50/40 dark:hover:bg-brand-950/20 ${canEditDescriptionsInBulk ? "rounded-r-xl" : "rounded-xl pl-3"} ${GRID_COLUMNS} sm:items-start sm:gap-4`}
                        >
                            <div className="min-w-0">
                                <p className="text-xs text-gray-500 sm:hidden">Κωδικός</p>
                                <div className="flex min-w-0 items-center gap-1.5">
                                    <ItemCodeBadge code={item.ITEM_CODE} wrap />
                                    <CopyCodeButton code={item.ITEM_CODE} className="h-6 w-6" />
                                </div>
                            </div>
                            <div className="min-w-0">
                                <p className="text-xs text-gray-500 sm:hidden">Περιγραφή</p>
                                <CopyCodeButton
                                    code={item.ITEM_DESCR}
                                    variant="text"
                                    showConfirmation
                                    wrap
                                    copyLabel={`Αντιγραφή περιγραφής για ${item.ITEM_CODE || key}`}
                                    copiedLabel="Η περιγραφή αντιγράφηκε"
                                    className="font-sans!"
                                />
                            </div>
                            <div className="min-w-0 sm:text-right">
                                <p className="text-xs text-gray-500 sm:hidden">Κωδικός 2</p>
                                <ItemCodeBadge code={item.ITEM_CODE2} wrap />
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
