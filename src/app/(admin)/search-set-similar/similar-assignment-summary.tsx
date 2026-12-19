"use client";

import { useRef, useState } from "react";
import type { IItem } from "@/lib/interface";
import { GitCompareArrows, Loader2, X } from "@/lib/icons/lucide";
import { getPickingOrderTypeOption } from "@/lib/picking-list";
import {
    hasSimilarGroupConflict,
    sameSimilarGroup,
    similarItemGroup,
    value,
} from "@/lib/utils/search-set-similar";

const selectorBaseClass =
    "inline-flex min-h-8 items-center gap-1.5 px-2.5 py-1 text-xs font-semibold ring-1 ring-inset transition focus-visible:outline-none focus-visible:ring-2 disabled:opacity-50";

export const selectorClass =
    `${selectorBaseClass} rounded-full focus-visible:ring-violet-500/40`;

const internalTransferStyle = getPickingOrderTypeOption("INTERNAL_TRANSFER");
export const activeSelectorClass = internalTransferStyle.tone;

const removableBadgeClass =
    `${selectorClass} ${activeSelectorClass} hover:bg-violet-100 dark:hover:bg-violet-500/20`;

export const idleSelectorClass =
    "bg-white text-gray-600 ring-gray-200 hover:bg-gray-100 dark:bg-gray-900 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-gray-800";

const submitClass =
    `${internalTransferStyle.selectedTone} inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition enabled:hover:bg-violet-700 dark:enabled:hover:bg-violet-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 disabled:cursor-not-allowed disabled:opacity-50`;

type SimilarAssignmentSummaryProps = {
    items: IItem[];
    reference: IItem | null;
    saving: boolean;
    busy: boolean;
    onRemove: (mtrl: string) => void;
    onClear: () => void;
    onClearReference: () => void;
    onConfirm: (allowReassign: boolean) => void;
};

export default function SimilarAssignmentSummary({
    items, reference, saving, busy, onRemove, onClear, onClearReference, onConfirm,
}: SimilarAssignmentSummaryProps) {
    const dialog = useRef<HTMLDialogElement>(null);
    const [allowReassign, setAllowReassign] = useState(false);
    const group = reference ? similarItemGroup(reference) : null;
    const generatesCode1 = value(reference?.CODE1_0) === "0";
    const reassignments = group ? items.filter((item) => {
        const current = similarItemGroup(item);
        return hasSimilarGroupConflict(current, group);
    }).length : 0;
    const canSubmit = Boolean(
        reference && (group?.code1 || generatesCode1) && items.length && !busy
    );

    return (
        <section aria-label="Σύνοψη αντιστοίχισης" className="mb-4 shrink-0 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
            <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(12rem,0.65fr)_auto] lg:items-center">
                <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm font-semibold text-gray-900 dark:text-white">Επιλεγμένοι κωδικοί</h2>
                        <span aria-live="polite" aria-atomic="true" className={`rounded-full px-2 py-0.5 text-xs font-bold ring-1 ring-inset ${activeSelectorClass}`}>
                            {items.length}
                        </span>
                        {items.length > 0 && (
                            <button type="button" disabled={busy} onClick={onClear} className="text-xs font-medium text-gray-600 underline-offset-4 hover:underline disabled:opacity-50 dark:text-gray-300">
                                Καθαρισμός
                            </button>
                        )}
                    </div>
                    {items.length ? (
                        <ul className="flex gap-1.5 overflow-x-auto pb-1">
                            {items.map((item) => (
                                <li key={item.MTRL} className="shrink-0">
                                    <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => onRemove(value(item.MTRL))}
                                        aria-label={`Αφαίρεση ${item.ITEM_CODE}`}
                                        className={`${removableBadgeClass} max-w-48`}
                                    >
                                        <span className="truncate font-mono">{item.ITEM_CODE}</span>
                                        <X aria-hidden="true" className="size-3 shrink-0" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : <p className="text-xs text-gray-500 dark:text-gray-400">Επιλέξτε κωδικούς από τα αποτελέσματα αριστερά.</p>}
                </div>
                <div className="min-w-0 space-y-2 border-t border-gray-100 pt-3 dark:border-gray-800 lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Ομάδα προορισμού</h3>
                        {reference && (
                            <button
                                type="button"
                                disabled={busy}
                                onClick={onClearReference}
                                aria-label="Καθαρισμός επιλογής ομάδας προορισμού"
                                className="text-xs font-medium text-gray-600 underline-offset-4 hover:underline disabled:opacity-50 dark:text-gray-300"
                            >
                                Καθαρισμός
                            </button>
                        )}
                    </div>
                    {reference && group ? (
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                disabled={busy}
                                onClick={onClearReference}
                                aria-label={`Αφαίρεση προϊόντος αναφοράς ${reference.ITEM_CODE}`}
                                className={`${removableBadgeClass} min-w-0 max-w-full`}
                            >
                                <span className="truncate font-mono">{reference.ITEM_CODE}</span>
                                <X aria-hidden="true" className="size-3 shrink-0" />
                            </button>
                            <span className="break-all text-xs text-gray-600 dark:text-gray-300">
                                CODE1 {group.code1 || "Νέο μέσω NEXT_CODE1"}
                            </span>
                        </div>
                    ) : <p className="text-xs text-gray-500 dark:text-gray-400">Επιλέξτε προϊόν αναφοράς δεξιά.</p>}
                </div>
                <button
                    type="button"
                    disabled={!canSubmit}
                    onClick={() => {
                        setAllowReassign(false);
                        dialog.current?.showModal();
                    }}
                    className={submitClass}
                >
                    {saving ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <GitCompareArrows aria-hidden="true" className="size-4" />}
                    {saving ? "Αντιστοίχιση…" : `Αντιστοίχιση${items.length ? ` (${items.length})` : ""}`}
                </button>
            </div>
            <dialog
                ref={dialog}
                aria-labelledby="similar-assignment-title"
                className="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-xl overflow-auto rounded-2xl bg-white p-5 text-gray-900 shadow-xl backdrop:bg-gray-950/50 dark:bg-gray-900 dark:text-white sm:p-6"
            >
                <h2 id="similar-assignment-title" className="text-lg font-semibold">Επιβεβαίωση αντιστοίχισης</h2>
                <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
                    {items.length === 1 ? "Ο επιλεγμένος κωδικός θα συνδεθεί" : `Οι ${items.length} επιλεγμένοι κωδικοί θα συνδεθούν`} με την ομάδα του <strong>{reference?.ITEM_CODE}</strong>.
                </p>
                <dl className="my-4 grid grid-cols-2 gap-3 rounded-xl bg-gray-50 p-3 text-sm dark:bg-gray-800/60">
                    <div><dt className="text-xs text-gray-500 dark:text-gray-400">CODE1</dt><dd className="break-all font-mono font-semibold">{group?.code1 || "Νέο μέσω NEXT_CODE1"}</dd></div>
                    <div><dt className="text-xs text-gray-500 dark:text-gray-400">APVCODE</dt><dd className="break-all font-mono font-semibold">{group?.apvCode || "Κενό"}</dd></div>
                </dl>
                {group && !group.apvCode && (
                    <p className="mb-3 text-sm text-gray-600 dark:text-gray-300">Το προϊόν αναφοράς έχει κενό APVCODE. Η ίδια τιμή θα εφαρμοστεί στους επιλεγμένους κωδικούς.</p>
                )}
                <ul aria-label="Κωδικοί προς αντιστοίχιση" className="max-h-48 divide-y divide-gray-100 overflow-auto rounded-xl border border-gray-200 px-3 dark:divide-gray-800 dark:border-gray-800">
                    {items.map((item) => {
                        const current = similarItemGroup(item);
                        const alreadyLinked = group && sameSimilarGroup(current, group);
                        return (
                            <li key={item.MTRL} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2 text-sm">
                                <span className="break-all font-mono font-semibold text-brand-700 dark:text-brand-300">{item.ITEM_CODE}</span>
                                <span className="break-all text-xs text-gray-600 dark:text-gray-300">
                                    {alreadyLinked ? "Ήδη στην ομάδα" : current.code1 || current.apvCode
                                        ? `Τώρα · CODE1 ${current.code1 || "—"} · APVCODE ${current.apvCode || "—"}`
                                        : "Χωρίς αντιστοίχιση"}
                                </span>
                            </li>
                        );
                    })}
                </ul>
                {reassignments > 0 && (
                    <label className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
                        <input
                            type="checkbox"
                            checked={allowReassign}
                            onChange={(event) => setAllowReassign(event.target.checked)}
                            className="mt-0.5 size-4 shrink-0 rounded border-amber-300 text-brand-600 focus:ring-brand-500"
                        />
                        {reassignments === 1 ? "Επιβεβαιώνω την αλλαγή μίας υπάρχουσας αντιστοίχισης." : `Επιβεβαιώνω την αλλαγή ${reassignments} υπαρχουσών αντιστοιχίσεων.`}
                    </label>
                )}
                <div className="mt-5 flex flex-wrap justify-end gap-2">
                    <button type="button" onClick={() => dialog.current?.close()} className={`${selectorBaseClass} ${idleSelectorClass} min-h-10 rounded-lg px-4 text-sm focus-visible:ring-brand-500/40`}>
                        Ακύρωση
                    </button>
                    <button
                        type="button"
                        disabled={!canSubmit || (reassignments > 0 && !allowReassign)}
                        onClick={() => {
                            dialog.current?.close();
                            onConfirm(allowReassign);
                        }}
                        className={submitClass}
                    >
                        Αποθήκευση αντιστοίχισης
                    </button>
                </div>
            </dialog>
        </section>
    );
}
