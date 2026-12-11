"use client";

import { useCallback, useEffect, useState } from "react";
import { calculateBasketInvoiceTotal } from "@/lib/api-client/basket";
import type { IBasketItem } from "@/lib/interface";
import {
    getBasketItemEffectivePrice,
    getBasketItemId,
    getBasketItemQty,
} from "@/lib/utils/basket-helpers";

type UseBasketInvoiceVatTotalParams = {
    enabled?: boolean;
    trdr?: string | number;
    branch?: string | number;
    customerName?: string;
    notes?: string;
    username?: string;
    items: IBasketItem[];
};

function buildLinesKey(items: IBasketItem[]) {
    return items
        .map((item) =>
            [
                getBasketItemId(item),
                getBasketItemQty(item),
                getBasketItemEffectivePrice(item),
            ].join(":")
        )
        .sort()
        .join("|");
}

export function useBasketInvoiceVatTotal({
    enabled = true,
    trdr,
    branch,
    customerName,
    notes = "",
    username,
    items,
}: UseBasketInvoiceVatTotalParams) {
    const [sumLamnt, setSumLamnt] = useState<number | null>(null);
    const [vatTotalLoading, setVatTotalLoading] = useState(false);
    const [refreshNonce, setRefreshNonce] = useState(0);

    const normalizedTrdr = String(trdr ?? "").trim();
    const linesKey = buildLinesKey(items);

    const shouldCalculate =
        enabled &&
        Boolean(normalizedTrdr && branch && username && items.length > 0) &&
        !items.some((item) => getBasketItemEffectivePrice(item) <= 0);

    useEffect(() => {
        if (!shouldCalculate) {
            return;
        }

        const basketItems = items;
        let cancelled = false;

        void (async () => {
            setVatTotalLoading(true);

            try {
                const result = await calculateBasketInvoiceTotal({
                    TRDR: normalizedTrdr,
                    BRANCH: branch,
                    CUSTOMER_NAME: customerName,
                    NOTES: notes,
                    APPUSER_ID: username,
                    items: basketItems,
                });

                if (!cancelled) {
                    setSumLamnt(result.sumLamnt);
                }
            } catch {
                if (!cancelled) {
                    setSumLamnt(null);
                }
            } finally {
                if (!cancelled) {
                    setVatTotalLoading(false);
                }
            }
        })();

        return () => {
            cancelled = true;
        };
        // Items array reference changes each render; `linesKey` is the stable fingerprint.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
        branch,
        customerName,
        linesKey,
        normalizedTrdr,
        notes,
        refreshNonce,
        shouldCalculate,
        username,
    ]);

    const refreshVatTotal = useCallback(() => {
        setRefreshNonce((value) => value + 1);
    }, []);

    return {
        sumLamnt: shouldCalculate ? sumLamnt : null,
        vatTotalLoading: shouldCalculate && vatTotalLoading,
        refreshVatTotal,
    };
}