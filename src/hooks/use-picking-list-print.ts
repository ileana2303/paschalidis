"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import toast from "react-hot-toast";
import { fetchPickingListDocument } from "@/lib/api-client/picking-list";
import type { PickingListOrder } from "@/lib/picking-list";

async function loadPrintOrder(order: PickingListOrder): Promise<PickingListOrder> {
  const { lines } = await fetchPickingListDocument(order.findoc, order.branch);
  const detailsByLine = new Map(
    order.details.map((detail) => [detail.lineNumber, detail])
  );
  return {
    ...order,
    details: lines.map((line) => {
      const detail = detailsByLine.get(line.lineNumber);
      return {
        lineNumber: line.lineNumber,
        code: line.code || detail?.code || "",
        description: line.description || detail?.description || "",
        quantity: line.quantity,
        comment: line.comment,
        positions: detail?.positions ?? [],
        positionsByLocation: detail?.positionsByLocation ?? { P: "", C: "", M: "" },
      };
    }),
  };
}

export function usePickingListPrint() {
  const [ordersToPrint, setOrdersToPrint] = useState<PickingListOrder[] | null>(null);
  const [preparingPrint, setPreparingPrint] = useState(false);
  const printInProgress = useRef(false);

  useEffect(() => {
    const clearPrintOrders = () => setOrdersToPrint(null);
    window.addEventListener("afterprint", clearPrintOrders);
    return () => window.removeEventListener("afterprint", clearPrintOrders);
  }, []);

  const printOrders = async (orders: PickingListOrder[]) => {
    if (orders.length === 0 || printInProgress.current) return;

    printInProgress.current = true;
    setPreparingPrint(true);
    try {
      const printOrders: PickingListOrder[] = [];
      const batchSize = 5;
      for (let start = 0; start < orders.length; start += batchSize) {
        const batch = orders.slice(start, start + batchSize);
        printOrders.push(...await Promise.all(batch.map(loadPrintOrder)));
      }

      // Commit the refreshed lines before the browser captures the print view.
      flushSync(() => setOrdersToPrint(printOrders));
      window.print();
    } catch {
      toast.error("Δεν ήταν δυνατή η φόρτωση των γραμμών για την εξαγωγή PDF.");
    } finally {
      printInProgress.current = false;
      setPreparingPrint(false);
    }
  };

  return { ordersToPrint, printOrders, preparingPrint };
}
