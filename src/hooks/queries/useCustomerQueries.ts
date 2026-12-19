"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchCustomerStatementDocument } from "@/lib/api-client/customers";

/** Wholesale order behind a statement movement, read with S1 getData (SALDOC). */
export function useCustomerStatementDocumentQuery(findoc: string, trdr: string) {
    return useQuery({
        queryKey: ["customers", "statement-document", trdr, findoc],
        queryFn: () => fetchCustomerStatementDocument(findoc, trdr),
        enabled: Boolean(findoc && trdr),
        staleTime: 5 * 60 * 1000,
    });
}
