"use client";

import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import type { PickingListOrder } from "@/lib/picking-list";

export function usePickingListPrint() {
  const [ordersToPrint, setOrdersToPrint] = useState<PickingListOrder[] | null>(null);

  useEffect(() => {
    const clearPrintOrders = () => setOrdersToPrint(null);
    window.addEventListener("afterprint", clearPrintOrders);
    return () => window.removeEventListener("afterprint", clearPrintOrders);
  }, []);

  const printOrders = (orders: PickingListOrder[]) => {
    if (orders.length === 0) return;

    // Commit the requested orders before the browser captures the print view.
    flushSync(() => setOrdersToPrint(orders));
    window.print();
  };

  return { ordersToPrint, printOrders };
}
