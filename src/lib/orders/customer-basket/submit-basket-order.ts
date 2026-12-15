import { getSaldocSeriesByBranchCode } from "@/lib/auth/branches";
import { hasInvoiceAfm } from "@/lib/customers/afm";
import { findCustomerByTrdr } from "@/lib/customers/find-customer-by-trdr";
import type { IBasketItem } from "@/lib/interface";
import { getSoftOneClientID, parseJsonWithEncodingFallback } from "@/lib/softone";
import { getBasketItemEffectivePrice } from "@/lib/utils/basket-helpers";
import { parseSoftOneNumber } from "@/lib/utils/number";
import { linkBasketRowsToDocument } from "../shared/link-basket-to-document";
import {
    normalizeOrderLines,
    requireAppUserId,
    requireLines,
    requireRawItems,
    type OrderLine,
    type RawOrderItem,
} from "../shared/lines";
import { postSetDataDocument } from "../shared/post-setdata";
import { jsonSafeNumber, resolveIsoDate, uniqueBasketIds } from "../validation";
import { buildBasketPayload } from "./build-basket-payload";
import { fetchBasketStock, fetchCustomerBasket } from "./basket-availability";
import {
    BASKET_ENDPOINT_ENV_KEY,
    BASKET_LOG_LABEL,
    BASKET_PAYMENT,
    BASKET_SHIPKIND,
    BASKET_SOCASH,
    BASKET_TABLE_ACTION,
    BASKET_TRUCKS,
    type BasketReceiptType,
} from "./basket-constants";

export type RawBasketItem = RawOrderItem & {
    branch?: unknown;
    BRANCH?: unknown;
    trdBranch?: unknown;
    TRD_BRANCH?: unknown;
};

export type BasketOrderRequestBody = {
    appUserId: string;
    /** Login username for SALDOC.CCCEXTUSER (prefer session on API route). */
    username?: string;
    deliveryDate?: string;
    notes?: string;
    receiptType?: BasketReceiptType;
    customerName?: string;
    trdr?: number;
    trdBranch?: number;
    branch?: number;
    items: RawBasketItem[];
};

function firstItemNumber(items: RawBasketItem[], keys: string[]) {
    for (const item of items) {
        for (const key of keys) {
            const parsed = jsonSafeNumber(item[key]);

            if (parsed != null) {
                return parsed;
            }
        }
    }

    return undefined;
}

function nonNegativeNumber(value: unknown) {
    const parsed = Number(value);

    return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

function firstItemNonNegativeNumber(items: RawBasketItem[], keys: string[]) {
    for (const item of items) {
        for (const key of keys) {
            const parsed = nonNegativeNumber(item[key]);

            if (parsed != null) {
                return parsed;
            }
        }
    }

    return undefined;
}

function requireUsername(value: unknown) {
    const username = String(value ?? "").trim();

    if (!username) {
        throw new Error('Λείπει το όνομα χρήστη (username).');
    }

    return username;
}

async function validateBasketAvailability(
    clientID: string,
    trdr: number,
    branch: number,
    lines: OrderLine[]
) {
    const response = await fetchCustomerBasket(clientID, String(trdr));
    if (!response.ok) throw new Error("Δεν ήταν δυνατός ο έλεγχος του καλαθιού.");

    const data = await parseJsonWithEncodingFallback(response) as { success?: boolean; rows?: IBasketItem[] };
    if (data?.success === false || !Array.isArray(data?.rows)) {
        throw new Error("Δεν ήταν δυνατός ο έλεγχος του καλαθιού.");
    }

    const rowsById = new Map(data.rows.map((row) => [String(row.BASKETID).trim(), row]));
    const selectedRows = [];
    const requestedQty = new Map<number, number>();
    for (const line of lines) {
        const row = rowsById.get(line.basketId);
        const storedQty = parseSoftOneNumber(row?.TOTAL_QTY ?? row?.QTY ?? row?.BASKET_QTY);
        if (!row || Number(row.MTRL) !== line.mtrl || storedQty !== line.qty ||
            Math.abs(getBasketItemEffectivePrice(row) - line.price) > 0.0001) {
            throw new Error("Το καλάθι έχει αλλάξει. Ανανεώστε το πριν από την υποβολή.");
        }
        rowsById.delete(line.basketId);
        selectedRows.push(row);
        requestedQty.set(line.mtrl, (requestedQty.get(line.mtrl) ?? 0) + line.qty);
    }

    const stock = await fetchBasketStock(clientID, selectedRows, String(branch));
    for (const [mtrl, qty] of requestedQty) {
        const available = stock.get(mtrl);
        if (available == null || qty > available) {
            throw new Error(`Μη επιβεβαιωμένο ή ανεπαρκές απόθεμα για το είδος MTRL ${mtrl}. Ανανεώστε το καλάθι.`);
        }
    }
}

/** The submitting branch: it owns the document and decides SERIES and the setData clientID. */
export function resolveBasketBranch(body: Pick<BasketOrderRequestBody, "branch" | "items">) {
    const rawItems = Array.isArray(body.items) ? body.items : [];

    return (
        jsonSafeNumber(body.branch) ??
        firstItemNumber(rawItems, ["branch", "BRANCH"])
    );
}

/**
 * Καλάθι Πελάτη: one setData document for the whole basket, then a single
 * MASS_DELETE / LINK_S1 for every basket row it contained.
 */
export async function submitBasketOrder(body: BasketOrderRequestBody) {
    const sqlClientID = getSoftOneClientID();

    if (!sqlClientID) {
        throw new Error('Δεν έχει ρυθμιστεί ο SQL πελάτης SoftOne.');
    }

    const appUserId = requireAppUserId(body.appUserId);
    const cccExtUser = requireUsername(body.username);
    const rawItems = requireRawItems(body.items) as RawBasketItem[];
    const lines = requireLines(normalizeOrderLines(rawItems));

    const lineWithoutPrice = lines.find((line) => line.price <= 0);

    if (lineWithoutPrice) {
        throw new Error(
            `Λείπει έγκυρη τιμή (PRICE) για το είδος MTRL ${lineWithoutPrice.mtrl}.`
        );
    }

    // The branch that submits the order owns the Picking List document and
    // decides both SERIES and the setData clientID.
    const branch = resolveBasketBranch({ branch: body.branch, items: rawItems });

    if (!branch) {
        throw new Error('Λείπει το υποκατάστημα υποβολής της παραγγελίας.');
    }

    const receiptType: BasketReceiptType =
        body.receiptType === "receipt" ? "receipt" : "invoice";
    const series = getSaldocSeriesByBranchCode(branch, receiptType);

    if (!series) {
        throw new Error(
            `Δεν βρέθηκε σειρά παραγγελίας για το υποκατάστημα υποβολής (${branch}).`
        );
    }

    const clientID = getSoftOneClientID(branch);

    if (!clientID) {
        throw new Error('Δεν έχει ρυθμιστεί ο πελάτης setData SoftOne.');
    }

    const customerTrdr = jsonSafeNumber(body.trdr);

    if (!customerTrdr) {
        throw new Error('Λείπει ο πελάτης (TRDR) της παραγγελίας.');
    }

    await validateBasketAvailability(sqlClientID, customerTrdr, branch, lines);

    if (receiptType === "invoice") {
        const customer = await findCustomerByTrdr(sqlClientID, String(customerTrdr), body.customerName);
        if (!hasInvoiceAfm(customer?.AFM)) {
            throw new Error("Για έκδοση τιμολογίου απαιτείται επιβεβαιωμένο ΑΦΜ 9 ψηφίων διαφορετικό από 000000000. Επιλέξτε Απόδειξη.");
        }
    }

    const trdBranch =
        nonNegativeNumber(body.trdBranch) ??
        firstItemNonNegativeNumber(rawItems, ["trdBranch", "TRD_BRANCH"]) ??
        0;

    const payload = buildBasketPayload({
        clientID,
        series,
        customerTrdr,
        customerName: body.customerName,
        receiptType,
        trdBranch,
        payment: BASKET_PAYMENT,
        trucks: BASKET_TRUCKS,
        deliveryDate: resolveIsoDate(body.deliveryDate),
        remarks: String(body.notes ?? "").trim(),
        shipKind: BASKET_SHIPKIND,
        socash: BASKET_SOCASH,
        cccExtUser,
        lines: lines.map((line) => ({
            MTRL: line.mtrl,
            QTY1: line.qty,
            PRICE: line.price,
        })),
    });

    const documentId = await postSetDataDocument({
        payload,
        endpointEnvKey: BASKET_ENDPOINT_ENV_KEY,
        logLabel: BASKET_LOG_LABEL,
        failureMessage: 'Αποτυχία υποβολής παραγγελίας στο SoftOne.',
        missingIdMessage:
            'Η παραγγελία υποβλήθηκε αλλά λείπει το αναγνωριστικό από την απάντηση.',
    });

    const basketIds = uniqueBasketIds(lines);

    await linkBasketRowsToDocument({
        sqlClientID,
        basketIds,
        tableAction: BASKET_TABLE_ACTION,
        submitType: "basket",
        documentId,
        appUserId,
        logLabel: BASKET_LOG_LABEL,
    });

    return {
        success: true as const,
        id: documentId,
        orderIds: [documentId],
        basketIds,
    };
}
