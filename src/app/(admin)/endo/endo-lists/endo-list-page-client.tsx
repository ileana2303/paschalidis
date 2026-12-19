"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { isAxiosError } from "axios";
import { useQueryClient } from "@tanstack/react-query";
import PageBreadcrumb from "@/components/template-components/common/PageBreadCrumb";
import DataTable from "@/components/ui/data-table/data-table";
import DataTableEmptyState from "@/components/ui/data-table/data-table-empty-state";
import DataTableHeader from "@/components/ui/data-table/data-table-header";
import DataTableMobileToolsMenu from "@/components/ui/data-table/data-table-mobile-tools-menu";
import DataTableSearchBar from "@/components/ui/data-table/data-table-search-bar";
import DataTableSelectionCheckbox from "@/components/ui/data-table/data-table-selection-checkbox";
import QuantitySelect from "@/components/ui/quantity-select";
import NumberBadge from "@/components/ui/data-table/number-badge";
import ItemCodeBadge from "@/components/ui/item-code-badge";
import ItemForensicsButton from "@/components/stock/item-forensics-button";
import ItemForensicsDrawer from "@/components/stock/item-forensics-drawer";
import QuantityControl from "@/components/ui/quantity-control";
import StatusBadge from "@/components/ui/data-table/status-badge";
import {
    Check,
    Loader2,
    Minus,
    Send,
    Trash2,
} from "@/lib/icons/lucide";
import {
    useDeleteBasketItemsMutation,
    useFetchEndoListsMutation,
    useSubmitEndoBasketOrderMutation,
    useUpdateEndoListQtyMutation,
} from "@/hooks/queries/useApiMutations";
import { normalizeBranchCode, resolveBranchName } from "@/lib/auth/branches";
import { getBranchColor } from "@/lib/branch-colors";
import { useAuthStore } from "@/stores/authStore";
import type {
    EndoBasketSubmitLineRoutePayload,
    EndoSubmitGroupResult,
    IEndoListRow,
} from "@/lib/interface";
import toast from "react-hot-toast";
import { useSessionState } from "@/hooks/useSessionState";
import { useLoadOnChange } from "@/hooks/useLoadOnChange";
import { useCan } from "@/hooks/usePermissions";
import { ENDO_NOTIFICATIONS_QUERY_KEY } from "@/lib/notifications";
import {
    QTY_ACTIONS_COLUMN_KEY,
    REQUESTED_QTY_COLUMN_KEY,
    canApproveRowWithQty,
    filterRows,
    formatDateTime,
    getRequestedQtyFromRow,
    getRowKey,
    getTrackedQtyFromRow,
    hasQtyUpdateFields,
    isDateColumnKey,
    isStatusColumnKey,
    parsePositiveValue,
    parseQtyValue,
    resolveEndoFulfillmentBranches,
    type EndoListScope,
} from "@/lib/utils/endo-lists";

interface EndoListPageClientProps {
    scope: EndoListScope;
}

const commonColumns = [
    ["ITEM_CODE", "Κωδικός"],
    ["ITEM_NAME", "Είδος"],
    ["INS_DATE", "Καταχωρήθηκε"],
] as const;

const requestedColumns = [
    ...commonColumns,
    ["BRANCH", "ΕΝΔΟΔΙΑΚΙΝΗΣΗ ΑΠΟ"],
    ["QTY", "Ποσότητα"],
    ["STATUS", "Κατάσταση"],
] as const;

const receivedColumns = [
    ...commonColumns,
    ["TO_BRANCH", "ΕΝΔΟΔΙΑΚΙΝΗΣΗ ΠΡΟΣ"],
    [REQUESTED_QTY_COLUMN_KEY, "Ποσότητα"],
    [QTY_ACTIONS_COLUMN_KEY, "Ενέργειες"],
] as const;

const sendButtonColors =
    "bg-green-600 font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-40";

function renderCell(key: string, value: unknown) {
    if (value == null || value === "") {
        return "—";
    }

    const displayValue = String(value);

    if (isDateColumnKey(key)) {
        return formatDateTime(displayValue);
    }

    if (isStatusColumnKey(key)) {
        return <StatusBadge status={displayValue} />;
    }

    return displayValue;
}

export default function EndoListPageClient({ scope }: EndoListPageClientProps) {
    const can = useCan();
    const [rows, setRows] = useState<IEndoListRow[]>([]);
    const [selectedForensicsItem, setSelectedForensicsItem] =
        useState<IEndoListRow | null>(null);
    const closeForensicsDrawer = useCallback(
        () => setSelectedForensicsItem(null),
        []
    );
    const [loading, setLoading] = useState(true);
    const [warning, setWarning] = useState("");
    const [search, setSearch] = useSessionState(`endo-list-search-${scope}`, "");

    const [editedQtyByRow, setEditedQtyByRow] = useState<Record<string, string>>({});
    const [requestedQtyByRow, setRequestedQtyByRow] = useState<Record<string, number>>({});
    const [finalQtyByRow, setFinalQtyByRow] = useState<Record<string, number>>({});

    const [savingRowKeys, setSavingRowKeys] = useState<Set<string>>(new Set());
    const [submittingRowKeys, setSubmittingRowKeys] = useState<Set<string>>(new Set());
    const [selectedBasketIds, setSelectedBasketIds] = useState<Set<string>>(new Set());
    const [deletingSelectedRows, setDeletingSelectedRows] = useState(false);
    const [submissionResults, setSubmissionResults] = useState<EndoSubmitGroupResult[]>([]);
    const [heldBasketIds, setHeldBasketIds] = useState<Set<string>>(new Set());
    const submitting = useRef(false);
    const confirmationDialog = useRef<HTMLDialogElement>(null);
    const submissionBusy = submittingRowKeys.size > 0;

    const user = useAuthStore((state) => state.user);
    const queryClient = useQueryClient();

    const { mutateAsync: fetchEndoLists } = useFetchEndoListsMutation();
    const { mutateAsync: deleteBasketItems } = useDeleteBasketItemsMutation();
    const { mutateAsync: submitEndoBasketOrder } = useSubmitEndoBasketOrderMutation();
    const { mutateAsync: updateEndoListQty } = useUpdateEndoListQtyMutation();

    const isReceivedScope = scope === "received";

    const currentBranchCode = useMemo(
        () => normalizeBranchCode(user?.mainBranch),
        [user?.mainBranch]
    );

    const hasValidBranch = currentBranchCode.length > 0;

    const listConfig = useMemo(
        () =>
            scope === "requested"
                ? {
                    pageTitle: "Εξερχόμενα Αιτήματα Ενδοδιακίνησης",
                    title: "Λίστα εκκρεμών αιτημάτων ενδοδιακίνησης καταστήματος",
                    subtitle: "Αιτήματα προς άλλα καταστήματα για άμεση ενδοδιακίνηση ανταλλακτικών.",
                }
                : {
                    pageTitle: "Εισερχόμενα Αιτήματα Ενδοδιακίνησης",
                    title: "Διαχείριση αιτημάτων ενδοδιακίνησης προς άλλα καταστήματα",
                    subtitle: "Αιτήματα από άλλα καταστήματα για έλεγχο, ενημέρωση ποσότητας και εκτέλεση ενδοδιακίνησης.",
                },
        [scope]
    );

    const loadRows = useCallback(async () => {
        setLoading(true);
        setWarning("");
        setEditedQtyByRow({});
        setRequestedQtyByRow({});
        setFinalQtyByRow({});
        setSavingRowKeys(new Set());
        setSelectedBasketIds(new Set());

        if (!hasValidBranch) {
            setRows([]);
            toast.error("Δεν βρέθηκε ενεργό κατάστημα στο προφίλ χρήστη");
            setLoading(false);
            return;
        }

        try {
            const data = await fetchEndoLists({
                branch: currentBranchCode,
                scope,
            });

            const nextRows =
                scope === "requested"
                    ? data.requested.rows ?? []
                    : data.received.rows ?? [];

            const nextRequestedQtyByRow: Record<string, number> = {};
            const nextFinalQtyByRow: Record<string, number> = {};

            nextRows.forEach((row, index) => {
                const rowKey = getRowKey(row, index);
                const requestedQty = getTrackedQtyFromRow(row, scope);

                nextRequestedQtyByRow[rowKey] = requestedQty;
                nextFinalQtyByRow[rowKey] = requestedQty;
            });

            setRows(nextRows);
            setRequestedQtyByRow(nextRequestedQtyByRow);
            setFinalQtyByRow(nextFinalQtyByRow);
            setWarning(String(data.message ?? "").trim());
        } catch (err) {
            setRows([]);
            toast.error(
                err instanceof Error
                    ? err.message
                    : "Αποτυχία φόρτωσης λίστας ενδοδιακίνησης"
            );
        } finally {
            setLoading(false);
        }
    }, [currentBranchCode, fetchEndoLists, hasValidBranch, scope]);

    useLoadOnChange(loadRows);

    const filteredRows = useMemo(() => filterRows(rows, search), [rows, search]);

    const tableColumns = isReceivedScope ? receivedColumns : requestedColumns;

    const filteredBasketIds = useMemo(
        () =>
            filteredRows
                .map((row) => String(row.BASKETID ?? row.ID ?? "").trim())
                .filter((id) => id && !heldBasketIds.has(id)),
        [filteredRows, heldBasketIds]
    );
    const selectedVisibleCount = filteredBasketIds.filter((basketId) =>
        selectedBasketIds.has(basketId)
    ).length;
    const allVisibleRowsSelected =
        filteredBasketIds.length > 0 &&
        selectedVisibleCount === filteredBasketIds.length;
    const someVisibleRowsSelected =
        selectedVisibleCount > 0 && !allVisibleRowsSelected;

    const toggleRowSelection = useCallback((basketId: string) => {
        setSelectedBasketIds((current) => {
            const next = new Set(current);

            if (next.has(basketId)) {
                next.delete(basketId);
            } else {
                next.add(basketId);
            }

            return next;
        });
    }, []);

    const toggleAllVisibleRows = useCallback(() => {
        setSelectedBasketIds((current) => {
            const next = new Set(current);

            if (allVisibleRowsSelected) {
                filteredBasketIds.forEach((basketId) => next.delete(basketId));
            } else {
                filteredBasketIds.forEach((basketId) => next.add(basketId));
            }

            return next;
        });
    }, [allVisibleRowsSelected, filteredBasketIds]);

    const handleDeleteSelectedRows = useCallback(async () => {
        const basketIds = Array.from(selectedBasketIds);

        if (basketIds.length === 0 || deletingSelectedRows || submitting.current) {
            return;
        }

        if (!window.confirm(`Διαγραφή ${basketIds.length} επιλεγμένων γραμμών;`)) {
            return;
        }

        setDeletingSelectedRows(true);

        try {
            await deleteBasketItems({
                basketIds,
                tableAction: "ENDO",
                method: "DELETE",
                s1Key: "1305",
            });

            void queryClient.invalidateQueries({ queryKey: ENDO_NOTIFICATIONS_QUERY_KEY });
            await loadRows();

            const message =
                basketIds.length === 1
                    ? "Η επιλεγμένη γραμμή διαγράφηκε."
                    : `Διαγράφηκαν ${basketIds.length} επιλεγμένες γραμμές.`;
            toast.success(message);
        } catch (err) {
            const message =
                err instanceof Error
                    ? err.message
                    : "Αποτυχία διαγραφής επιλεγμένων γραμμών";
            toast.error(message);
        } finally {
            setDeletingSelectedRows(false);
        }
    }, [
        deleteBasketItems,
        deletingSelectedRows,
        loadRows,
        queryClient,
        selectedBasketIds,
    ]);

    const getResolvedQty = useCallback(
        (rowKey: string, row: IEndoListRow) => {
            const draft = editedQtyByRow[rowKey];

            const fallbackQty =
                finalQtyByRow[rowKey] ??
                requestedQtyByRow[rowKey] ??
                getTrackedQtyFromRow(row, scope);

            if (draft === undefined) {
                return fallbackQty;
            }

            if (!draft.trim()) {
                return 0;
            }

            return parseQtyValue(draft);
        },
        [editedQtyByRow, finalQtyByRow, requestedQtyByRow, scope]
    );

    const isQtyChanged = useCallback(
        (rowKey: string, row: IEndoListRow) => {
            if (!(rowKey in editedQtyByRow)) {
                return false;
            }

            const currentQty =
                finalQtyByRow[rowKey] ??
                requestedQtyByRow[rowKey] ??
                getTrackedQtyFromRow(row, scope);

            const editedQty = getResolvedQty(rowKey, row);

            return currentQty !== editedQty;
        },
        [editedQtyByRow, finalQtyByRow, getResolvedQty, requestedQtyByRow, scope]
    );

    const setEditedQuantity = useCallback((rowKey: string, nextQuantity: number) => {
        const normalizedQty = Number.isFinite(nextQuantity)
            ? Math.max(0, Math.floor(nextQuantity))
            : 0;

        setEditedQtyByRow((prev) => ({
            ...prev,
            [rowKey]: String(normalizedQty),
        }));
    }, []);

    const resetEditedQuantity = useCallback((rowKey: string) => {
        setEditedQtyByRow((prev) => {
            const next = { ...prev };
            delete next[rowKey];
            return next;
        });
    }, []);

    const handleQtyUpdate = useCallback(
        async (rowKey: string, row: IEndoListRow, quantityOverride?: number) => {
            const basketId = String(row.BASKETID ?? row.ID ?? "").trim();
            const mtrl = String(row.MTRL ?? "").trim();
            const toBranch =
                String(row.TO_BRANCH ?? "").trim() ||
                (!isReceivedScope ? String(row.BRANCH ?? "").trim() : "");
            const branch =
                String(row.BRANCH ?? "").trim() || String(currentBranchCode).trim();

            if (!basketId || !mtrl || !toBranch) {
                if (quantityOverride != null) {
                    resetEditedQuantity(rowKey);
                }

                toast.error("Λείπουν απαραίτητα στοιχεία γραμμής για ενημέρωση ποσότητας");
                return;
            }

            const nextQty =
                quantityOverride == null
                    ? getResolvedQty(rowKey, row)
                    : Number.isFinite(quantityOverride)
                        ? Math.max(1, Math.floor(quantityOverride))
                        : 1;

            setSavingRowKeys((prev) => new Set(prev).add(rowKey));

            try {
                const data = await updateEndoListQty({
                    basketId,
                    qty: nextQty,
                    mtrl,
                    toBranch,
                    branch,
                    appUserId: user?.username,
                });

                resetEditedQuantity(rowKey);

                setFinalQtyByRow((prev) => ({
                    ...prev,
                    [rowKey]: nextQty,
                }));

                const message =
                    String(data.message ?? "").trim() || "Η ποσότητα ενημερώθηκε"
                toast.success(message);
            } catch (err) {
                if (quantityOverride != null) {
                    resetEditedQuantity(rowKey);
                }

                const message =
                    err instanceof Error
                        ? err.message
                        : "Αποτυχία ενημέρωσης ποσότητας";
                toast.error(message);
            } finally {
                setSavingRowKeys((prev) => {
                    const next = new Set(prev);
                    next.delete(rowKey);
                    return next;
                });
            }
        },
        [
            currentBranchCode,
            getResolvedQty,
            isReceivedScope,
            resetEditedQuantity,
            updateEndoListQty,
            user,
        ]
    );

    const handleRequestedQtyChange = useCallback(
        async (rowKey: string, row: IEndoListRow, nextQuantity: number) => {
            const normalizedQty = Number.isFinite(nextQuantity)
                ? Math.max(1, Math.floor(nextQuantity))
                : 1;

            setEditedQtyByRow((prev) => ({
                ...prev,
                [rowKey]: String(normalizedQty),
            }));

            await handleQtyUpdate(rowKey, row, normalizedQty);
        },
        [handleQtyUpdate]
    );

    const getSubmitItem = (rowKey: string, row: IEndoListRow): EndoBasketSubmitLineRoutePayload | null => {
        const basketId = String(row.BASKETID ?? row.ID ?? "").trim();
        const qty = getResolvedQty(rowKey, row);
        const branches = resolveEndoFulfillmentBranches(row, currentBranchCode);
        if (!branches || heldBasketIds.has(basketId) || isQtyChanged(rowKey, row) || !canApproveRowWithQty(row, qty)) {
            return null;
        }
        return { basketIds: [basketId], mtrl: parsePositiveValue(row.MTRL), qty, ...branches };
    };

    const selectedItems: EndoBasketSubmitLineRoutePayload[] = [];
    const selectedRowKeys: string[] = [];
    const preview = new Map<number, { lines: number; qty: number }>();
    if (isReceivedScope && selectedBasketIds.size > 0) {
        rows.forEach((row, index) => {
            if (!selectedBasketIds.has(String(row.BASKETID ?? row.ID ?? "").trim())) return;
            const rowKey = getRowKey(row, index);
            const item = getSubmitItem(rowKey, row);
            if (!item) return;
            selectedItems.push(item);
            selectedRowKeys.push(rowKey);
            const branch = preview.get(item.requestingBranch) ?? { lines: 0, qty: 0 };
            preview.set(item.requestingBranch, { lines: branch.lines + 1, qty: branch.qty + item.qty });
        });
    }
    const invalidSelection = selectedItems.length !== selectedBasketIds.size;
    const actionsBusy = loading || deletingSelectedRows || savingRowKeys.size > 0 || submissionBusy;

    const submitItems = async (items: EndoBasketSubmitLineRoutePayload[], rowKeys: string[]) => {
        if (submitting.current || actionsBusy || items.length === 0) return;
        submitting.current = true;
        setSubmittingRowKeys(new Set(rowKeys));
        setSubmissionResults([]);
        try {
            const { groups } = await submitEndoBasketOrder({ items });
            setSubmissionResults(groups);
            const completedIds = new Set(groups.filter((group) => group.status === "completed").flatMap((group) => group.basketIds));
            const heldIds = new Set(groups
                .filter((group) => group.status === "unconfirmed" || group.status === "cleanup_pending")
                .flatMap((group) => group.basketIds));
            if (heldIds.size > 0) setHeldBasketIds((previous) => new Set([...previous, ...heldIds]));
            setSelectedBasketIds((previous) => new Set([...previous].filter((id) => !completedIds.has(id) && !heldIds.has(id))));
            setRows((previous) => previous.filter((row) => !completedIds.has(String(row.BASKETID ?? row.ID ?? "").trim())));
            if (groups.some(({ documentId }) => documentId)) {
                void queryClient.invalidateQueries({ queryKey: ENDO_NOTIFICATIONS_QUERY_KEY });
            }
        } catch (error) {
            const apiMessage = isAxiosError<{ message?: string }>(error) ? error.response?.data?.message : undefined;
            if (apiMessage) {
                toast.error(apiMessage);
            } else {
                const heldIds = items.flatMap((item) => item.basketIds);
                setHeldBasketIds((previous) => new Set([...previous, ...heldIds]));
                setSelectedBasketIds((previous) => new Set([...previous].filter((id) => !heldIds.includes(id))));
                setWarning("Η απάντηση της αποστολής χάθηκε. Ελέγξτε το S1 για τις συγκεκριμένες γραμμές πριν από νέα αποστολή.");
            }
        } finally {
            submitting.current = false;
            setSubmittingRowKeys(new Set());
        }
    };

    const bulkSubmitButton = isReceivedScope && (
        <button
            type="button"
            onClick={() => confirmationDialog.current?.showModal()}
            disabled={actionsBusy || invalidSelection || selectedBasketIds.size === 0}
            className={`inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3 text-sm ${sendButtonColors}`}
        >
            {submissionBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Αποστολή επιλεγμένων{selectedBasketIds.size > 0 ? ` (${selectedBasketIds.size})` : ""}
        </button>
    );
    const hiddenSelectionCount = selectedBasketIds.size - selectedVisibleCount;
    const allSelectableIds = isReceivedScope
        ? rows.map((row) => String(row.BASKETID ?? row.ID ?? "").trim()).filter((id) => id && !heldBasketIds.has(id))
        : [];

    return (
        <div>
            <PageBreadcrumb pageTitle={listConfig.pageTitle} />

            {warning && (
                <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400">
                    {warning}
                </div>
            )}

            {submissionResults.length > 0 && (
                <section aria-label="Αποτέλεσμα αποστολής" role="status" className="mb-4 rounded-xl border border-gray-200 bg-white p-4 text-sm dark:border-gray-800 dark:bg-gray-900">
                    <h2 className="font-semibold text-gray-900 dark:text-white">Αποτέλεσμα αποστολής στο S1</h2>
                    <ul className="mt-2 space-y-2">
                        {submissionResults.map((group) => (
                            <li key={`${group.supplyingBranch}:${group.requestingBranch}`} className="text-gray-700 dark:text-gray-200">
                                <span className="font-medium">{resolveBranchName(String(group.requestingBranch))}</span>
                                {" · "}{group.basketIds.length} γραμμές
                                {group.documentId && ` · Παραστατικό ${group.documentId}`}
                                {" · "}{group.status === "completed" ? "Ολοκληρώθηκε" : group.message}
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <dialog
                ref={confirmationDialog}
                aria-labelledby="endo-submit-title"
                className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl bg-white p-5 text-gray-900 shadow-xl backdrop:bg-gray-950/50 dark:bg-gray-900 dark:text-white"
            >
                <h2 id="endo-submit-title" className="text-lg font-semibold">Αποστολή στο S1</h2>
                <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
                    {selectedItems.length} επιλεγμένες γραμμές σε {preview.size} {preview.size === 1 ? "παραστατικό" : "παραστατικά"}.
                    {hiddenSelectionCount > 0 && ` Οι ${hiddenSelectionCount} από αυτές είναι εκτός των αποτελεσμάτων αναζήτησης.`}
                </p>
                <ul className="my-4 divide-y divide-gray-200 rounded-xl border border-gray-200 px-3 dark:divide-gray-800 dark:border-gray-800">
                    {Array.from(preview, ([branch, summary]) => (
                        <li key={branch} className="flex flex-wrap justify-between gap-x-3 py-3 text-sm">
                            <span className="font-medium">{resolveBranchName(String(branch))}</span>
                            <span>{summary.lines} γραμμές · {summary.qty} τεμ.</span>
                        </li>
                    ))}
                </ul>
                <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => confirmationDialog.current?.close()} className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium dark:border-gray-700">
                        Ακύρωση
                    </button>
                    <button
                        type="button"
                        disabled={actionsBusy || invalidSelection || selectedItems.length === 0}
                        onClick={() => {
                            confirmationDialog.current?.close();
                            void submitItems(selectedItems, selectedRowKeys);
                        }}
                        className={`rounded-xl px-4 py-2 text-sm ${sendButtonColors}`}
                    >
                        Αποστολή
                    </button>
                </div>
            </dialog>

            <div className="grid gap-4">
                <DataTable>
                    <DataTableHeader
                        title={listConfig.title}
                        description={listConfig.subtitle}
                        count={rows.length}
                        collapseDescriptionOnMobile
                        action={
                            <>
                                <div className="flex w-full items-center gap-2 lg:hidden">
                                    <DataTableSearchBar
                                        compact
                                        className="min-w-0 flex-1"
                                        value={search}
                                        onChange={setSearch}
                                        onRefresh={loadRows}
                                        isRefreshing={loading}
                                        refreshDisabled={actionsBusy}
                                        placeholder="Αναζήτηση..."
                                    />
                                    <DataTableMobileToolsMenu ariaLabel="Ενέργειες λίστας">
                                        <button
                                            type="button"
                                            onClick={() => void handleDeleteSelectedRows()}
                                            disabled={
                                                selectedBasketIds.size === 0 ||
                                                deletingSelectedRows ||
                                                loading ||
                                                savingRowKeys.size > 0 ||
                                                submittingRowKeys.size > 0
                                            }
                                            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-3 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:border-gray-200 disabled:text-gray-300 dark:border-red-500/30 dark:bg-gray-900 dark:text-red-400 dark:hover:bg-red-500/10 dark:disabled:border-gray-700 dark:disabled:text-gray-600"
                                        >
                                            {deletingSelectedRows ? (
                                                <Loader2 className="h-4 w-4 animate-spin" />
                                            ) : (
                                                <Trash2 className="h-4 w-4" />
                                            )}
                                            Διαγραφή επιλεγμένων
                                            {selectedBasketIds.size > 0
                                                ? ` (${selectedBasketIds.size})`
                                                : ""}
                                        </button>
                                    </DataTableMobileToolsMenu>
                                </div>
                                <div className="hidden w-full flex-col gap-2 sm:flex-row sm:items-center lg:flex">
                                    {bulkSubmitButton}
                                    <button
                                        type="button"
                                        onClick={() => void handleDeleteSelectedRows()}
                                        disabled={
                                            selectedBasketIds.size === 0 ||
                                            deletingSelectedRows ||
                                            loading ||
                                            savingRowKeys.size > 0 ||
                                            submittingRowKeys.size > 0
                                        }
                                        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-3 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:border-gray-200 disabled:text-gray-300 dark:border-red-500/30 dark:bg-gray-900 dark:text-red-400 dark:hover:bg-red-500/10 dark:disabled:border-gray-700 dark:disabled:text-gray-600"
                                    >
                                        {deletingSelectedRows ? (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                        ) : (
                                            <Trash2 className="h-4 w-4" />
                                        )}
                                        Διαγραφή επιλεγμένων
                                        {selectedBasketIds.size > 0
                                            ? ` (${selectedBasketIds.size})`
                                            : ""}
                                    </button>
                                    <DataTableSearchBar
                                        value={search}
                                        onChange={setSearch}
                                        onRefresh={loadRows}
                                        isRefreshing={loading}
                                        refreshDisabled={actionsBusy}
                                        placeholder="Αναζήτηση..."
                                    />
                                </div>
                            </>
                        }
                    />

                    {isReceivedScope && selectedBasketIds.size > 0 && (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-gray-100 px-4 py-2 text-sm text-gray-600 dark:border-gray-800 dark:text-gray-300">
                            <span>{selectedBasketIds.size} επιλεγμένες{hiddenSelectionCount > 0 && ` · ${hiddenSelectionCount} εκτός αναζήτησης`}</span>
                            {allSelectableIds.length > selectedBasketIds.size && allSelectableIds.length > filteredBasketIds.length && (
                                <button type="button" disabled={actionsBusy} onClick={() => setSelectedBasketIds(new Set(allSelectableIds))} className="font-medium underline disabled:opacity-50">
                                    Επιλογή όλων ({allSelectableIds.length})
                                </button>
                            )}
                            <button type="button" disabled={actionsBusy} onClick={() => setSelectedBasketIds(new Set())} className="font-medium underline disabled:opacity-50">
                                Εκκαθάριση επιλογής
                            </button>
                            <div className="my-1 flex w-full lg:hidden">{bulkSubmitButton}</div>
                            {invalidSelection && <span role="status">Ελέγξτε και αποθηκεύστε τις ποσότητες των επιλεγμένων γραμμών ή αφαιρέστε τις μη έγκυρες από την επιλογή.</span>}
                        </div>
                    )}

                    {loading ? (
                        <div className="flex items-center justify-center px-5 py-20 text-gray-500 dark:text-gray-400">
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Φόρτωση λίστας...
                        </div>
                    ) : rows.length === 0 ? (
                        <DataTableEmptyState
                            icon={<Check className="h-7 w-7" />}
                            title="Δεν υπάρχουν ενεργά αιτήματα Ενδοδιακίνησης"
                            description="Δεν υπάρχουν διαθέσιμες γραμμές ενδοδιακίνησης για το επιλεγμένο scope."
                        />
                    ) : filteredRows.length === 0 ? (
                        <DataTableEmptyState
                            icon={<Minus className="h-7 w-7" />}
                            title="Δεν βρέθηκαν αποτελέσματα"
                            description="Η αναζήτηση δεν επέστρεψε γραμμές για τα φίλτρα που δώσατε."
                        />
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-100 text-sm dark:divide-gray-800">
                                <thead className="sticky top-0 z-10 bg-gray-50 dark:bg-gray-950">
                                    <tr>
                                        <th className="w-12 px-4 py-3 text-left">
                                            <DataTableSelectionCheckbox
                                                ariaLabel="Επιλογή όλων των ορατών γραμμών"
                                                checked={allVisibleRowsSelected}
                                                indeterminate={someVisibleRowsSelected}
                                                onCheckedChange={toggleAllVisibleRows}
                                                disabled={actionsBusy || filteredBasketIds.length === 0}
                                            />
                                        </th>
                                        {tableColumns.map(([column, label]) => (
                                            <th
                                                key={column}
                                                className="whitespace-nowrap px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500"
                                            >
                                                {label}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>

                                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                                    {filteredRows.map((row, index) => {
                                        const rowKey = getRowKey(row, index);
                                        const basketId = String(
                                            row.BASKETID ?? row.ID ?? ""
                                        ).trim();
                                        const canEditQty =
                                            isReceivedScope && hasQtyUpdateFields(row);
                                        const canEditRequestedQty =
                                            !isReceivedScope &&
                                            hasQtyUpdateFields(row, true);

                                        const requestedQty =
                                            requestedQtyByRow[rowKey] ??
                                            getRequestedQtyFromRow(row);

                                        return (
                                            <tr
                                                key={rowKey}
                                                className="transition hover:bg-gray-50 dark:hover:bg-white/[0.04]"
                                            >
                                                <td className="px-4 py-3 align-middle">
                                                    <DataTableSelectionCheckbox
                                                        ariaLabel={`Επιλογή γραμμής ${basketId || rowKey}`}
                                                        checked={
                                                            basketId.length > 0 &&
                                                            selectedBasketIds.has(basketId)
                                                        }
                                                        onCheckedChange={() =>
                                                            toggleRowSelection(basketId)
                                                        }
                                                        disabled={
                                                            !basketId || actionsBusy || heldBasketIds.has(basketId)
                                                        }
                                                    />
                                                </td>
                                                {tableColumns.map(([column]) => {
                                                    if (
                                                        isReceivedScope &&
                                                        column === REQUESTED_QTY_COLUMN_KEY
                                                    ) {
                                                        return (
                                                            <td
                                                                key={`${rowKey}-${column}`}
                                                                className="whitespace-nowrap px-4 py-3 text-sm text-gray-700 dark:text-gray-200"
                                                            >
                                                                <NumberBadge
                                                                    value={requestedQty}
                                                                    variant="brand"
                                                                    className="min-w-[64px]"
                                                                />
                                                            </td>
                                                        );
                                                    }

                                                    if (!isReceivedScope && column === "QTY") {
                                                        const rowSaving = savingRowKeys.has(rowKey);
                                                        const currentQuantity = getResolvedQty(rowKey, row);

                                                        return (
                                                            <td
                                                                key={`${rowKey}-${column}`}
                                                                className="whitespace-nowrap px-4 py-3 text-sm text-gray-700 dark:text-gray-200"
                                                            >
                                                                <div className="flex w-24 items-center gap-2">
                                                                    <QuantitySelect
                                                                        id={`endo-list-requested-qty-${rowKey}`}
                                                                        value={Number.isFinite(currentQuantity) ? currentQuantity : 1}
                                                                        onChange={(nextQuantity) =>
                                                                            void handleRequestedQtyChange(
                                                                                rowKey,
                                                                                row,
                                                                                nextQuantity
                                                                            )
                                                                        }
                                                                        disabled={
                                                                            rowSaving ||
                                                                            !canEditRequestedQty
                                                                        }
                                                                        className="w-full"
                                                                    />

                                                                    {rowSaving && (
                                                                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-brand-500" />
                                                                    )}
                                                                </div>
                                                            </td>
                                                        );
                                                    }

                                                    if (
                                                        isReceivedScope &&
                                                        column === QTY_ACTIONS_COLUMN_KEY
                                                    ) {
                                                        if (!canEditQty) {
                                                            return (
                                                                <td
                                                                    key={`${rowKey}-${column}`}
                                                                    className="whitespace-nowrap px-4 py-3 text-sm text-gray-500 dark:text-gray-400"
                                                                >
                                                                    —
                                                                </td>
                                                            );
                                                        }

                                                        const rowSaving = savingRowKeys.has(rowKey);
                                                        const rowSubmitting =
                                                            submittingRowKeys.has(rowKey);
                                                        const resolvedQty = getResolvedQty(rowKey, row);
                                                        const qtyChanged = isQtyChanged(rowKey, row);
                                                        const canApproveWithResolvedQty =
                                                            Boolean(getSubmitItem(rowKey, row));
                                                        const rowBusy = rowSaving || submissionBusy || deletingSelectedRows;

                                                        if (heldBasketIds.has(basketId)) {
                                                            return (
                                                                <td key={`${rowKey}-${column}`} className="px-4 py-3 text-sm font-medium text-amber-700 dark:text-amber-300">
                                                                    Χρειάζεται έλεγχος στο S1
                                                                </td>
                                                            );
                                                        }

                                                        return (
                                                            <td
                                                                key={`${rowKey}-${column}`}
                                                                className="whitespace-nowrap px-4 py-3 text-sm text-gray-700 dark:text-gray-200"
                                                            >
                                                                <div className="flex items-center gap-1">
                                                                    <QuantityControl
                                                                        value={resolvedQty}
                                                                        onChange={(nextQty) => setEditedQuantity(rowKey, nextQty)}
                                                                        min={0}
                                                                        size="sm"
                                                                        placeholder="0"
                                                                        displayZeroAsEmpty
                                                                        disabled={rowBusy}
                                                                        className={
                                                                            qtyChanged
                                                                                ? "border-brand-300 ring-1 ring-brand-200 dark:border-brand-500/50 dark:ring-brand-500/20"
                                                                                : ""
                                                                        }
                                                                    />

                                                                    <button
                                                                        type="button"
                                                                        title="Ενημέρωση ποσότητας"
                                                                        aria-label="Ενημέρωση ποσότητας"
                                                                        onClick={() => void handleQtyUpdate(rowKey, row)}
                                                                        disabled={rowBusy || !qtyChanged}
                                                                        className="ml-1 inline-flex h-8 items-center justify-center gap-1 rounded-md bg-brand-500 px-2 text-xs font-semibold text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-40"
                                                                    >
                                                                        {rowSaving ? (
                                                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                                        ) : (
                                                                            <Check className="h-3.5 w-3.5" />
                                                                        )}
                                                                    </button>

                                                                    <button
                                                                        type="button"
                                                                        title="Αποστολή SALDOC"
                                                                        aria-label="Αποστολή SALDOC"
                                                                        onClick={() => {
                                                                            const item = getSubmitItem(rowKey, row);
                                                                            if (item) void submitItems([item], [rowKey]);
                                                                        }}
                                                                        disabled={
                                                                            actionsBusy ||
                                                                            !canApproveWithResolvedQty
                                                                        }
                                                                        className={`inline-flex h-8 items-center justify-center gap-1 rounded-md px-2 text-xs ${sendButtonColors}`}
                                                                    >
                                                                        {rowSubmitting ? (
                                                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                                        ) : (
                                                                            <Send className="h-3.5 w-3.5" />
                                                                        )}
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        );
                                                    }

                                                    if (column === "BRANCH" || column === "TO_BRANCH") {
                                                        const branchCode = normalizeBranchCode(
                                                            isReceivedScope && column === "TO_BRANCH"
                                                                ? resolveEndoFulfillmentBranches(row, currentBranchCode)?.requestingBranch ?? row[column]
                                                                : row[column]
                                                        );

                                                        return (
                                                            <td
                                                                key={`${rowKey}-${column}`}
                                                                className="whitespace-nowrap px-4 py-3 text-sm"
                                                            >
                                                                {branchCode ? (
                                                                    <span
                                                                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${getBranchColor(branchCode)}`}
                                                                    >
                                                                        {resolveBranchName(branchCode)}
                                                                    </span>
                                                                ) : (
                                                                    "—"
                                                                )}
                                                            </td>
                                                        );
                                                    }

                                                    if (column === "ITEM_CODE") {
                                                        const code = String(row[column] ?? row.MTRL ?? "").trim();
                                                        const canOpenForensics =
                                                            can("statistics") &&
                                                            Boolean(String(row.MTRL ?? "").trim());

                                                        return (
                                                            <td
                                                                key={`${rowKey}-${column}`}
                                                                className="whitespace-nowrap px-4 py-3 align-middle"
                                                            >
                                                                {canOpenForensics ? (
                                                                    <ItemForensicsButton
                                                                        code={code}
                                                                        onClick={() => setSelectedForensicsItem(row)}
                                                                    />
                                                                ) : (
                                                                    <span className="inline-flex items-center gap-1.5">
                                                                        <ItemCodeBadge code={code} />
                                                                    </span>
                                                                )}
                                                            </td>
                                                        );
                                                    }

                                                    const value = column === "ITEM_NAME"
                                                        ? row.ITEM_NAME || row.ITEM_DESCR
                                                        : column === "STATUS"
                                                            ? row.STATUS || row.STATUS_LABEL
                                                            : row[column];

                                                    return (
                                                        <td
                                                            key={`${rowKey}-${column}`}
                                                            className="whitespace-nowrap px-4 py-3 text-sm text-gray-700 dark:text-gray-200"
                                                        >
                                                            {renderCell(column, value)}
                                                        </td>
                                                    );
                                                })}
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </DataTable>
            </div>
            {selectedForensicsItem && currentBranchCode && can("statistics") && (
                <ItemForensicsDrawer
                    key={`${selectedForensicsItem.MTRL}-${currentBranchCode}`}
                    item={{
                        MTRL: String(selectedForensicsItem.MTRL ?? "").trim(),
                        CODE: String(selectedForensicsItem.ITEM_CODE ?? selectedForensicsItem.MTRL ?? "").trim(),
                        NAME: String(selectedForensicsItem.ITEM_NAME ?? selectedForensicsItem.ITEM_DESCR ?? "").trim(),
                    }}
                    days={1}
                    branch={currentBranchCode}
                    onClose={closeForensicsDrawer}
                />
            )}
        </div>
    );
}
