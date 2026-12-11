import { getSaldocSeriesByBranchCode } from "@/lib/auth/branches";
import { getSoftOneClientID } from "@/lib/softone";
import { parseSoftOneNumber } from "@/lib/utils/number";
import { calculateSetDataEnvelope } from "../shared/setdata-envelope";
import { postSetDataCalculate } from "../shared/post-setdata-calculate";
import {
    normalizeOrderLines,
    requireAppUserId,
    requireLines,
    requireRawItems,
} from "../shared/lines";
import { jsonSafeNumber, resolveIsoDate } from "../validation";
import { buildBasketPayload } from "./build-basket-payload";
import {
    BASKET_ENDPOINT_ENV_KEY,
    BASKET_PAYMENT,
    BASKET_SHIPKIND,
    BASKET_SOCASH,
    BASKET_TRUCKS,
} from "./basket-constants";
import type { BasketOrderRequestBody, RawBasketItem } from "./submit-basket-order";

export type { BasketOrderRequestBody } from "./submit-basket-order";

const CALCULATE_LOG_LABEL = "[orders/basket/calculate]";
const SUMLAMNT_LOCATE_INFO = "SALDOC:SUMLAMNT";

type CalculateSaldocRow = {
    SUMLAMNT?: string | number;
};

type CalculateBasketData = {
    SALDOC?: CalculateSaldocRow[];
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
        throw new Error("Λείπει το όνομα χρήστη (username).");
    }

    return username;
}

function parseSumLamnt(data: CalculateBasketData) {
    const row = Array.isArray(data.SALDOC) ? data.SALDOC[0] : undefined;
    const parsed = parseSoftOneNumber(row?.SUMLAMNT);

    return parsed != null && parsed >= 0 ? parsed : null;
}

/**
 * Invoice (Τιμολόγιο) basket total with VAT via SoftOne calculate + SUMLAMNT.
 * Same SALDOC/ITELINES payload as submit, without persisting a document.
 */
export async function calculateBasketInvoiceTotal(body: BasketOrderRequestBody) {
    requireAppUserId(body.appUserId);
    const cccExtUser = requireUsername(body.username ?? body.appUserId);
    const rawItems = requireRawItems(body.items) as RawBasketItem[];
    const lines = requireLines(normalizeOrderLines(rawItems));

    const lineWithoutPrice = lines.find((line) => line.price <= 0);

    if (lineWithoutPrice) {
        throw new Error(
            `Λείπει έγκυρη τιμή (PRICE) για το είδος MTRL ${lineWithoutPrice.mtrl}.`
        );
    }

    const branch =
        jsonSafeNumber(body.branch) ??
        firstItemNumber(rawItems, ["branch", "BRANCH"]);

    if (!branch) {
        throw new Error("Λείπει το υποκατάστημα υποβολής της παραγγελίας.");
    }

    const series = getSaldocSeriesByBranchCode(branch, "invoice");

    if (!series) {
        throw new Error(
            `Δεν βρέθηκε σειρά παραγγελίας για το υποκατάστημα υποβολής (${branch}).`
        );
    }

    const clientID = getSoftOneClientID(branch);

    if (!clientID) {
        throw new Error("Δεν έχει ρυθμιστεί ο πελάτης setData SoftOne.");
    }

    const customerTrdr = jsonSafeNumber(body.trdr);

    if (!customerTrdr) {
        throw new Error("Λείπει ο πελάτης (TRDR) της παραγγελίας.");
    }

    const trdBranch =
        nonNegativeNumber(body.trdBranch) ??
        firstItemNonNegativeNumber(rawItems, ["trdBranch", "TRD_BRANCH"]) ??
        0;

    const setDataPayload = buildBasketPayload({
        clientID,
        series,
        customerTrdr,
        customerName: body.customerName,
        receiptType: "invoice",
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

    const payload = calculateSetDataEnvelope(setDataPayload, SUMLAMNT_LOCATE_INFO);

    const data = await postSetDataCalculate<CalculateBasketData>({
        payload,
        endpointEnvKey: BASKET_ENDPOINT_ENV_KEY,
        logLabel: CALCULATE_LOG_LABEL,
        failureMessage: "Αποτυχία υπολογισμού συνόλου με ΦΠΑ.",
    });

    return {
        success: true as const,
        sumLamnt: parseSumLamnt(data),
    };
}