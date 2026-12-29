"use client";

import { useCallback, useEffect, useEffectEvent, useRef } from "react";
import { invalidateStockRequestListRequest } from "@/lib/api-client/items";
import { storageKey } from "@/lib/storage-keys";

// Exchange notifications only. Each tab reads its own authenticated basket list.
export function useSupplierBasketSync<T>(branch: string, refetch: () => Promise<T>) {
    const channel = useRef<BroadcastChannel | null>(null);
    const refresh = useEffectEvent(() => {
        invalidateStockRequestListRequest({ branch, origin: "PASCHALIDIS" });
        void refetch();
    });

    useEffect(() => {
        if (!branch) return;
        if (typeof BroadcastChannel !== "undefined") {
            channel.current = new BroadcastChannel(storageKey(`supplier-baskets:${branch}`));
            channel.current.onmessage = refresh;
        }
        window.addEventListener("focus", refresh);
        return () => {
            window.removeEventListener("focus", refresh);
            channel.current?.close();
            channel.current = null;
        };
    }, [branch]);

    return useCallback(() => {
        invalidateStockRequestListRequest({ branch, origin: "PASCHALIDIS" });
        channel.current?.postMessage("changed");
        return refetch();
    }, [branch, refetch]);
}
