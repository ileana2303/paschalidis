"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isAxiosError } from "axios";
import {
    getBasketItemBasePrice,
    getBasketItemEffectivePrice,
    getBasketItemId,
    getBasketItemLineTotal,
    getBasketItemQty,
    hasUnpricedBasketItem,
    normalizeBasket,
    UNPRICED_BASKET_NOTICE,
} from "@/lib/utils/basket-helpers";
import type { IBasket, IBasketItem, ICustomerInfo, IItem } from "@/lib/interface";
import { hasInvoiceAfm } from "@/lib/customers/afm";
import {
    useAddItemToBasketMutation,
    useDeleteBasketItemsMutation,
    useFetchBasketItemsMutation,
    useRequestPriceMutation,
    useSubmitBasketOrderMutation,
    useUpdateBasketItemQtyMutation,
    useUpdateRequestedPriceRequestMutation,
} from "@/hooks/queries/useApiMutations";
import {
    applyCustomerDiscount,
    getCustomerBasketUnitPrice,
    parseCustomerDiscountPercentage,
    shouldAutoApprovePriceRequest,
} from "@/lib/utils/customer-price-tier";
import {
    getBasketDiscountOriginalPrice,
    saveBasketDiscountDisplay,
} from "@/lib/utils/basket-discount-display";
import { submitBasketPriceRequest } from "@/lib/utils/basket-price-request";
import toast from "react-hot-toast";
import { parseSoftOneNumber } from "@/lib/utils/number";
import {
    getItemFieldValue,
    parseStockValue,
} from "@/hooks/search-parts/search-parts-stock-utils";

export type ReceiptType = "receipt" | "invoice";

interface UseSearchPartsBasketControllerParams {
    customer: ICustomerInfo | null;
    currentBranchCode: string;
    userId?: string;
    searchItems?: IItem[];
}

function findItemInBasket(basket: IBasket | null, item: IItem): IBasketItem | undefined {
    const mtrl = String(item.MTRL ?? "").trim();
    const itemCode = String(item.ITEM_CODE ?? "").trim();
    return basket?.items.find((line) => mtrl && line.MTRL.trim() === mtrl) ??
        basket?.items.find((line) => itemCode &&
            (line.CODE.trim() === itemCode || line.ITEM_CODE?.trim() === itemCode));
}

export function useSearchPartsBasketController({
    customer,
    currentBranchCode,
    userId,
    searchItems = [],
}: UseSearchPartsBasketControllerParams) {
    const [basket, setBasket] = useState<IBasket | null>(null);
    const [basketLoading, setBasketLoading] = useState(false);
    const [basketError, setBasketError] = useState("");
    const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
    const [receiptType, setReceiptType] = useState<ReceiptType>("invoice");
    const [notes, setNotes] = useState("");
    const [orderSubmittedSuccess, setOrderSubmittedSuccess] = useState(false);
    const [sendingOrder, setSendingOrder] = useState(false);
    const [quantities, setQuantities] = useState<Record<string, number>>({});
    const [addingToBasket, setAddingToBasket] = useState<Set<string>>(new Set());
    const [requestedPrices, setRequestedPrices] = useState<Record<string, string>>({});
    const [discountPercentages, setDiscountPercentages] = useState<Record<string, string>>({});
    const [basketLineRequestedPrices, setBasketLineRequestedPrices] = useState<Record<string, string>>({});
    const [submittingRequestedPrices, setSubmittingRequestedPrices] = useState<Set<string>>(new Set());
    const [submittingBasketLineRequestedPrices, setSubmittingBasketLineRequestedPrices] = useState<Set<string>>(new Set());
    const [removingBasketItems, setRemovingBasketItems] = useState<Set<string>>(new Set());
    const [removingSelectedBasketItems, setRemovingSelectedBasketItems] = useState(false);
    const basketLoadInFlightRef = useRef<Promise<IBasket | undefined> | null>(null);
    const basketLoadInFlightTrdrRef = useRef<string | null>(null);
    const basketLoadInFlightIdRef = useRef<number | null>(null);
    const basketRequestIdRef = useRef(0);
    const itemBasketActionsRef = useRef(new Set<string>());

    const { mutateAsync: fetchBasketItems } = useFetchBasketItemsMutation();
    const { mutateAsync: addItemToBasket } = useAddItemToBasketMutation();
    const { mutateAsync: updateBasketItemQty } = useUpdateBasketItemQtyMutation();
    const { mutateAsync: requestPrice } = useRequestPriceMutation();
    const { mutateAsync: approveRequestedPrice } =
        useUpdateRequestedPriceRequestMutation();
    const { mutateAsync: deleteBasketItems } = useDeleteBasketItemsMutation();
    const { mutateAsync: submitBasketOrder } = useSubmitBasketOrderMutation();

    const getQuantity = useCallback((itemCode: string, fallback = 1) => {
        return quantities[itemCode] ?? fallback;
    }, [quantities]);

    const setQuantity = useCallback((itemCode: string, qty: number) => {
        const normalizedQty = qty < 1 ? 1 : qty;
        setQuantities((prev) => ({ ...prev, [itemCode]: normalizedQty }));
    }, []);

    const clearQuantityOverride = useCallback((itemCode: string) => {
        setQuantities((prev) => {
            if (!(itemCode in prev)) {
                return prev;
            }

            const next = { ...prev };
            delete next[itemCode];
            return next;
        });
    }, []);

    const findBasketItem = useCallback((item: IItem) => findItemInBasket(basket, item), [basket]);

    const reloadBasketLine = useCallback(
        async (mtrl: string | number, itemCode?: string): Promise<IBasketItem> => {
            if (!customer) {
                throw new Error("Δεν έχει επιλεγεί πελάτης.");
            }

            const data = await fetchBasketItems(customer.TRDR);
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
                throw new Error(
                    "Δεν βρέθηκε η γραμμή μετά την επανεισαγωγή στο καλάθι."
                );
            }

            return found;
        },
        [customer, fetchBasketItems]
    );

    const loadBasket = useCallback(async (trdr: string) => {
        const normalizedTrdr = String(trdr).trim();

        if (!normalizedTrdr) {
            return;
        }

        if (
            basketLoadInFlightRef.current &&
            basketLoadInFlightTrdrRef.current === normalizedTrdr
        ) {
            return basketLoadInFlightRef.current;
        }

        const requestId = ++basketRequestIdRef.current;
        setBasketLoading(true);
        setBasketError("");

        const requestPromise = (async () => {
            try {
                const data = await fetchBasketItems(normalizedTrdr);

                if (basketRequestIdRef.current !== requestId) {
                    return;
                }

                const nextBasket = normalizeBasket(data);
                setBasket(nextBasket);
                setSelectedItems(new Set(nextBasket.items.map((item) => getBasketItemId(item))));
                return nextBasket;
            } catch (error) {
                if (basketRequestIdRef.current !== requestId) {
                    return;
                }

                setBasketError(
                    error instanceof Error
                        ? error.message
                        : "Αποτυχία φόρτωσης καλαθιού"
                );
                setSelectedItems(new Set());
            } finally {
                if (basketRequestIdRef.current === requestId) {
                    setBasketLoading(false);
                }

                if (basketLoadInFlightIdRef.current === requestId) {
                    basketLoadInFlightRef.current = null;
                    basketLoadInFlightTrdrRef.current = null;
                    basketLoadInFlightIdRef.current = null;
                }
            }
        })();

        basketLoadInFlightRef.current = requestPromise;
        basketLoadInFlightTrdrRef.current = normalizedTrdr;
        basketLoadInFlightIdRef.current = requestId;

        return requestPromise;
    }, [fetchBasketItems]);

    useEffect(() => {
        let cancelled = false;

        queueMicrotask(() => {
            if (cancelled) {
                return;
            }

            if (customer?.TRDR) {
                setBasket(null);
                setBasketError("");
                setSelectedItems(new Set());
                setRequestedPrices({});
                setDiscountPercentages({});
                setBasketLineRequestedPrices({});
                setSubmittingRequestedPrices(new Set());
                setSubmittingBasketLineRequestedPrices(new Set());
                setAddingToBasket(new Set());
                void loadBasket(customer.TRDR);
                return;
            }

            basketRequestIdRef.current += 1;
            basketLoadInFlightRef.current = null;
            basketLoadInFlightTrdrRef.current = null;
            basketLoadInFlightIdRef.current = null;
            setBasket(null);
            setBasketError("");
            setOrderSubmittedSuccess(false);
            setNotes("");
            setSelectedItems(new Set());
            setRequestedPrices({});
            setDiscountPercentages({});
            setBasketLineRequestedPrices({});
            setSubmittingRequestedPrices(new Set());
            setSubmittingBasketLineRequestedPrices(new Set());
            setAddingToBasket(new Set());
            setBasketLoading(false);
        });

        return () => {
            cancelled = true;
        };
    }, [customer?.TRDR, loadBasket]);

    const handleAddToBasket = useCallback(async (item: IItem) => {
        if (!customer) return;

        const actionKey = `${customer.TRDR}:${item.MTRL}`;
        if (itemBasketActionsRef.current.has(actionKey)) return;

        const normalizedBranch = Number(currentBranchCode);
        if (!Number.isFinite(normalizedBranch) || normalizedBranch <= 0) {
            setBasketError("Δεν βρέθηκε ενεργό κατάστημα χρήστη");
            return;
        }

        const basketItem = findBasketItem(item);
        const baseBasketUnitPrice = getCustomerBasketUnitPrice(item, customer);
        const hasDiscountOverride = Object.prototype.hasOwnProperty.call(
            discountPercentages,
            item.ITEM_CODE
        );
        const discountInput = discountPercentages[item.ITEM_CODE] ?? "";
        const discountPercentage = discountInput.trim()
            ? parseCustomerDiscountPercentage(discountInput)
            : 0;

        if (hasDiscountOverride && discountPercentage == null) {
            toast.error("Η έκπτωση πρέπει να είναι από 0 έως 100%.");
            return;
        }

        const basketUnitPrice = applyCustomerDiscount(
            baseBasketUnitPrice,
            discountPercentage ?? 0
        );
        const hasActiveDiscount =
            hasDiscountOverride && (discountPercentage ?? 0) > 0;
        const discountAutoApproved =
            !hasActiveDiscount ||
            shouldAutoApprovePriceRequest(item, customer, basketUnitPrice);
        const discountNeedsPriceRequest =
            hasActiveDiscount && !discountAutoApproved;
        const erpUnitPrice = discountNeedsPriceRequest
            ? baseBasketUnitPrice
            : basketUnitPrice;

        const shouldUpdatePrice =
            basketItem != null &&
            hasDiscountOverride &&
            (getBasketItemBasePrice(basketItem) !== erpUnitPrice ||
                (discountAutoApproved &&
                    getBasketItemEffectivePrice(basketItem) !== basketUnitPrice));

        if ((!basketItem || shouldUpdatePrice || discountNeedsPriceRequest) && erpUnitPrice <= 0) {
            toast.error("Το είδος δεν έχει διαθέσιμη τιμή για τον πελάτη.");
            return;
        }

        if (discountNeedsPriceRequest && basketUnitPrice <= 0) {
            toast.error("Η έκπτωση οδηγεί σε μη έγκυρη τιμή.");
            return;
        }

        const basketQtyFallback = basketItem ? Math.max(1, getBasketItemQty(basketItem)) : 1;
        const requestedQty = Math.max(1, getQuantity(item.ITEM_CODE, basketQtyFallback));
        const needsStock = !basketItem || requestedQty !== basketQtyFallback;

        const branchStock = Math.max(
            0,
            Math.floor(parseStockValue(getItemFieldValue(item, `YP${currentBranchCode}`)))
        );
        if (needsStock && branchStock <= 0) {
            toast.error("Το είδος δεν έχει απόθεμα στο κατάστημά σας.");
            return;
        }
        if (needsStock && requestedQty > branchStock) {
            toast.error(`Διαθέσιμα στο κατάστημά σας μόνο ${branchStock} τεμ.`);
            return;
        }

        setOrderSubmittedSuccess(false);

        itemBasketActionsRef.current.add(actionKey);
        setAddingToBasket((prev) => new Set(prev).add(item.ITEM_CODE));

        try {
            const needsBasketPriceWrite =
                !basketItem ||
                shouldUpdatePrice ||
                (discountNeedsPriceRequest && basketItem != null);

            if (basketItem) {
                await updateBasketItemQty({
                    BASKETID: basketItem.BASKETID,
                    QTY: requestedQty,
                    ...(needsBasketPriceWrite
                        ? { PRICE_ERP: erpUnitPrice, PRICE_REQ: 0 }
                        : {}),
                });
            } else {
                await addItemToBasket({
                    TRDR: customer.TRDR,
                    MTRL: Number(item.MTRL),
                    QTY: requestedQty,
                    PRICE_ERP: erpUnitPrice,
                    PRICE_REQ: 0,
                    BRANCH: normalizedBranch,
                    TRD_BRANCH:
                        Number(customer.TRDBRANCH) > 0
                            ? Number(customer.TRDBRANCH)
                            : 0,
                    APPUSER_ID: userId,
                });
            }

            const isNewDiscountedLine =
                !basketItem &&
                hasActiveDiscount;
            if ((needsBasketPriceWrite || isNewDiscountedLine) &&
                basketLoadInFlightTrdrRef.current === String(customer.TRDR).trim()) {
                await basketLoadInFlightRef.current;
            }
            const savedBasket = await loadBasket(customer.TRDR);
            const matchingLines =
                savedBasket?.items.filter((line) =>
                    basketItem
                        ? line.BASKETID === basketItem.BASKETID
                        : (
                            String(line.MTRL).trim() === String(item.MTRL).trim() &&
                            getBasketItemBasePrice(line) === erpUnitPrice
                        )
                ) ?? [];
            let savedLine =
                matchingLines.length === 1 ? matchingLines[0] : undefined;

            if (discountNeedsPriceRequest && savedLine) {
                await submitBasketPriceRequest({
                    item,
                    customer,
                    basketItem: savedLine,
                    requestedPrice: basketUnitPrice,
                    requestPrice,
                    approveRequestedPrice,
                    branchCode: normalizedBranch,
                    userId,
                    deleteBasketItems,
                    addItemToBasket,
                    reloadBasketItem: () =>
                        reloadBasketLine(item.MTRL, item.ITEM_CODE),
                });
                savedLine = await reloadBasketLine(item.MTRL, item.ITEM_CODE);
            }

            if (
                shouldUpdatePrice &&
                discountAutoApproved &&
                (!savedLine ||
                    getBasketItemBasePrice(savedLine) !== basketUnitPrice ||
                    getBasketItemEffectivePrice(savedLine) !== basketUnitPrice)
            ) {
                toast.error("Δεν επιβεβαιώθηκε η νέα τιμή στο καλάθι. Δοκιμάστε ξανά.");
                return;
            }

            if (
                savedLine &&
                hasActiveDiscount &&
                (shouldUpdatePrice || isNewDiscountedLine || discountNeedsPriceRequest)
            ) {
                saveBasketDiscountDisplay(savedLine, baseBasketUnitPrice, basketUnitPrice);
                const discountOriginalPrice = getBasketDiscountOriginalPrice(savedLine);
                setBasket((current) => {
                    if (!current) return current;

                    const savedBasketId = savedLine?.BASKETID;

                    return {
                        ...current,
                        items: current.items.map((line) =>
                            line.BASKETID === savedBasketId
                                ? { ...line, discountOriginalPrice }
                                : line
                        ),
                    };
                });
            }
            clearQuantityOverride(item.ITEM_CODE);

            if (discountNeedsPriceRequest) {
                toast.success(
                    "Το αίτημα τιμής για την έκπτωση υποβλήθηκε προς έγκριση."
                );
            } else {
                toast.success(
                    basketItem
                        ? shouldUpdatePrice
                            ? "Η τιμή και η ποσότητα στο καλάθι ενημερώθηκαν."
                            : "Η ποσότητα στο καλάθι ενημερώθηκε."
                        : "Το είδος προστέθηκε στο καλάθι."
                );
            }
        } catch (error) {
            if (isAxiosError(error)) {
                const responseMessage =
                    typeof error.response?.data?.message === "string"
                        ? error.response.data.message
                        : undefined;
                const message = responseMessage ?? error.message;
                setBasketError(message);
                toast.error(message);
            } else {
                const message =
                    error instanceof Error ? error.message : "Αποτυχία προσθήκης στο καλάθι";
                setBasketError(message);
                toast.error(message);
            }
        } finally {
            itemBasketActionsRef.current.delete(actionKey);
            setAddingToBasket((prev) => {
                const next = new Set(prev);
                next.delete(item.ITEM_CODE);
                return next;
            });
        }
    }, [
        addItemToBasket,
        approveRequestedPrice,
        clearQuantityOverride,
        currentBranchCode,
        customer,
        deleteBasketItems,
        discountPercentages,
        findBasketItem,
        getQuantity,
        loadBasket,
        reloadBasketLine,
        requestPrice,
        updateBasketItemQty,
        userId,
    ]);

    const selectedItemsList = useMemo(() => {
        return basket?.items.filter((item) => selectedItems.has(getBasketItemId(item))) ?? [];
    }, [basket?.items, selectedItems]);

    const selectedTotal = useMemo(() => {
        return selectedItemsList.reduce(
            (sum, item) => sum + getBasketItemLineTotal(item),
            0
        );
    }, [selectedItemsList]);

    const setBasketItemQty = useCallback((uid: string, qty: number) => {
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
    }, []);

    const handleUpdateQty = useCallback(async (uid: string, qty: number) => {
        const normalizedQty = Math.max(1, Math.floor(qty));
        const item = basket?.items.find((basketItem) => getBasketItemId(basketItem) === uid);

        if (!item) {
            setBasketError("Δεν βρέθηκε η γραμμή για ενημέρωση ποσότητας");
            return;
        }

        const previousQty = Math.max(1, getBasketItemQty(item));
        if (previousQty === normalizedQty) {
            return;
        }

        // Basket lines carry no stock; cap with the branch stock when the part
        // is among the current search results.
        const catalogItem = searchItems.find(
            (candidate) => String(candidate.MTRL) === String(item.MTRL)
        );
        if (catalogItem && normalizedQty > previousQty) {
            const branchStock = Math.max(
                0,
                Math.floor(parseStockValue(getItemFieldValue(catalogItem, `YP${currentBranchCode}`)))
            );
            if (normalizedQty > branchStock) {
                toast.error(
                    branchStock > 0
                        ? `Διαθέσιμα στο κατάστημά σας μόνο ${branchStock} τεμ.`
                        : "Το είδος δεν έχει απόθεμα στο κατάστημά σας."
                );
                return;
            }
        }

        setBasketError("");
        setOrderSubmittedSuccess(false);
        setBasketItemQty(uid, normalizedQty);

        try {
            await updateBasketItemQty({
                BASKETID: item.BASKETID,
                QTY: normalizedQty,
            });
            toast.success("Η ποσότητα ενημερώθηκε.");
        } catch (error) {
            setBasketItemQty(uid, previousQty);
            const message =
                error instanceof Error
                    ? error.message
                    : "Αποτυχία ενημέρωσης ποσότητας";
            setBasketError(message);
            toast.error(message);
        }
    }, [basket?.items, currentBranchCode, searchItems, setBasketItemQty, updateBasketItemQty]);

    /** Resolves `true` when the order was submitted successfully. */
    const handleSendOrder = useCallback(async (): Promise<boolean> => {
        if (!customer || selectedItemsList.length === 0) {
            return false;
        }
        if (hasUnpricedBasketItem(selectedItemsList)) {
            toast.error(UNPRICED_BASKET_NOTICE);
            return false;
        }

        setSendingOrder(true);
        setBasketError("");
        setOrderSubmittedSuccess(false);

        let submittedSuccessfully = false;
        try {
            await submitBasketOrder({
                TRDR: customer.TRDR,
                BRANCH: currentBranchCode,
                RECEIPT_TYPE: hasInvoiceAfm(customer.AFM) ? receiptType : "receipt",
                CUSTOMER_NAME: customer.NAME,
                NOTES: notes,
                APPUSER_ID: userId,
                items: selectedItemsList,
            });
            submittedSuccessfully = true;
            setOrderSubmittedSuccess(true);
            setNotes("");
            await loadBasket(customer.TRDR);
            toast.success("Η παραγγελία καταχωρήθηκε επιτυχώς.");
        } catch (error) {
            if (!submittedSuccessfully) {
                setOrderSubmittedSuccess(false);
            }
            const message =
                error instanceof Error
                    ? error.message
                    : "Αποτυχία αποστολής παραγγελίας";
            setBasketError(message);
            toast.error(message);
        } finally {
            setSendingOrder(false);
        }

        return submittedSuccessfully;
    }, [currentBranchCode, customer, loadBasket, notes, receiptType, selectedItemsList, submitBasketOrder, userId]);

    const handleRefreshBasket = useCallback(async () => {
        if (!customer) {
            return;
        }

        await loadBasket(customer.TRDR);
    }, [customer, loadBasket]);

    const handleToggleSelectedItem = useCallback((uid: string) => {
        setSelectedItems((prev) => {
            const next = new Set(prev);
            if (next.has(uid)) next.delete(uid);
            else next.add(uid);
            return next;
        });
    }, []);

    const handleRemoveItems = useCallback(async (
        itemsToRemove: IBasket["items"],
        fallbackErrorMessage: string
    ) => {
        const basketIds = itemsToRemove
            .map((item) => String(item.BASKETID ?? "").trim())
            .filter(Boolean);

        if (!customer || basketIds.length === 0) {
            setBasketError("Δεν βρέθηκαν BASKET IDs για διαγραφή");
            return;
        }

        setBasketError("");
        setOrderSubmittedSuccess(false);

        try {
            await deleteBasketItems({
                basketIds,
                tableAction: "USRCUST",
                method: "DELETE",
                s1Key: "1305",
            });
            await loadBasket(customer.TRDR);
            toast.success("Το είδος αφαιρέθηκε από το καλάθι.");
        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : fallbackErrorMessage;
            setBasketError(message);
            toast.error(message);
        }
    }, [customer, deleteBasketItems, loadBasket]);

    const handleRemoveSelectedItems = useCallback(async () => {
        if (selectedItemsList.length === 0) return;

        setRemovingSelectedBasketItems(true);
        try {
            await handleRemoveItems(
                selectedItemsList,
                "Αποτυχία διαγραφής επιλεγμένων γραμμών"
            );
        } finally {
            setRemovingSelectedBasketItems(false);
        }
    }, [handleRemoveItems, selectedItemsList]);

    const handleRemoveItem = useCallback(async (uid: string) => {
        const item = basket?.items.find((basketItem) => getBasketItemId(basketItem) === uid);
        if (!item) {
            setBasketError("Δεν βρέθηκε η γραμμή για διαγραφή");
            return;
        }

        setRemovingBasketItems((prev) => new Set(prev).add(uid));
        try {
            await handleRemoveItems([item], "Αποτυχία διαγραφής γραμμής");
        } finally {
            setRemovingBasketItems((prev) => {
                const next = new Set(prev);
                next.delete(uid);
                return next;
            });
        }
    }, [basket?.items, handleRemoveItems]);

    const setRequestedPriceValue = useCallback((itemCode: string, value: string) => {
        setRequestedPrices((prev) => ({
            ...prev,
            [itemCode]: value,
        }));
    }, []);

    const setDiscountPercentageValue = useCallback((itemCode: string, value: string) => {
        setDiscountPercentages((prev) => ({
            ...prev,
            [itemCode]: value,
        }));
    }, []);

    const setBasketLineRequestedPriceValue = useCallback((uid: string, value: string) => {
        setBasketLineRequestedPrices((prev) => ({
            ...prev,
            [uid]: value,
        }));
    }, []);

    const handleRequestPrice = useCallback(async (item: IItem) => {
        if (!customer) return;

        const actionKey = `${customer.TRDR}:${item.MTRL}`;
        if (itemBasketActionsRef.current.has(actionKey)) return;

        const requestedPriceInput = requestedPrices[item.ITEM_CODE] ?? "";
        const requestedPrice = parseSoftOneNumber(requestedPriceInput);

        if (!requestedPriceInput || requestedPrice == null || requestedPrice <= 0) {
            return;
        }

        const normalizedBranch = Number(currentBranchCode);
        if (!Number.isFinite(normalizedBranch) || normalizedBranch <= 0) {
            setBasketError("Δεν βρέθηκε ενεργό κατάστημα χρήστη");
            return;
        }

        setOrderSubmittedSuccess(false);

        itemBasketActionsRef.current.add(actionKey);
        setSubmittingRequestedPrices((prev) => new Set(prev).add(item.ITEM_CODE));

        let creatingBasketLine = false;
        try {
            let basketItem = findBasketItem(item);
            const newLineQuantity = Math.max(1, getQuantity(item.ITEM_CODE));

            if (!basketItem) {
                const currentBasket = await loadBasket(customer.TRDR);
                if (!currentBasket) {
                    throw new Error("Δεν ήταν δυνατή η φόρτωση του καλαθιού για το αίτημα τιμής.");
                }

                basketItem = findItemInBasket(currentBasket, item);
                if (!basketItem) {
                    const branchStock = Math.max(
                        0,
                        Math.floor(parseStockValue(getItemFieldValue(item, `YP${currentBranchCode}`)))
                    );
                    if (branchStock <= 0) {
                        throw new Error("Το είδος δεν έχει απόθεμα στο κατάστημά σας.");
                    }
                    if (newLineQuantity > branchStock) {
                        throw new Error(`Διαθέσιμα στο κατάστημά σας μόνο ${branchStock} τεμ.`);
                    }
                    creatingBasketLine = true;
                }
            }

            await submitBasketPriceRequest({
                item,
                customer,
                basketItem,
                newLineQuantity,
                requestedPrice,
                requestPrice,
                approveRequestedPrice,
                branchCode: normalizedBranch,
                userId,
                deleteBasketItems,
                addItemToBasket,
                reloadBasketItem: () =>
                    reloadBasketLine(item.MTRL, item.ITEM_CODE),
            });

            if (creatingBasketLine) clearQuantityOverride(item.ITEM_CODE);
            setRequestedPrices((prev) => ({ ...prev, [item.ITEM_CODE]: "" }));
            await loadBasket(customer.TRDR);

            toast.success("Το αίτημα τιμής υποβλήθηκε.");
        } catch (error) {
            if (creatingBasketLine) await loadBasket(customer.TRDR);
            const responseMessage = isAxiosError(error) ? error.response?.data?.message : undefined;
            const message = typeof responseMessage === "string"
                ? responseMessage
                : error instanceof Error ? error.message : "Αποτυχία αιτήματος τιμής";
            setBasketError(message);
            toast.error(message);
        } finally {
            itemBasketActionsRef.current.delete(actionKey);
            setSubmittingRequestedPrices((prev) => {
                const next = new Set(prev);
                next.delete(item.ITEM_CODE);
                return next;
            });
        }
    }, [
        addItemToBasket,
        approveRequestedPrice,
        clearQuantityOverride,
        currentBranchCode,
        customer,
        deleteBasketItems,
        requestedPrices,
        findBasketItem,
        getQuantity,
        loadBasket,
        reloadBasketLine,
        requestPrice,
        userId,
    ]);

    const handleRequestBasketLinePrice = useCallback(async (uid: string) => {
        if (!customer) return;

        const requestedPriceInput = basketLineRequestedPrices[uid] ?? "";
        const requestedPrice = parseSoftOneNumber(requestedPriceInput);
        const basketItem = basket?.items.find((item) => getBasketItemId(item) === uid);

        if (!basketItem) {
            setBasketError("Δεν βρέθηκε η γραμμή για αίτημα τιμής");
            return;
        }

        if (!requestedPriceInput || requestedPrice == null || requestedPrice <= 0) {
            return;
        }

        const normalizedBranch = Number(currentBranchCode);
        if (!Number.isFinite(normalizedBranch) || normalizedBranch <= 0) {
            setBasketError("Δεν βρέθηκε ενεργό κατάστημα χρήστη");
            return;
        }

        setBasketError("");
        setOrderSubmittedSuccess(false);
        setSubmittingBasketLineRequestedPrices((prev) => new Set(prev).add(uid));

        const catalogItem = searchItems.find(
            (candidate) => String(candidate.MTRL) === String(basketItem.MTRL)
        );

        try {
            await submitBasketPriceRequest({
                item: catalogItem ?? null,
                customer,
                basketItem,
                requestedPrice,
                requestPrice,
                approveRequestedPrice,
                branchCode: normalizedBranch,
                userId,
                deleteBasketItems,
                addItemToBasket,
                reloadBasketItem: () =>
                    reloadBasketLine(catalogItem?.MTRL ?? basketItem.MTRL, catalogItem?.ITEM_CODE),
            });

            setBasketLineRequestedPrices((prev) => ({ ...prev, [uid]: "" }));
            await loadBasket(customer.TRDR);

            toast.success("Το αίτημα τιμής υποβλήθηκε.");
        } catch (error) {
            if (isAxiosError(error)) {
                const responseMessage =
                    typeof error.response?.data?.message === "string"
                        ? error.response.data.message
                        : undefined;
                const message = responseMessage ?? error.message;
                setBasketError(message);
                toast.error(message);
            } else {
                const message =
                    error instanceof Error ? error.message : "Αποτυχία αιτήματος τιμής";
                setBasketError(message);
                toast.error(message);
            }
        } finally {
            setSubmittingBasketLineRequestedPrices((prev) => {
                const next = new Set(prev);
                next.delete(uid);
                return next;
            });
        }
    }, [
        addItemToBasket,
        approveRequestedPrice,
        basket?.items,
        basketLineRequestedPrices,
        currentBranchCode,
        customer,
        deleteBasketItems,
        loadBasket,
        reloadBasketLine,
        requestPrice,
        searchItems,
        userId,
    ]);

    const formatPrice = useCallback((price: number | string | null | undefined) => {
        if (price == null) return "—";
        const num = Number(price);
        if (isNaN(num)) return "—";
        return num.toFixed(2) + " €";
    }, []);

    return {
        basket,
        basketLoading,
        basketError,
        selectedItems,
        selectedItemsList,
        selectedTotal,
        receiptType,
        setReceiptType,
        notes,
        setNotes,
        orderSubmittedSuccess,
        sendingOrder,
        addingToBasket,
        requestedPrices,
        discountPercentages,
        basketLineRequestedPrices,
        submittingRequestedPrices,
        submittingBasketLineRequestedPrices,
        removingBasketItems,
        removingSelectedBasketItems,
        getQuantity,
        setQuantity,
        findBasketItem,
        setRequestedPriceValue,
        setDiscountPercentageValue,
        setBasketLineRequestedPriceValue,
        formatPrice,
        handleAddToBasket,
        handleRequestPrice,
        handleRequestBasketLinePrice,
        handleSendOrder,
        handleRefreshBasket,
        handleToggleSelectedItem,
        handleRemoveItem,
        handleRemoveSelectedItems,
        handleUpdateQty,
        setSelectedItems,
    };
}
