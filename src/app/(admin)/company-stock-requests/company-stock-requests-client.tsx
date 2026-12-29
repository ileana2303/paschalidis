"use client";

import { Fragment, useCallback, useMemo, useRef, useState, type DragEvent } from "react";
import PageBreadcrumb from "@/components/template-components/common/PageBreadCrumb";
import DataTable from "@/components/ui/data-table/data-table";
import DataTableEmptyState from "@/components/ui/data-table/data-table-empty-state";
import DataTableHeader from "@/components/ui/data-table/data-table-header";
import DataTableMobileToolsMenu from "@/components/ui/data-table/data-table-mobile-tools-menu";
import DataTableSearchBar from "@/components/ui/data-table/data-table-search-bar";
import DataTableSelectionCheckbox from "@/components/ui/data-table/data-table-selection-checkbox";
import ItemCodeBadge from "@/components/ui/item-code-badge";
import ItemForensicsButton from "@/components/stock/item-forensics-button";
import ItemForensicsDrawer from "@/components/stock/item-forensics-drawer";
import { stockTableLayout } from "@/components/stock/stock-table-layout";
import { Modal } from "@/components/ui/modal";
import QuantitySelect from "@/components/ui/quantity-select";
import {
    ChevronDown,
    GripVertical,
    ListChevronsDownUp,
    ListChevronsUpDown,
    Loader2,
    Send,
    ShoppingCart,
    Trash2,
} from "@/lib/icons/lucide";
import type { IStockRequestListRow } from "@/lib/interface";
import {
    useFetchStockRequestsMutation,
    useSubmitSupplierBasketOrderMutation,
    useUpdateStockRequestMutation,
} from "@/hooks/queries/useApiMutations";
import { useRequestListIntervalRefresh } from "@/hooks/queries/useRequestListIntervalRefresh";
import { useLoadOnChange } from "@/hooks/useLoadOnChange";
import { useSessionState } from "@/hooks/useSessionState";
import { useAuthStore } from "@/stores/authStore";
import { useCan } from "@/hooks/usePermissions";
import { normalizeBranchCode } from "@/lib/auth/branches";
import { useSupplierBasketSync } from "@/hooks/queries/useSupplierBasketSync";
import { formatDateTime, getSupplierBasketQuantity } from "@/lib/utils/stock-requests";
import toast from "react-hot-toast";

type SupplierBasketGroup = {
    key: string;
    trdr: string;
    name: string;
    code: string;
    rows: IStockRequestListRow[];
    requestedQty: number;
};

type DeleteTarget = "baskets" | { supplierKey: string; rowId?: string };
type BasketLineSource = { basketId: string; supplierKey: string };
type MoveLineSelection = { source: BasketLineSource; destinationKey: string };

function isMoveDestination(source: BasketLineSource, group: SupplierBasketGroup) {
    return source.supplierKey !== group.key && /^[1-9]\d*$/.test(group.trdr);
}

function DeleteSelectedButton({
    count,
    disabled,
    loading,
    onClick,
    label,
    className,
}: {
    count: number;
    disabled: boolean;
    loading: boolean;
    onClick: () => void;
    label: string;
    className: string;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled || count === 0}
            className={`inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-red-200 bg-white px-3 font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:border-gray-200 disabled:text-gray-300 dark:border-red-500/30 dark:bg-gray-900 dark:text-red-400 dark:hover:bg-red-500/10 dark:disabled:border-gray-700 dark:disabled:text-gray-600 ${className}`}
        >
            {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
                <Trash2 className="h-4 w-4" aria-hidden="true" />
            )}
            {label}{count > 0 ? ` (${count})` : ""}
        </button>
    );
}

function normalizedValue(value: string | null | undefined) {
    return String(value ?? "").trim();
}

function getLocalIsoDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function sortBasketRows(rows: IStockRequestListRow[]) {
    return [...rows].sort((first, second) => {
        const dateDifference = second.INS_DATE.localeCompare(first.INS_DATE);

        if (dateDifference !== 0) return dateDifference;

        return Number(second.BASKETID) - Number(first.BASKETID);
    });
}

function groupRowsBySupplier(rows: IStockRequestListRow[]): SupplierBasketGroup[] {
    const groups = new Map<string, SupplierBasketGroup>();

    for (const row of rows) {
        const supplierName = normalizedValue(row.TRDR_NAME) || "Χωρίς προμηθευτή";
        const supplierCode = normalizedValue(row.TRDR_CODE) || "—";
        const supplierTrdr = normalizedValue(row.TRDR);
        const key =
            supplierTrdr ||
            normalizedValue(row.TRDR_CODE) ||
            supplierName;
        const existing = groups.get(key);

        if (existing) {
            existing.rows.push(row);
            existing.requestedQty += getSupplierBasketQuantity(row);
            continue;
        }

        groups.set(key, {
            key,
            trdr: supplierTrdr,
            name: supplierName,
            code: supplierCode,
            rows: [row],
            requestedQty: getSupplierBasketQuantity(row),
        });
    }

    return Array.from(groups.values())
        .map((group) => ({ ...group, rows: sortBasketRows(group.rows) }))
        .sort((first, second) => first.name.localeCompare(second.name, "el-GR"));
}

export default function CompanyStockRequestsClient() {
    const can = useCan();
    const user = useAuthStore((state) => state.user);
    const currentBranchCode = useMemo(
        () => normalizeBranchCode(user?.mainBranch),
        [user?.mainBranch]
    );
    const { mutateAsync: fetchStockRequests } = useFetchStockRequestsMutation();
    const { mutateAsync: updateStockRequest } = useUpdateStockRequestMutation();
    const { mutateAsync: submitSupplierBasketOrder } =
        useSubmitSupplierBasketOrderMutation();
    const [rows, setRows] = useState<IStockRequestListRow[]>([]);
    const [selectedForensicsItem, setSelectedForensicsItem] =
        useState<IStockRequestListRow | null>(null);
    const closeForensicsDrawer = useCallback(
        () => setSelectedForensicsItem(null),
        []
    );
    const [loading, setLoading] = useState(true);
    const [expandedSupplierKeys, setExpandedSupplierKeys] = useState<Set<string>>(
        new Set()
    );
    const [expandedRowIds, setExpandedRowIds] = useState<Set<string>>(new Set());
    const [selectedSupplierKeys, setSelectedSupplierKeys] = useState<Set<string>>(
        new Set()
    );
    const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(new Set());
    const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
    const isDeleting = deleteTarget !== null;
    const [draggedLine, setDraggedLine] = useState<BasketLineSource | null>(null);
    const [dropSupplierKey, setDropSupplierKey] = useState<string | null>(null);
    const [moveSelection, setMoveSelection] = useState<MoveLineSelection | null>(null);
    const [movingLineId, setMovingLineId] = useState<string | null>(null);
    const [updatingBasketIds, setUpdatingBasketIds] = useState<Set<string>>(
        new Set()
    );
    const [sendingSupplierKeys, setSendingSupplierKeys] = useState<Set<string>>(
        new Set()
    );
    const [searchTerm, setSearchTerm] = useSessionState(
        "company-stock-requests-search",
        ""
    );

    const requestId = useRef(0);
    const refreshRows = useCallback(async () => {
        const id = ++requestId.current;
        try {
            const data = currentBranchCode
                ? await fetchStockRequests({ branch: currentBranchCode, origin: "PASCHALIDIS" })
                : { rows: [] };
            const nextRows = sortBasketRows(data.rows ?? []);
            if (id === requestId.current) setRows(nextRows);
            return nextRows;
        } catch (error) {
            if (id === requestId.current) {
                toast.error(error instanceof Error
                    ? error.message
                    : "Αποτυχία ανανέωσης καλαθιών ανατροφοδοσίας εταιρίας.");
            }
        } finally {
            if (id === requestId.current) setLoading(false);
        }
    }, [currentBranchCode, fetchStockRequests]);

    const loadRows = useCallback(async () => {
        setLoading(true);
        setRows([]);
        setExpandedSupplierKeys(new Set());
        setExpandedRowIds(new Set());
        setSelectedSupplierKeys(new Set());
        setSelectedRowIds(new Set());
        setDraggedLine(null);
        setDropSupplierKey(null);
        setMoveSelection(null);
        await refreshRows();
    }, [refreshRows]);

    const refreshAfterBasketChange = useSupplierBasketSync(currentBranchCode, refreshRows);
    useLoadOnChange(loadRows);
    useRequestListIntervalRefresh({
        enabled: Boolean(currentBranchCode),
        refetch: refreshRows,
    });

    const allSupplierGroups = useMemo(() => groupRowsBySupplier(rows), [rows]);

    const supplierGroups = useMemo(() => {
        const query = searchTerm.trim().toLowerCase();

        if (!query) return allSupplierGroups;

        return allSupplierGroups.filter((group) =>
            [
                group.name,
                group.code,
                group.trdr,
                ...group.rows.flatMap((row) => [
                    row.BASKETID,
                    row.MTRL,
                    row.ITEM_CODE,
                    row.ITEM_NAME,
                ]),
            ]
                .join(" ")
                .toLowerCase()
                .includes(query)
        );
    }, [allSupplierGroups, searchTerm]);

    const visibleLineCount = useMemo(
        () =>
            supplierGroups.reduce(
                (total, group) => total + group.rows.length,
                0
            ),
        [supplierGroups]
    );

    const totalRequestedQty = useMemo(
        () =>
            supplierGroups.reduce(
                (total, group) => total + group.requestedQty,
                0
            ),
        [supplierGroups]
    );

    const areAllSupplierBasketsExpanded =
        supplierGroups.length > 0 &&
        supplierGroups.every((group) => expandedSupplierKeys.has(group.key));
    const selectedGroups = supplierGroups.filter((group) =>
        selectedSupplierKeys.has(group.key)
    );
    const areAllVisibleBasketsSelected =
        supplierGroups.length > 0 && selectedGroups.length === supplierGroups.length;
    const basketActionsDisabled =
        isDeleting ||
        movingLineId !== null ||
        sendingSupplierKeys.size > 0 ||
        updatingBasketIds.size > 0;
    const moveDestinations = moveSelection
        ? allSupplierGroups.filter((group) => isMoveDestination(moveSelection.source, group))
        : [];
    const closeMoveSelection = useCallback(() => {
        if (movingLineId === null) setMoveSelection(null);
    }, [movingLineId]);

    const clearLineDrag = () => {
        setDraggedLine(null);
        setDropSupplierKey(null);
    };

    const handleMoveLine = async (source: BasketLineSource, destination: SupplierBasketGroup) => {
        if (basketActionsDisabled || !isMoveDestination(source, destination)) return;

        const row = allSupplierGroups
            .find((group) => group.key === source.supplierKey)
            ?.rows.find((item) => item.BASKETID === source.basketId);
        const basketId = Number(source.basketId);
        const quantity = row ? getSupplierBasketQuantity(row) : 0;
        if (!row || !Number.isSafeInteger(basketId) || basketId <= 0 ||
            !Number.isSafeInteger(quantity) || quantity <= 0) {
            toast.error("Η γραμμή καλαθιού δεν είναι διαθέσιμη για μεταφορά.");
            return;
        }

        setMovingLineId(source.basketId);
        try {
            await updateStockRequest({
                action: "UPDATE",
                basketId,
                qty: String(quantity),
                trdr: destination.trdr,
            });
            const refreshed = await refreshAfterBasketChange();
            const saved = refreshed?.find((item) => item.BASKETID === source.basketId);
            if (!saved || normalizedValue(saved.TRDR) !== destination.trdr ||
                getSupplierBasketQuantity(saved) !== quantity) {
                toast.error("Δεν επιβεβαιώθηκε η μεταφορά της γραμμής στο SoftOne.");
                return;
            }

            setExpandedSupplierKeys((current) => new Set(current).add(destination.key));
            setMoveSelection(null);
            toast.success(`Η γραμμή μεταφέρθηκε στο καλάθι του προμηθευτή ${destination.name}.`);
        } catch (error) {
            await refreshAfterBasketChange();
            toast.error(error instanceof Error ? error.message : "Αποτυχία μεταφοράς γραμμής.");
        } finally {
            setMovingLineId(null);
        }
    };

    const handleLineDragStart = (event: DragEvent<HTMLButtonElement>, source: BasketLineSource) => {
        if (basketActionsDisabled) {
            event.preventDefault();
            return;
        }
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", source.basketId);
        setDraggedLine(source);
    };

    const handleSupplierDragOver = (event: DragEvent<HTMLElement>, group: SupplierBasketGroup) => {
        if (basketActionsDisabled || !draggedLine || !isMoveDestination(draggedLine, group)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        setDropSupplierKey(group.key);
    };

    const handleSupplierDragLeave = (event: DragEvent<HTMLElement>, supplierKey: string) => {
        if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
        setDropSupplierKey((current) => current === supplierKey ? null : current);
    };

    const handleSupplierDrop = (event: DragEvent<HTMLElement>, group: SupplierBasketGroup) => {
        if (!draggedLine || !isMoveDestination(draggedLine, group)) return;
        event.preventDefault();
        clearLineDrag();
        if (event.dataTransfer.getData("text/plain") === draggedLine.basketId) {
            void handleMoveLine(draggedLine, group);
        }
    };

    const toggleAllSupplierBaskets = () => {
        const expand = !areAllSupplierBasketsExpanded;

        setExpandedSupplierKeys((current) => {
            const next = new Set(current);
            for (const group of supplierGroups) {
                if (expand) next.add(group.key);
                else next.delete(group.key);
            }
            return next;
        });
    };

    const toggleBasketLineDetails = (group: SupplierBasketGroup, expand: boolean) => {
        setExpandedRowIds((current) => {
            const next = new Set(current);
            for (const row of group.rows) {
                if (expand) next.add(row.BASKETID);
                else next.delete(row.BASKETID);
            }
            return next;
        });
    };

    const setBasketsSelected = (groups: SupplierBasketGroup[], selected: boolean) => {
        setSelectedSupplierKeys((current) => {
            const next = new Set(current);
            for (const group of groups) {
                if (selected) next.add(group.key);
                else next.delete(group.key);
            }
            return next;
        });
    };

    const setLinesSelected = (lines: IStockRequestListRow[], selected: boolean) => {
        setSelectedRowIds((current) => {
            const next = new Set(current);
            for (const row of lines) {
                if (selected) next.add(row.BASKETID);
                else next.delete(row.BASKETID);
            }
            return next;
        });
    };

    const deleteRows = async (
        basketRows: IStockRequestListRow[],
        target: DeleteTarget,
        confirmation: string,
        successMessage: string
    ) => {
        if (basketActionsDisabled || basketRows.length === 0) return;

        const basketIds = basketRows.map((row) => Number(row.BASKETID));
        if (basketIds.some((id) => !Number.isSafeInteger(id) || id <= 0)) {
            toast.error("Μη έγκυρο αναγνωριστικό καλαθιού.");
            return;
        }

        if (!window.confirm(confirmation)) return;

        setDeleteTarget(target);
        try {
            const results = await Promise.allSettled(
                basketRows.map((row, index) =>
                    updateStockRequest({
                        action: "DELETE",
                        basketId: basketIds[index],
                        qty: String(getSupplierBasketQuantity(row) || 1),
                    })
                )
            );
            const deletedIds = new Set(
                basketRows
                    .filter((_, index) => results[index].status === "fulfilled")
                    .map((row) => row.BASKETID)
            );
            setRows((current) => current.filter((row) => !deletedIds.has(row.BASKETID)));
            setExpandedRowIds((current) =>
                new Set([...current].filter((id) => !deletedIds.has(id)))
            );
            setSelectedRowIds((current) =>
                new Set([...current].filter((id) => !deletedIds.has(id)))
            );
            const deletedGroups = allSupplierGroups.filter((group) =>
                group.rows.every((row) => deletedIds.has(row.BASKETID))
            );
            setBasketsSelected(deletedGroups, false);

            await refreshAfterBasketChange();

            const failedCount = basketRows.length - deletedIds.size;
            if (failedCount > 0) {
                toast.error(
                    `${failedCount} ${failedCount === 1 ? "γραμμή δεν διαγράφηκε" : "γραμμές δεν διαγράφηκαν"}.`
                );
            } else {
                toast.success(successMessage);
            }
        } finally {
            setDeleteTarget(null);
        }
    };

    const handleDeleteSelectedBaskets = () => {
        const basketRows = selectedGroups.flatMap((group) => group.rows);
        return deleteRows(
            basketRows,
            "baskets",
            `Διαγραφή επιλεγμένων καλαθιών προμηθευτών (${selectedGroups.length} καλάθια, ${basketRows.length} γραμμές);`,
            selectedGroups.length === 1
                ? "Το καλάθι προμηθευτή διαγράφηκε."
                : `Διαγράφηκαν ${selectedGroups.length} καλάθια προμηθευτών.`
        );
    };

    const handleDeleteBasketLines = (
        group: SupplierBasketGroup,
        lines: IStockRequestListRow[],
        rowId?: string
    ) => deleteRows(
        lines,
        { supplierKey: group.key, rowId },
        rowId
            ? `Διαγραφή γραμμής #${rowId} από το καλάθι του προμηθευτή ${group.name};`
            : `Διαγραφή επιλεγμένων γραμμών από το καλάθι του προμηθευτή ${group.name} (${lines.length});`,
        lines.length === 1 ? "Η γραμμή διαγράφηκε." : `Διαγράφηκαν ${lines.length} γραμμές.`
    );

    const toggleSupplierBasket = (supplierKey: string) => {
        setExpandedSupplierKeys((currentKeys) => {
            const nextKeys = new Set(currentKeys);

            if (nextKeys.has(supplierKey)) {
                nextKeys.delete(supplierKey);
            } else {
                nextKeys.add(supplierKey);
            }

            return nextKeys;
        });
    };

    const toggleRowExpanded = (basketId: string) => {
        setExpandedRowIds((currentIds) => {
            const nextIds = new Set(currentIds);

            if (nextIds.has(basketId)) {
                nextIds.delete(basketId);
            } else {
                nextIds.add(basketId);
            }

            return nextIds;
        });
    };

    const handleQuantityChange = useCallback(
        async (row: IStockRequestListRow, nextQuantity: number) => {
            const basketId = Number(row.BASKETID);

            if (!Number.isInteger(basketId) || basketId <= 0) {
                toast.error("Μη έγκυρο αναγνωριστικό καλαθιού.");
                return;
            }

            if (!Number.isInteger(nextQuantity) || nextQuantity <= 0) {
                toast.error("Η ποσότητα πρέπει να είναι θετικός ακέραιος αριθμός.");
                return;
            }

            if (nextQuantity === getSupplierBasketQuantity(row)) return;

            setUpdatingBasketIds((currentIds) =>
                new Set(currentIds).add(row.BASKETID)
            );
            try {
                await updateStockRequest({
                    action: "UPDATE",
                    basketId,
                    qty: String(nextQuantity),
                    trdr: normalizedValue(row.TRDR) || undefined,
                });
                const refreshed = await refreshAfterBasketChange();
                if (!refreshed) return;
                const saved = refreshed.find((item) => item.BASKETID === row.BASKETID);
                if (!saved || getSupplierBasketQuantity(saved) !== nextQuantity) {
                    toast.error("Δεν επιβεβαιώθηκε η ποσότητα στο SoftOne.");
                    return;
                }
                toast.success("Η προτιμώμενη ποσότητα ενημερώθηκε.");
            } catch (error) {
                toast.error(
                    error instanceof Error
                        ? error.message
                        : "Αποτυχία ενημέρωσης ποσότητας."
                );
            } finally {
                setUpdatingBasketIds((currentIds) => {
                    const nextIds = new Set(currentIds);
                    nextIds.delete(row.BASKETID);
                    return nextIds;
                });
            }
        },
        [refreshAfterBasketChange, updateStockRequest]
    );

    const handleSubmitSupplierBasket = useCallback(
        async (group: SupplierBasketGroup) => {
            if (!currentBranchCode) {
                toast.error("Δεν είναι διαθέσιμο το υποκατάστημα σύνδεσης.");
                return;
            }

            if (!group.trdr) {
                toast.error("Το καλάθι δεν έχει έγκυρο προμηθευτή TRDR.");
                return;
            }

            const confirmed = window.confirm(
                `Αποστολή SoftOne για ${group.name} (${group.code});\n` +
                    `${group.rows.length} γραμμές · ${group.requestedQty} τεμ.`
            );

            if (!confirmed) return;

            setSendingSupplierKeys((currentKeys) =>
                new Set(currentKeys).add(group.key)
            );

            try {
                const result = await submitSupplierBasketOrder({
                    branch: currentBranchCode,
                    supplierTrdr: group.trdr,
                    transactionDate: getLocalIsoDate(),
                    items: group.rows,
                });
                void refreshAfterBasketChange();
                const submittedIds = new Set(
                    result.basketIds?.length
                        ? result.basketIds
                        : group.rows.map((row) => row.BASKETID)
                );

                setRows((currentRows) =>
                    currentRows.filter((row) => !submittedIds.has(row.BASKETID))
                );
                setSelectedRowIds((current) =>
                    new Set([...current].filter((id) => !submittedIds.has(id)))
                );
                setSelectedSupplierKeys((currentKeys) => {
                    const nextKeys = new Set(currentKeys);
                    nextKeys.delete(group.key);
                    return nextKeys;
                });
                setExpandedSupplierKeys((currentKeys) => {
                    const nextKeys = new Set(currentKeys);
                    nextKeys.delete(group.key);
                    return nextKeys;
                });

                const documentId = String(result.id ?? "").trim();
                toast.success(
                    documentId
                        ? `Το PURDOC ${documentId} δημιουργήθηκε επιτυχώς.`
                        : "Το PURDOC δημιουργήθηκε επιτυχώς."
                );
            } catch (error) {
                toast.error(
                    error instanceof Error
                        ? error.message
                        : "Αποτυχία αποστολής καλαθιού προμηθευτή."
                );
            } finally {
                setSendingSupplierKeys((currentKeys) => {
                    const nextKeys = new Set(currentKeys);
                    nextKeys.delete(group.key);
                    return nextKeys;
                });
            }
        },
        [currentBranchCode, refreshAfterBasketChange, submitSupplierBasketOrder]
    );

    const deleteSelectedAction = (
        <DeleteSelectedButton
            count={selectedGroups.length}
            onClick={() => void handleDeleteSelectedBaskets()}
            disabled={basketActionsDisabled}
            loading={deleteTarget === "baskets"}
            label="Διαγραφή επιλεγμένων"
            className="h-10 w-full text-sm lg:w-auto"
        />
    );

    return (
        <div className="flex min-h-[calc(100dvh-8rem)] min-w-0 max-w-full flex-col md:min-h-[calc(100dvh-9rem)] xl:h-[calc(100dvh-9rem)] xl:min-h-0 xl:overflow-hidden">
            <div className="shrink-0">
                <PageBreadcrumb pageTitle="Καλάθια Ανατροφοδοσίας Εταιρίας" />
            </div>

            {loading ? (
                <div className="flex min-h-0 flex-1 items-center justify-center rounded-lg border border-gray-200 bg-white px-5 py-16 text-gray-500 dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-400">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Φόρτωση καλαθιών εταιρίας...
                </div>
            ) : (
                <DataTable className="flex min-h-[420px] min-w-0 max-w-full flex-1 flex-col">
                    <DataTableHeader
                        className="relative z-40"
                        title={(
                            <span className="flex items-center gap-2">
                                <DataTableSelectionCheckbox
                                    ariaLabel="Επιλογή όλων των ορατών καλαθιών"
                                    checked={areAllVisibleBasketsSelected}
                                    indeterminate={selectedGroups.length > 0 && !areAllVisibleBasketsSelected}
                                    onCheckedChange={(checked) => setBasketsSelected(supplierGroups, checked)}
                                    disabled={isDeleting || supplierGroups.length === 0}
                                />
                                <button
                                    type="button"
                                    onClick={toggleAllSupplierBaskets}
                                    disabled={supplierGroups.length === 0}
                                    aria-label={
                                        areAllSupplierBasketsExpanded
                                            ? "Σύμπτυξη όλων των καλαθιών"
                                            : "Ανάπτυξη όλων των καλαθιών"
                                    }
                                    title={
                                        areAllSupplierBasketsExpanded
                                            ? "Σύμπτυξη όλων"
                                            : "Ανάπτυξη όλων"
                                    }
                                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-gray-400 transition hover:bg-gray-100 hover:text-gray-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:opacity-40 dark:text-gray-500 dark:hover:bg-gray-800 dark:hover:text-gray-300"
                                >
                                    {areAllSupplierBasketsExpanded ? (
                                        <ListChevronsDownUp className="h-4 w-4" strokeWidth={2.25} />
                                    ) : (
                                        <ListChevronsUpDown className="h-4 w-4" strokeWidth={2.25} />
                                    )}
                                </button>
                                <span>Καλάθια Προμηθευτών</span>
                            </span>
                        )}
                        description="Συγκεντρωτική προβολή ειδών ανατροφοδοσίας εταιρίας ανά προμηθευτή."
                        collapseDescriptionOnMobile
                        count={(
                            <div className="flex flex-nowrap items-center gap-2 text-xs max-lg:pb-0.5">
                                <span className="rounded-full bg-brand-50 px-2.5 py-1 font-semibold text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
                                    {supplierGroups.length} προμηθευτές
                                </span>
                                <span className="rounded-full bg-gray-100 px-2.5 py-1 font-semibold text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                                    {visibleLineCount} γραμμές
                                </span>
                                <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                                    {totalRequestedQty} τεμ.
                                </span>
                            </div>
                        )}
                        action={(
                            <div className="flex min-w-0 items-center gap-2 lg:flex-wrap lg:justify-end">
                                <div className="hidden flex-wrap gap-2 lg:flex">
                                    {deleteSelectedAction}
                                </div>
                                <DataTableSearchBar
                                    compact
                                    value={searchTerm}
                                    onChange={setSearchTerm}
                                    onRefresh={loadRows}
                                    isRefreshing={loading}
                                    refreshDisabled={loading || basketActionsDisabled}
                                    placeholder="Αναζήτηση προμηθευτή, είδους ή καλαθιού..."
                                />
                                <DataTableMobileToolsMenu ariaLabel="Ενέργειες καλαθιών">
                                    {deleteSelectedAction}
                                </DataTableMobileToolsMenu>
                            </div>
                        )}
                    />

                    {supplierGroups.length === 0 ? (
                        <DataTableEmptyState
                            icon={<ShoppingCart className="h-7 w-7" />}
                            title={
                                rows.length === 0
                                    ? "Δεν υπάρχουν καλάθια προμηθευτών"
                                    : "Δεν βρέθηκαν αποτελέσματα"
                            }
                            description={
                                rows.length === 0
                                    ? "Δεν υπάρχουν καταχωρημένα είδη κεντρικού εφοδιασμού."
                                    : "Η αναζήτηση δεν επέστρεψε προμηθευτές ή είδη."
                            }
                            className="flex-1"
                        />
                    ) : (
                        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
                            {supplierGroups.map((group) => {
                                const isSupplierExpanded = expandedSupplierKeys.has(
                                    group.key
                                );
                                const isSupplierSending = sendingSupplierKeys.has(
                                    group.key
                                );
                                const canDropLine = !basketActionsDisabled && draggedLine !== null &&
                                    isMoveDestination(draggedLine, group);
                                const isDropTarget = canDropLine && dropSupplierKey === group.key;
                                const hasMoveDestination = allSupplierGroups.some((supplier) =>
                                    supplier.key !== group.key && /^[1-9]\d*$/.test(supplier.trdr)
                                );
                                const selectedLines = group.rows.filter((row) =>
                                    selectedRowIds.has(row.BASKETID)
                                );
                                const allLinesSelected = selectedLines.length === group.rows.length;
                                const allLineDetailsExpanded = group.rows.every((row) =>
                                    expandedRowIds.has(row.BASKETID)
                                );
                                const lineDetailsAction = allLineDetailsExpanded
                                    ? "Σύμπτυξη λεπτομερειών γραμμών"
                                    : "Ανάπτυξη λεπτομερειών γραμμών";
                                const lineDeleteTarget = deleteTarget !== "baskets" &&
                                    deleteTarget?.supplierKey === group.key
                                    ? deleteTarget
                                    : null;

                                return (
                                <section
                                    key={group.key}
                                    onDragOver={(event) => handleSupplierDragOver(event, group)}
                                    onDragLeave={(event) => handleSupplierDragLeave(event, group.key)}
                                    onDrop={(event) => handleSupplierDrop(event, group)}
                                    className={`rounded-xl border border-l-4 border-gray-200 border-l-amber-500 bg-white shadow-theme-xs transition-shadow dark:border-gray-800 dark:border-l-amber-500 dark:bg-gray-900 ${isDropTarget
                                        ? "ring-2 ring-brand-500"
                                        : canDropLine
                                        ? "ring-1 ring-brand-500/30"
                                        : isSupplierExpanded
                                        ? "shadow-theme-md ring-1 ring-brand-500/25 dark:ring-brand-500/30"
                                        : "hover:shadow-theme-sm"
                                    }`}
                                >
                                    <header
                                        className={`sticky top-0 z-30 grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 rounded-t-xl bg-white p-4 dark:bg-gray-900 xl:items-center xl:gap-x-5 xl:py-3 ${isSupplierExpanded
                                            ? "border-b border-gray-200 dark:border-gray-800"
                                            : "rounded-b-xl"
                                        }`}
                                    >
                                        <div className="flex items-center gap-2">
                                            <DataTableSelectionCheckbox
                                                ariaLabel={`Επιλογή καλαθιού ${group.name}`}
                                                checked={selectedSupplierKeys.has(group.key)}
                                                onCheckedChange={(checked) => setBasketsSelected([group], checked)}
                                                disabled={isDeleting || isSupplierSending}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => toggleSupplierBasket(group.key)}
                                                aria-expanded={isSupplierExpanded}
                                                aria-controls={`supplier-basket-${group.key}`}
                                                aria-label={
                                                    isSupplierExpanded
                                                        ? `Απόκρυψη γραμμών ${group.name}`
                                                        : `Προβολή γραμμών ${group.name}`
                                                }
                                                title={isSupplierExpanded ? "Απόκρυψη γραμμών" : "Προβολή γραμμών"}
                                                className={`inline-flex size-9 shrink-0 items-center justify-center rounded-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30 ${isSupplierExpanded
                                                    ? "bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300"
                                                    : "text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800 dark:hover:text-gray-300"
                                                }`}
                                            >
                                                <ChevronDown
                                                    strokeWidth={2.25}
                                                    className={`size-5 transition-transform ${isSupplierExpanded ? "rotate-180" : ""}`}
                                                />
                                            </button>
                                        </div>

                                        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                                            <div className="min-w-0">
                                                <h2 className="break-words text-base font-semibold text-gray-900 xl:text-sm dark:text-white">
                                                    {group.name}
                                                </h2>
                                                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                                                    Κωδικός προμηθευτή: {group.code}
                                                </p>
                                            </div>

                                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                                                <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                                                    Γραμμές
                                                    <strong className="font-semibold tabular-nums text-gray-950 dark:text-white">
                                                        {group.rows.length}
                                                    </strong>
                                                </span>
                                                <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                                                    Ποσότητα
                                                    <strong className="font-semibold tabular-nums text-gray-950 dark:text-white">
                                                        {group.requestedQty}
                                                    </strong>
                                                </span>
                                                {isSupplierExpanded ? (
                                                    <DeleteSelectedButton
                                                        count={selectedLines.length}
                                                        disabled={basketActionsDisabled}
                                                        loading={lineDeleteTarget !== null && lineDeleteTarget.rowId === undefined}
                                                        onClick={() => void handleDeleteBasketLines(group, selectedLines)}
                                                        label="Διαγραφή επιλεγμένων γραμμών"
                                                        className="h-8 text-xs"
                                                    />
                                                ) : null}
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        void handleSubmitSupplierBasket(group)
                                                    }
                                                    disabled={isDeleting || movingLineId !== null || isSupplierSending || !group.trdr || group.rows.some((row) => updatingBasketIds.has(row.BASKETID))}
                                                    title={
                                                        group.trdr
                                                            ? "Αποστολή καλαθιού προμηθευτή στο SoftOne"
                                                            : "Λείπει το TRDR του προμηθευτή"
                                                    }
                                                    className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-brand-600 bg-brand-600 px-3 text-xs font-semibold text-white shadow-sm transition hover:border-brand-700 hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500/25 disabled:cursor-not-allowed disabled:border-gray-200 disabled:bg-gray-100 disabled:text-gray-400 disabled:shadow-none dark:border-brand-500 dark:bg-brand-600 dark:hover:border-brand-400 dark:hover:bg-brand-500 dark:disabled:border-gray-700 dark:disabled:bg-gray-800 dark:disabled:text-gray-500"
                                                >
                                                    {isSupplierSending ? (
                                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                    ) : (
                                                        <Send className="h-3.5 w-3.5" />
                                                    )}
                                                    {isSupplierSending
                                                        ? "Αποστολή..."
                                                        : "Αποστολή SoftOne"}
                                                </button>
                                            </div>
                                        </div>
                                    </header>

                                    {isSupplierExpanded ? (
                                    <div
                                        id={`supplier-basket-${group.key}`}
                                        className="overflow-x-auto rounded-b-xl"
                                    >
                                        <table className={`w-full min-w-[900px] table-fixed text-xs xl:text-sm ${stockTableLayout.table}`}>
                                            <colgroup>
                                                <col className="w-28" />
                                                <col className={stockTableLayout.code} />
                                                <col />
                                                <col className="w-32" />
                                                <col className="w-44" />
                                                <col className="w-16" />
                                            </colgroup>
                                            <thead className="border-b border-gray-200 bg-gray-50 text-[11px] uppercase tracking-wide text-gray-500 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-400">
                                                <tr>
                                                    <th className="px-3 py-3">
                                                        <div className="flex items-center gap-1">
                                                            <DataTableSelectionCheckbox
                                                                ariaLabel={`Επιλογή όλων των γραμμών του καλαθιού ${group.name}`}
                                                                checked={allLinesSelected}
                                                                indeterminate={selectedLines.length > 0 && !allLinesSelected}
                                                                onCheckedChange={(checked) => setLinesSelected(group.rows, checked)}
                                                                disabled={isDeleting || isSupplierSending}
                                                            />
                                                            <button
                                                                type="button"
                                                                onClick={() => toggleBasketLineDetails(group, !allLineDetailsExpanded)}
                                                                aria-label={`${lineDetailsAction} του καλαθιού ${group.name}`}
                                                                title={lineDetailsAction}
                                                                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-500 shadow-sm transition hover:border-brand-300 hover:text-brand-600 dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-300 dark:hover:border-brand-500 dark:hover:text-brand-400"
                                                            >
                                                                {allLineDetailsExpanded ? (
                                                                    <ListChevronsDownUp className="h-4 w-4" aria-hidden="true" />
                                                                ) : (
                                                                    <ListChevronsUpDown className="h-4 w-4" aria-hidden="true" />
                                                                )}
                                                            </button>
                                                        </div>
                                                    </th>
                                                    <th className="px-3 py-3 text-left font-semibold">
                                                        Κωδικός
                                                    </th>
                                                    <th className="px-3 py-3 text-left font-semibold">
                                                        Είδος
                                                    </th>
                                                    <th className="px-3 py-3 text-center font-semibold">
                                                        Ποσότητα
                                                    </th>
                                                    <th className="px-3 py-3 text-left font-semibold">
                                                        Ημερομηνία
                                                    </th>
                                                    <th scope="col" className="px-3 py-3">
                                                        <span className="sr-only">Ενέργειες</span>
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                                                {group.rows.map((row) => {
                                                    const isExpanded = expandedRowIds.has(
                                                        row.BASKETID
                                                    );
                                                    const isUpdatingQuantity =
                                                        updatingBasketIds.has(row.BASKETID);
                                                    const requestedQuantity =
                                                        getSupplierBasketQuantity(row);
                                                    const moveSource = { basketId: row.BASKETID, supplierKey: group.key };

                                                    return (
                                                        <Fragment key={row.BASKETID}>
                                                            <tr className={`align-top transition hover:bg-gray-50/70 dark:hover:bg-white/[0.02] ${draggedLine?.basketId === row.BASKETID ? "opacity-50" : ""}`}>
                                                                <td className="px-3 py-4">
                                                                    <div className="flex items-center gap-1">
                                                                        <DataTableSelectionCheckbox
                                                                            ariaLabel={`Επιλογή γραμμής ${row.ITEM_CODE || row.MTRL} (#${row.BASKETID})`}
                                                                            checked={selectedRowIds.has(row.BASKETID)}
                                                                            onCheckedChange={(checked) => setLinesSelected([row], checked)}
                                                                            disabled={isDeleting || isSupplierSending}
                                                                        />
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => toggleRowExpanded(row.BASKETID)}
                                                                            aria-expanded={isExpanded}
                                                                            aria-controls={`company-stock-request-${row.BASKETID}`}
                                                                            aria-label={isExpanded ? "Απόκρυψη λεπτομερειών" : "Εμφάνιση λεπτομερειών"}
                                                                            title={isExpanded ? "Απόκρυψη λεπτομερειών" : "Εμφάνιση λεπτομερειών"}
                                                                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-gray-400 transition hover:bg-gray-100 hover:text-gray-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:text-gray-500 dark:hover:bg-gray-800 dark:hover:text-gray-300"
                                                                        >
                                                                            <ChevronDown
                                                                                strokeWidth={2.25}
                                                                                className={`h-4 w-4 transition-transform ${isExpanded ? "rotate-180" : ""}`}
                                                                            />
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            draggable={!basketActionsDisabled && hasMoveDestination}
                                                                            disabled={basketActionsDisabled || !hasMoveDestination}
                                                                            onDragStart={(event) => handleLineDragStart(event, moveSource)}
                                                                            onDragEnd={clearLineDrag}
                                                                            onClick={() => setMoveSelection({ source: moveSource, destinationKey: "" })}
                                                                            aria-label={`Μεταφορά γραμμής ${row.ITEM_CODE || row.MTRL} σε άλλο καλάθι`}
                                                                            title="Σύρετε ή πατήστε για μεταφορά σε άλλο καλάθι"
                                                                            className="inline-flex h-8 w-8 shrink-0 cursor-grab items-center justify-center rounded-full text-gray-400 transition hover:bg-brand-50 hover:text-brand-600 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-brand-500/10 dark:hover:text-brand-300"
                                                                        >
                                                                            {movingLineId === row.BASKETID ? (
                                                                                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                                                            ) : (
                                                                                <GripVertical className="h-4 w-4" aria-hidden="true" />
                                                                            )}
                                                                        </button>
                                                                    </div>
                                                                </td>
                                                                <td className="px-3 py-4">
                                                                    {can("statistics") && row.MTRL ? (
                                                                        <ItemForensicsButton
                                                                            code={row.ITEM_CODE || row.MTRL}
                                                                            onClick={() => setSelectedForensicsItem(row)}
                                                                        />
                                                                    ) : (
                                                                        <span className="inline-flex items-center gap-1.5">
                                                                            <ItemCodeBadge code={row.ITEM_CODE || row.MTRL} />
                                                                        </span>
                                                                    )}
                                                                </td>
                                                                <td className="px-3 py-4">
                                                                    <div className="font-medium text-gray-800 dark:text-gray-100">
                                                                        {row.ITEM_NAME || "—"}
                                                                    </div>
                                                                </td>
                                                                <td className="px-3 py-4 text-center">
                                                                    <div className="flex items-center justify-center gap-2">
                                                                        <QuantitySelect
                                                                            value={requestedQuantity}
                                                                            onChange={(nextQuantity) =>
                                                                                void handleQuantityChange(
                                                                                    row,
                                                                                    nextQuantity
                                                                                )
                                                                            }
                                                                            disabled={
                                                                                isDeleting ||
                                                                                movingLineId !== null ||
                                                                                isUpdatingQuantity ||
                                                                                isSupplierSending
                                                                            }
                                                                            ariaLabel={`Προτιμώμενη ποσότητα για ${row.ITEM_CODE || row.MTRL}`}
                                                                            className="w-20 text-center"
                                                                        />
                                                                        {isUpdatingQuantity ? (
                                                                            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-brand-500" />
                                                                        ) : null}
                                                                    </div>
                                                                </td>
                                                                <td className="px-3 py-4 text-gray-500">
                                                                    {formatDateTime(row.INS_DATE)}
                                                                </td>
                                                                <td className="px-3 py-4 text-center">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => void handleDeleteBasketLines(group, [row], row.BASKETID)}
                                                                        disabled={basketActionsDisabled}
                                                                        aria-label={`Διαγραφή γραμμής ${row.ITEM_CODE || row.MTRL} (#${row.BASKETID})`}
                                                                        title="Διαγραφή γραμμής"
                                                                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-400 transition hover:bg-red-50 hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                                                                    >
                                                                        {lineDeleteTarget?.rowId === row.BASKETID ? (
                                                                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                                                        ) : (
                                                                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                                                        )}
                                                                    </button>
                                                                </td>
                                                            </tr>

                                                            {isExpanded ? (
                                                                <tr
                                                                    id={`company-stock-request-${row.BASKETID}`}
                                                                    className="bg-gray-50/70 dark:bg-gray-950/40"
                                                                >
                                                                    <td colSpan={6} className="px-5 py-3">
                                                                        <div className="ml-10 grid grid-cols-2 gap-3 rounded-xl border border-gray-100 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03] sm:grid-cols-5">
                                                                            <div>
                                                                                <div className="text-[10px] text-gray-400">
                                                                                    ID αιτήματος
                                                                                </div>
                                                                                <div className="mt-0.5 text-gray-800 dark:text-gray-200">
                                                                                    #{row.BASKETID}
                                                                                </div>
                                                                            </div>
                                                                            <div>
                                                                                <div className="text-[10px] text-gray-400">
                                                                                    MTRL
                                                                                </div>
                                                                                <div className="mt-0.5 text-gray-800 dark:text-gray-200">
                                                                                    {row.MTRL}
                                                                                </div>
                                                                            </div>
                                                                            <div>
                                                                                <div className="text-[10px] text-gray-400">
                                                                                    Εγκεκριμένη ποσότητα
                                                                                </div>
                                                                                <div className="mt-0.5 tabular-nums text-gray-800 dark:text-gray-200">
                                                                                    {row.QTY}
                                                                                </div>
                                                                            </div>
                                                                            <div>
                                                                                <div className="text-[10px] text-gray-400">
                                                                                    Παραγγελθέν
                                                                                </div>
                                                                                <div className="mt-0.5 tabular-nums text-gray-800 dark:text-gray-200">
                                                                                    {row.ORDERED}
                                                                                </div>
                                                                            </div>
                                                                            <div>
                                                                                <div className="text-[10px] text-gray-400">
                                                                                    Σε άλλα καλάθια
                                                                                </div>
                                                                                <div className="mt-0.5 tabular-nums text-gray-800 dark:text-gray-200">
                                                                                    {row.QTY_IN_BASKETS}
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            ) : null}
                                                        </Fragment>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                    ) : null}
                                </section>
                                );
                            })}
                        </div>
                    )}
                </DataTable>
            )}
            {moveSelection && (
                <Modal isOpen onClose={closeMoveSelection} className="mx-4 max-w-md p-6">
                    <form
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="company-stock-line-move-title"
                        className="space-y-4"
                        onSubmit={(event) => {
                            event.preventDefault();
                            const destination = moveDestinations.find(
                                (group) => group.key === moveSelection.destinationKey
                            );
                            if (destination) void handleMoveLine(moveSelection.source, destination);
                        }}
                    >
                        <h2 id="company-stock-line-move-title" className="pr-10 text-lg font-semibold text-gray-900 dark:text-white">
                            Μεταφορά γραμμής καλαθιού
                        </h2>
                        <label className="block space-y-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                            <span>Καλάθι προορισμού</span>
                            <select
                                value={moveSelection.destinationKey}
                                onChange={(event) => setMoveSelection({
                                    ...moveSelection,
                                    destinationKey: event.target.value,
                                })}
                                disabled={basketActionsDisabled}
                                className="block h-10 w-full rounded-xl border border-gray-300 bg-white px-3 text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
                            >
                                <option value="">Επιλέξτε προμηθευτή</option>
                                {moveDestinations.map((group) => (
                                    <option key={group.key} value={group.key}>
                                        {group.name} ({group.code})
                                    </option>
                                ))}
                            </select>
                        </label>
                        <div className="flex justify-end">
                            <button
                                type="submit"
                                disabled={basketActionsDisabled || !moveDestinations.some((group) => group.key === moveSelection.destinationKey)}
                                className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {movingLineId !== null && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                                Μεταφορά
                            </button>
                        </div>
                    </form>
                </Modal>
            )}
            {selectedForensicsItem && currentBranchCode && can("statistics") && (
                <ItemForensicsDrawer
                    key={`${selectedForensicsItem.MTRL}-${currentBranchCode}`}
                    item={{
                        MTRL: selectedForensicsItem.MTRL,
                        CODE: selectedForensicsItem.ITEM_CODE,
                        NAME: selectedForensicsItem.ITEM_NAME,
                    }}
                    days={1}
                    branch={currentBranchCode}
                    onClose={closeForensicsDrawer}
                />
            )}
        </div>
    );
}
