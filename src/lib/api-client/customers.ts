import axios from "axios";
import {
    ICustomerInfo,
    ApiResponse,
    CustomerByTrdrResponse,
    CustomerByTrdrRoutePayload,
    CustomerSearchPayload,
    CreateRetailCustomerPayload,
    CreateRetailCustomerResponse,
    CustomerStatementResponse,
    CustomerStatementRoutePayload,
    CustomerSalesResponse,
    CustomerSalesRoutePayload,
    CustomerStatementDocumentResponse,
} from "@/lib/interface";
import {
    dedupeCustomersByTrdr,
    normalizeCustomerRow,
} from "@/lib/customers/normalize-customer-row";
import { httpClient } from "@/lib/http/client";

export async function searchCustomers(
    search: string | CustomerSearchPayload
): Promise<ApiResponse<ICustomerInfo>> {
    const { data } = await httpClient.post<ApiResponse<ICustomerInfo>>(
        "/api/customers/search",
        typeof search === "string" ? { search } : search
    );

    if (!data?.success) {
        throw new Error(data.message ?? 'Αποτυχία αναζήτησης πελατών.');
    }

    const rows = dedupeCustomersByTrdr(data.rows);

    return {
        ...data,
        totalcount: rows.length,
        rows,
    };
}

export async function createRetailCustomer(
    payload: CreateRetailCustomerPayload
): Promise<CreateRetailCustomerResponse> {
    try {
        const { data } = await httpClient.post<CreateRetailCustomerResponse>(
            "/api/customers/retail",
            payload
        );

        if (!data?.success || !String(data.id ?? "").trim()) {
            throw new Error(data?.message ?? "Αποτυχία δημιουργίας πελάτη λιανικής.");
        }

        return { ...data, id: String(data.id).trim() };
    } catch (error) {
        if (axios.isAxiosError(error)) {
            const message = (error.response?.data as CreateRetailCustomerResponse | undefined)
                ?.message;

            throw new Error(
                typeof message === "string" && message.trim()
                    ? message
                    : "Αποτυχία δημιουργίας πελάτη λιανικής."
            );
        }

        throw error;
    }
}

// Fetches the complete customer record for a TRDR. The name is only a hint that
// helps the route search the ERP - the returned row is always matched on TRDR.
export async function fetchCustomerByTrdr({
    trdr,
    name,
}: CustomerByTrdrRoutePayload): Promise<ICustomerInfo> {
    const normalizedTrdr = String(trdr ?? "").trim();
    const fallbackMessage = `Δεν βρέθηκαν τα στοιχεία του πελάτη TRDR ${normalizedTrdr}.`;

    if (!normalizedTrdr) {
        throw new Error('Απαιτείται το αναγνωριστικό πελάτη (TRDR).');
    }

    try {
        const { data } = await httpClient.post<CustomerByTrdrResponse>(
            "/api/customers/by-trdr",
            { trdr: normalizedTrdr, name: name?.trim() || undefined }
        );

        if (!data?.success || !data.customer) {
            throw new Error(data?.message?.trim() || fallbackMessage);
        }

        return normalizeCustomerRow(data.customer);
    } catch (error) {
        if (axios.isAxiosError(error)) {
            const message = (error.response?.data as CustomerByTrdrResponse | undefined)
                ?.message;

            throw new Error(
                typeof message === "string" && message.trim() ? message : fallbackMessage
            );
        }

        throw error;
    }
}

export async function fetchCustomerStatement(
    payload: CustomerStatementRoutePayload
): Promise<CustomerStatementResponse> {
    const fallbackMessage = "Αποτυχία ανάκτησης καρτέλας πελάτη.";

    try {
        const { data } = await httpClient.post<CustomerStatementResponse>(
            "/api/customers/statement",
            payload
        );

        if (!data?.success) {
            throw new Error(data?.error?.trim() || data?.message?.trim() || fallbackMessage);
        }

        return {
            ...data,
            totalcount: Number(data.totalcount) || data.rows?.length || 0,
            rows: Array.isArray(data.rows) ? data.rows : [],
        };
    } catch (error) {
        if (axios.isAxiosError(error)) {
            const response = error.response?.data as CustomerStatementResponse | undefined;
            throw new Error(
                response?.error?.trim() || response?.message?.trim() || fallbackMessage
            );
        }

        throw error;
    }
}

export async function fetchCustomerSales(
    payload: CustomerSalesRoutePayload
): Promise<CustomerSalesResponse> {
    const fallbackMessage = "Αποτυχία ανάκτησης πωλήσεων πελάτη.";

    try {
        const { data } = await httpClient.post<CustomerSalesResponse>(
            "/api/customers/sales",
            payload
        );

        if (!data?.success) {
            throw new Error(data?.error?.trim() || data?.message?.trim() || fallbackMessage);
        }

        const rows = Array.isArray(data.rows) ? data.rows : [];
        return { ...data, totalcount: rows.length, rows };
    } catch (error) {
        if (axios.isAxiosError(error)) {
            const response = error.response?.data as CustomerSalesResponse | undefined;
            throw new Error(
                response?.error?.trim() || response?.message?.trim() || fallbackMessage
            );
        }

        throw error;
    }
}

export async function fetchCustomerStatementDocument(
    findoc: string,
    trdr: string
): Promise<CustomerStatementDocumentResponse> {
    const fallbackMessage = "Αποτυχία ανάκτησης παραγγελίας.";

    try {
        const { data } = await httpClient.get<CustomerStatementDocumentResponse>(
            "/api/customers/statement/document",
            { params: { findoc, trdr } }
        );

        if (!data?.success || !data.header) {
            throw new Error(data?.message?.trim() || fallbackMessage);
        }

        return { ...data, lines: Array.isArray(data.lines) ? data.lines : [] };
    } catch (error) {
        if (axios.isAxiosError(error)) {
            const response = error.response?.data as CustomerStatementDocumentResponse | undefined;
            throw new Error(response?.message?.trim() || fallbackMessage);
        }

        throw error;
    }
}
