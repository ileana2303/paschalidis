"use client";

import PageBreadcrumb from "@/components/template-components/common/PageBreadCrumb";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCustomerStore } from "@/stores/customerStore";
import { hasInvoiceAfm } from "@/lib/customers/afm";
import type { IBasket, IBasketItem } from "@/lib/interface";
import { useAuthStore } from "@/stores/authStore";
import {
    getBasketItemId,
    getBasketItemLineTotal,
    getBasketItemQty,
    getBasketItemOrderIssue,
    getOrderableBasketItems,
    normalizeBasket,
    sortBasketItemsByNewest,
} from "@/lib/utils/basket-helpers";
import {
    useAddItemToBasketMutation,
    useDeleteBasketItemsMutation,
    useFetchCustomerByTrdrMutation,
    useFetchBasketItemsMutation,
    useRequestPriceMutation,
    useSearchItemsMutation,
    useSubmitBasketOrderMutation,
    useUpdateBasketItemQtyMutation,
    useUpdateRequestedPriceRequestMutation,
} from "@/hooks/queries/useApiMutations";
import BasketTable from "@/components/ui/basket-lines/basket-table";
import CustomerOrderSummary from "@/components/order-summary/customer-order-summary";
import toast from "react-hot-toast";
import { useSessionState } from "@/hooks/useSessionState";
import { useCan } from "@/hooks/usePermissions";
import { parseSoftOneNumber } from "@/lib/utils/number";
import { getCustomerUnitPriceLabel } from "@/lib/utils/customer-price-tier";
import { executeAutomaticPriceTiers } from "@/lib/api-client/price-tiers";
import { submitBasketPriceRequest } from "@/lib/utils/basket-price-request";
import { useBasketInvoiceVatTotal } from "@/hooks/use-basket-invoice-vat-total";

type ReceiptType = "receipt" | "invoice";

const configuredTierRefreshMinutes = Number(
    process.env.NEXT_PUBLIC_TIER_AUTO_EXEC_INTERVAL_MINUTES
);
const TIER_AUTO_EXEC_INTERVAL_MS =
    Number.isFinite(configuredTierRefreshMinutes) && configuredTierRefreshMinutes > 0
        ? configuredTierRefreshMinutes * 60_000
        : 5 * 60_000;

interface LoadBasketOptions {
    background?: boolean;
    preserveSelection?: boolean;
}

export default function BasketClient() {
    const canRequestPrice = useCan()("request-price");
    const router = useRouter();
    const searchParams = useSearchParams();
    const urlTrdr = String(searchParams.get("trdr") ?? "").trim();
    const fromAllBaskets = searchParams.get("from") === "all-baskets";
    const searchPartsHref = urlTrdr
        ? `/search-parts?trdr=${encodeURIComponent(urlTrdr)}`
        : "/search-parts";
    const customer = useCustomerStore((state) => state.customer);
    const setCustomer = useCustomerStore((state) => state.setCustomer);
    const clearCustomer = useCustomerStore((state) => state.clearCustomer);
    const selectedCustomer = String(customer?.TRDR ?? "").trim() === urlTrdr ? customer : null;
    const user = useAuthStore((state) => state.user);
    const stockBranch = String(user?.mainBranch ?? "").trim();
    const [basket, setBasket] = useState<IBasket | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [orderSubmittedSuccess, setOrderSubmittedSuccess] = useState(false);
    const [selectedItemIds, setSelectedItems] = useState<Set<string>>(new Set());
    const [receiptType, setReceiptType] = useSessionState<ReceiptType>(
        "basket-receipt-type",
        "invoice"
    );
    const [notes, setNotes] = useSessionState("basket-notes", "");
    const [sendingOrder, setSendingOrder] = useState(false);
    const [removingItems, setRemovingItems] = useState<Set<string>>(new Set());
    const [removingSelectedItems, setRemovingSelectedItems] = useState(false);
    const [updatingQtyItems, setUpdatingQtyItems] = useState<Set<string>>(new Set());
    const [requestedPrices, setRequestedPrices] = useState<Record<string, string>>({});
    const [submittingRequestedPrices, setSubmittingRequestedPrices] = useState<Set<string>>(new Set());
    const basketLoadInFlightRef = useRef<Promise<void> | null>(null);
    const basketLoadInFlightTrdrRef = useRef<string | null>(null);
    const basketLoadInFlightIdRef = useRef<number | null>(null);
    const basketRequestIdRef = useRef(0);
    const { mutateAsync: fetchBasketItems } = useFetchBasketItemsMutation();
    const { mutateAsync: fetchCustomerByTrdr } = useFetchCustomerByTrdrMutation();
    const { mutateAsync: submitBasketOrder } = useSubmitBasketOrderMutation();
    const { mutateAsync: deleteBasketItems } = useDeleteBasketItemsMutation();
    const { mutateAsync: updateBasketItemQty } = useUpdateBasketItemQtyMutation();
    const { mutateAsync: requestPrice } = useRequestPriceMutation();
    const { mutateAsync: approveRequestedPrice } =
        useUpdateRequestedPriceRequestMutation();
    const { mutateAsync: addItemToBasket } = useAddItemToBasketMutation();
    const { mutateAsync: searchItemsRequest } = useSearchItemsMutation();
    const basketCustomerName = basket?.items[0]?.CUST_NAME;

    const reloadBasketLine = useCallback(
        async (mtrl: string | number, itemCode?: string): Promise<IBasketItem> => {
            if (!urlTrdr) {
                throw new Error("Δεν βρέθηκε πελάτης καλαθιού.");
            }

            const data = await fetchBasketItems({ trdr: urlTrdr, stockBranch });
            const nextBasket = normalizeBasket(data);
            setBasket(nextBasket);

            const normalizedMtrl = String(mtrl).trim();
            const normalizedItemCode = String(itemCode ?? "").trim();
            const found = nextBasket.items.find((line) => {
                if (String(line.MTRL).trim() === normalizedMtrl) {
                    return true;
                }

                if (!normalizedItemCode) {
                    return false;
                }

                return (
                    String(line.CODE ?? "").trim() === normalizedItemCode ||
                    String(line.ITEM_CODE ?? "").trim() === normalizedItemCode
                );
            });

            if (!found) {
                throw new Error("Δεν βρέθηκε η γραμμή μετά την επανεισαγωγή στο καλάθι.");
            }

            return found;
        },
        [fetchBasketItems, stockBranch, urlTrdr]
    );

    useEffect(() => {
        if (!urlTrdr || selectedCustomer || !basketCustomerName) return;

        let cancelled = false;
        void fetchCustomerByTrdr({ trdr: urlTrdr, name: basketCustomerName })
            .then((resolvedCustomer) => {
                if (!cancelled) setCustomer(resolvedCustomer);
            })
            .catch(() => { /* Retail stays available when customer details cannot be loaded. */ });

        return () => {
            cancelled = true;
        };
    }, [basketCustomerName, fetchCustomerByTrdr, selectedCustomer, setCustomer, urlTrdr]);

    const loadBasket = useCallback(async (
        trdr: string,
        { background = false, preserveSelection = false }: LoadBasketOptions = {}
    ) => {
        const normalizedTrdr = String(trdr ?? "").trim();
        if (!normalizedTrdr) {
            return;
        }

        if (
            basketLoadInFlightRef.current &&
            basketLoadInFlightTrdrRef.current === `${normalizedTrdr}:${stockBranch}`
        ) {
            return basketLoadInFlightRef.current;
        }

        const requestId = ++basketRequestIdRef.current;
        if (!background) {
            setLoading(true);
            setError("");
        }

        const requestPromise = (async () => {
            try {
                const data = await fetchBasketItems({ trdr: normalizedTrdr, stockBranch });

                if (basketRequestIdRef.current !== requestId) {
                    return;
                }

                const nextBasket = normalizeBasket(data);
                setBasket(nextBasket);
                setSelectedItems((current) => {
                    const nextItemIds = getOrderableBasketItems(nextBasket.items, stockBranch).map(getBasketItemId);

                    if (!preserveSelection) {
                        return new Set(nextItemIds);
                    }

                    const availableIds = new Set(nextItemIds);
                    return new Set(
                        Array.from(current).filter((itemId) =>
                            availableIds.has(itemId)
                        )
                    );
                });
            } catch (err) {
                if (basketRequestIdRef.current !== requestId) {
                    return;
                }

                if (background) {
                    console.error("[basket:tier-refresh] Basket reload failed", err);
                } else {
                    setError(
                        err instanceof Error
                            ? err.message
                            : "Αποτυχία φόρτωσης καλαθιού"
                    );
                    setBasket(null);
                    setSelectedItems(new Set());
                }
            } finally {
                if (!background && basketRequestIdRef.current === requestId) {
                    setLoading(false);
                }

                if (basketLoadInFlightIdRef.current === requestId) {
                    basketLoadInFlightRef.current = null;
                    basketLoadInFlightTrdrRef.current = null;
                    basketLoadInFlightIdRef.current = null;
                }
            }
        })();

        basketLoadInFlightRef.current = requestPromise;
        basketLoadInFlightTrdrRef.current = `${normalizedTrdr}:${stockBranch}`;
        basketLoadInFlightIdRef.current = requestId;

        return requestPromise;
    }, [fetchBasketItems, stockBranch]);

    const syncAutomaticTiers = useCallback(async (
        trdr: string,
        options: LoadBasketOptions = {}
    ) => {
        if (!options.background) {
            setLoading(true);
            setError("");
        }

        try {
            await executeAutomaticPriceTiers();
        } catch (tierError) {
            console.error("[basket:tier-refresh] TIER_AUTO_EXEC failed", tierError);
        }

        return loadBasket(trdr, options);
    }, [loadBasket]);

    useEffect(() => {
        let cancelled = false;

        queueMicrotask(() => {
            if (cancelled) {
                return;
            }

            if (!urlTrdr) {
                basketRequestIdRef.current += 1;
                basketLoadInFlightRef.current = null;
                basketLoadInFlightTrdrRef.current = null;
                basketLoadInFlightIdRef.current = null;
                if (customer) {
                    clearCustomer();
                }
                setBasket(null);
                setError("");
                setOrderSubmittedSuccess(false);
                setSelectedItems(new Set());
                setRemovingItems(new Set());
                setRemovingSelectedItems(false);
                setUpdatingQtyItems(new Set());
                setRequestedPrices({});
                setSubmittingRequestedPrices(new Set());
                setLoading(false);
                return;
            }

            const customerTrdr = String(customer?.TRDR ?? "").trim();
            if (customerTrdr && customerTrdr !== urlTrdr) {
                clearCustomer();
            }

            setRequestedPrices({});
            setSubmittingRequestedPrices(new Set());
            void syncAutomaticTiers(urlTrdr);
        });

        return () => {
            cancelled = true;
        };
    }, [clearCustomer, customer, syncAutomaticTiers, urlTrdr]);

    useEffect(() => {
        if (!urlTrdr) {
            return;
        }

        const intervalId = window.setInterval(() => {
            void syncAutomaticTiers(urlTrdr, {
                background: true,
                preserveSelection: true,
            });
        }, TIER_AUTO_EXEC_INTERVAL_MS);

        return () => window.clearInterval(intervalId);
    }, [syncAutomaticTiers, urlTrdr]);

    const refreshBasket = useCallback(() => {
        if (!urlTrdr) {
            return;
        }

        return loadBasket(urlTrdr);
    }, [loadBasket, urlTrdr]);

    const toggleItem = (uid: string) => {
        if (!orderableItems.some((item) => getBasketItemId(item) === uid)) return;
        setSelectedItems((prev) => {
            const next = new Set(prev);

            if (next.has(uid)) {
                next.delete(uid);
            } else {
                next.add(uid);
            }

            return next;
        });
    };

    const setBasketItemQty = (uid: string, qty: number) => {
        const normalizedQty = Math.max(1, Math.floor(qty));
        const qtyString = String(normalizedQty);

        setBasket((prev) => {
            if (!prev) {
                return prev;
            }

            let changed = false;
            const nextItems = prev.items.map((item) => {
                if (getBasketItemId(item) !== uid) {
                    return item;
                }

                changed = true;
                return {
                    ...item,
                    QTY: qtyString,
                    TOTAL_QTY: qtyString,
                    BASKET_QTY: qtyString,
                };
            });

            if (!changed) {
                return prev;
            }

            return {
                ...prev,
                items: nextItems,
            };
        });
    };

    const handleUpdateQty = async (uid: string, qty: number) => {
        const normalizedQty = Math.max(1, Math.floor(qty));
        const item = basket?.items.find((basketItem) => getBasketItemId(basketItem) === uid);

        if (!item) {
            setError("Δεν βρέθηκε η γραμμή για ενημέρωση ποσότητας");
            return;
        }

        const previousQty = Math.max(1, getBasketItemQty(item));
        if (previousQty === normalizedQty) {
            return;
        }

        setError("");
        setOrderSubmittedSuccess(false);
        setBasketItemQty(uid, normalizedQty);
        setUpdatingQtyItems((prev) => new Set(prev).add(uid));

        try {
            await updateBasketItemQty({
                BASKETID: item.BASKETID,
                QTY: normalizedQty,
            });
            if (getBasketItemOrderIssue({ ...item, QTY: String(normalizedQty) }, stockBranch)) {
                setSelectedItems((prev) => new Set([...prev].filter((id) => id !== uid)));
            }
            const message = "Η ποσότητα ενημερώθηκε";
            toast.success(message);
        } catch (err) {
            setBasketItemQty(uid, previousQty);
            const message =
                err instanceof Error
                    ? err.message
                    : "Αποτυχία ενημέρωσης ποσότητας";
            setError(message);
            toast.error(message);
        } finally {
            setUpdatingQtyItems((prev) => {
                const next = new Set(prev);
                next.delete(uid);
                return next;
            });
        }
    };

    const setRequestedPriceValue = (uid: string, value: string) => {
        setRequestedPrices((prev) => ({
            ...prev,
            [uid]: value,
        }));
    };

    const handleRequestPrice = async (uid: string) => {
        const basketItem = basket?.items.find((line) => getBasketItemId(line) === uid);
        const requestedPriceInput = requestedPrices[uid] ?? "";
        const requestedPrice = parseSoftOneNumber(requestedPriceInput);

        if (!basketItem) {
            setError("Δεν βρέθηκε η γραμμή για αίτημα τιμής");
            return;
        }

        if (!requestedPriceInput || requestedPrice == null || requestedPrice <= 0) {
            return;
        }

        if (!selectedCustomer) {
            setError("Δεν βρέθηκαν στοιχεία πελάτη για αίτημα τιμής.");
            return;
        }

        const normalizedBranch = Number(user?.mainBranch);
        if (!Number.isFinite(normalizedBranch) || normalizedBranch <= 0) {
            setError("Δεν βρέθηκε ενεργό κατάστημα χρήστη");
            return;
        }

        setError("");
        setOrderSubmittedSuccess(false);
        setSubmittingRequestedPrices((prev) => new Set(prev).add(uid));

        const itemCode = String(basketItem.ITEM_CODE ?? basketItem.CODE ?? "").trim();

        try {
            let catalogItem = null as Awaited<ReturnType<typeof searchItemsRequest>>["rows"][number] | null;

            if (itemCode) {
                const searchResult = await searchItemsRequest(itemCode);
                catalogItem =
                    searchResult.rows?.find(
                        (row) => String(row.MTRL).trim() === String(basketItem.MTRL).trim()
                    ) ??
                    searchResult.rows?.[0] ??
                    null;
            }

            await submitBasketPriceRequest({
                item: catalogItem,
                customer: selectedCustomer,
                basketItem,
                requestedPrice,
                requestPrice,
                approveRequestedPrice,
                branchCode: normalizedBranch,
                userId: user?.username,
                deleteBasketItems,
                addItemToBasket,
                reloadBasketItem: () => reloadBasketLine(basketItem.MTRL, itemCode),
            });

            setRequestedPrices((prev) => ({ ...prev, [uid]: "" }));
            toast.success("Το αίτημα τιμής υποβλήθηκε.");
            await refreshBasket();
        } catch (err) {
            const message =
                err instanceof Error
                    ? err.message
                    : "Αποτυχία αιτήματος τιμής";
            setError(message);
            toast.error(message);
        } finally {
            setSubmittingRequestedPrices((prev) => {
                const next = new Set(prev);
                next.delete(uid);
                return next;
            });
        }
    };

    const handleSendOrder = async () => {
        if (!urlTrdr || selectedItemsList.length === 0) return;

        setSendingOrder(true);
        setError("");
        setOrderSubmittedSuccess(false);

        try {
            await submitBasketOrder({
                TRDR: urlTrdr,
                BRANCH: user?.mainBranch,
                RECEIPT_TYPE: hasInvoiceAfm(selectedCustomer?.AFM) ? receiptType : "receipt",
                CUSTOMER_NAME: selectedCustomer?.NAME ?? basketCustomerName,
                NOTES: notes,
                APPUSER_ID: user?.username,
                items: selectedItemsList,
            });
            setOrderSubmittedSuccess(true);
            setNotes("");
            toast.success("Η παραγγελία καταχωρήθηκε επιτυχώς.");
            await loadBasket(urlTrdr);
        } catch (err) {
            await loadBasket(urlTrdr, { preserveSelection: true });
            const message =
                err instanceof Error
                    ? err.message
                    : "Αποτυχία αποστολής παραγγελίας";
            setError(message);
            toast.error(message);
        } finally {
            setSendingOrder(false);
        }
    };

    const orderableItems = getOrderableBasketItems(basket?.items ?? [], stockBranch);
    const selectedItemsList = orderableItems.filter((item) => selectedItemIds.has(getBasketItemId(item)));
    const selectedItems = new Set(selectedItemsList.map(getBasketItemId));
    const basketItems = basket?.items ?? [];
    const sortedBasketItems = useMemo(() => sortBasketItemsByNewest(basket?.items), [basket?.items]);

    const selectedTotal = selectedItemsList.reduce(
        (sum, item) => sum + getBasketItemLineTotal(item),
        0
    );

    const { sumLamnt: invoiceVatTotal, vatTotalLoading: invoiceVatTotalLoading } =
        useBasketInvoiceVatTotal({
            enabled: Boolean(urlTrdr && user?.username),
            trdr: urlTrdr,
            branch: user?.mainBranch,
            customerName: selectedCustomer?.NAME ?? basketCustomerName,
            notes,
            username: user?.username,
            items: selectedItemsList,
        });

    const handleRemoveItems = async (
        itemsToRemove: IBasket["items"],
        fallbackErrorMessage: string
    ) => {
        const basketIds = itemsToRemove
            .map((item) => String(item.BASKETID ?? "").trim())
            .filter(Boolean);

        if (!urlTrdr || basketIds.length === 0) {
            setError("Δεν βρέθηκαν BASKET IDs για διαγραφή");
            return;
        }

        setError("");
        setOrderSubmittedSuccess(false);

        try {
            await deleteBasketItems({
                basketIds,
                tableAction: "USRCUST",
                method: "DELETE",
                s1Key: "1305",
            });
            const message = "Αφαίρεση προϊόντος από το καλάθι";
            toast.success(message);
            await loadBasket(urlTrdr);
        } catch (err) {
            const message =
                err instanceof Error
                    ? err.message
                    : fallbackErrorMessage;
            setError(message);
            toast.error(message);
        }
    };

    const handleRemoveSelectedItems = async (itemIds: string[]) => {
        if (itemIds.length === 0) return;
        const idsSet = new Set(itemIds);
        const itemsToRemove = basketItems.filter((item) =>
            idsSet.has(getBasketItemId(item))
        );

        if (itemsToRemove.length === 0) {
            return;
        }

        setRemovingSelectedItems(true);
        try {
            await handleRemoveItems(
                itemsToRemove,
                "Αποτυχία διαγραφής επιλεγμένων γραμμών"
            );
        } finally {
            setRemovingSelectedItems(false);
        }
    };

    const handleRemoveItem = async (uid: string) => {
        const item = basket?.items.find((basketItem) => getBasketItemId(basketItem) === uid);
        if (!item) {
            setError("Δεν βρέθηκε η γραμμή για διαγραφή");
            return;
        }

        setRemovingItems((prev) => new Set(prev).add(uid));
        try {
            await handleRemoveItems([item], "Αποτυχία διαγραφής γραμμής");
        } finally {
            setRemovingItems((prev) => {
                const next = new Set(prev);
                next.delete(uid);
                return next;
            });
        }
    };

    const handleToggleAllItems = () => {
        if (orderableItems.length === 0) {
            return;
        }

        setSelectedItems((prev) => {
            const allIds = orderableItems.map(getBasketItemId);
            const allSelected = allIds.every((id) => prev.has(id));
            return allSelected ? new Set() : new Set(allIds);
        });
    };

    const handleAddMoreProducts = () => {
        router.push(searchPartsHref);
    };

    const customerName = selectedCustomer?.NAME ?? (urlTrdr ? `TRDR ${urlTrdr}` : "—");

    return (
        <div className="flex min-h-[calc(100dvh-8rem)] min-w-0 max-w-full flex-col md:min-h-[calc(100dvh-9rem)] xl:h-[calc(100dvh-9rem)] xl:min-h-0 xl:overflow-hidden">
            <div className="shrink-0">
                <PageBreadcrumb
                    pageTitle={`Καλάθι ${customerName}`}
                    backHref={fromAllBaskets ? "/all-baskets" : searchPartsHref}
                    backLabel={fromAllBaskets ? "Επιστροφή στα Καλάθια Πελατών" : "Επιστροφή στην αναζήτηση ανταλλακτικών"}
                />
            </div>

            <div className="flex min-w-0 max-w-full flex-col gap-4 xl:min-h-0 xl:flex-1 xl:flex-row">
                <BasketTable
                    items={sortedBasketItems}
                    unitPriceLabel={getCustomerUnitPriceLabel(selectedCustomer)}
                    selectedItems={selectedItems}
                    onToggleItem={toggleItem}
                    onToggleAll={handleToggleAllItems}
                    onUpdateQty={handleUpdateQty}
                    onRemove={handleRemoveItem}
                    onRemoveSelected={handleRemoveSelectedItems}
                    onAddMore={handleAddMoreProducts}
                    requestedPriceValues={requestedPrices}
                    onRequestedPriceValueChange={setRequestedPriceValue}
                    onRequestPrice={canRequestPrice ? handleRequestPrice : undefined}
                    submittingRequestedPrices={submittingRequestedPrices}
                    loading={loading}
                    updatingQtyItems={updatingQtyItems}
                    removingItems={removingItems}
                    removingSelectedItems={removingSelectedItems}
                    invoiceVatTotal={invoiceVatTotal}
                    invoiceVatTotalLoading={invoiceVatTotalLoading}
                />

                <CustomerOrderSummary
                    customer={selectedCustomer}
                    basket={basket}
                    loading={loading}
                    error={error}
                    successMessage={
                        orderSubmittedSuccess ? (
                            <div className="space-y-3">
                                <p className="font-semibold">
                                    Η παραγγελία καταχωρήθηκε επιτυχώς.
                                </p>
                                <p className="text-xs opacity-90">
                                    Μπορείτε να επιστρέψετε στην αρχική σελίδα ή να συνεχίσετε με νέα παραγγελία.
                                </p>
                                <button
                                    type="button"
                                    onClick={() => router.push("/")}
                                    className="inline-flex items-center rounded-lg bg-green-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-green-700"
                                >
                                    Επιστροφή στην αρχική
                                </button>
                            </div>
                        ) : undefined
                    }
                    onRefresh={refreshBasket}
                    selectedItems={selectedItems}
                    selectedCount={selectedItemsList.length}
                    selectedTotal={selectedTotal}
                    receiptType={receiptType}
                    onReceiptTypeChange={setReceiptType}
                    notes={notes}
                    onNotesChange={setNotes}
                    onSendOrder={handleSendOrder}
                    sendingOrder={sendingOrder}
                    onToggleItem={toggleItem}
                    onRemoveItem={handleRemoveItem}
                    removingItems={removingItems}
                    onRemoveSelectedItems={() =>
                        handleRemoveSelectedItems(
                            selectedItemsList.map((item) => getBasketItemId(item))
                        )
                    }
                    removingSelectedItems={removingSelectedItems}
                    onChangeQuantity={handleUpdateQty}
                    requestedPriceValues={requestedPrices}
                    onRequestedPriceValueChange={setRequestedPriceValue}
                    onRequestPrice={canRequestPrice ? handleRequestPrice : undefined}
                    submittingRequestedPrices={submittingRequestedPrices}
                    fitContentWhenStacked
                    wideLayoutBreakpoint="xl"
                    invoiceVatTotal={invoiceVatTotal}
                    invoiceVatTotalLoading={invoiceVatTotalLoading}
                />
            </div>
        </div>
    );
}
