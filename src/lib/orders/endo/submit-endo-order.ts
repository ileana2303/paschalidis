import { getTrdBranchByBranchCode } from "@/lib/auth/branches";
import type { EndoListExoPayload, EndoSubmitGroupResult } from "@/lib/interface";
import {
    getRequiredBranchSoftOneClientID,
    getSoftOneEndpoint,
    parseJsonWithEncodingFallback,
    postSoftOne,
} from "@/lib/softone";
import { resolveEndoFulfillmentBranches } from "@/lib/utils/endo-lists";
import { linkBasketRowsToDocument } from "../shared/link-basket-to-document";
import {
    requireAppUserId,
    requireRawItems,
} from "../shared/lines";
import { postSetDataDocument, SetDataRejectedError } from "../shared/post-setdata";
import { resolveIsoDate, validateBasketIds } from "../validation";
import { buildEndoPayload } from "./build-endo-payload";
import { buildEndoComments } from "./endo-comments";
import {
    ENDO_ENDPOINT_ENV_KEY,
    ENDO_LOG_LABEL,
    ENDO_TABLE_ACTION,
    ENDO_TRDR,
} from "./endo-constants";
import { normalizeEndoLines, type EndoLine, type RawEndoItem } from "./endo-lines";

export type EndoOrderRequestBody = {
    appUserId: string;
    deliveryDate?: string;
    notes?: string;
    items: RawEndoItem[];
};

// In-process protection for overlapping submissions and ERP responses that need reconciliation.
const reservedBasketIds = new Set<string>();
const unresolvedBasketIds = new Map<string, EndoSubmitGroupResult>();

/**
 * Branch-dependent header values for one ENDO line. The fixed SALDOC values live
 * in `endo-constants.ts`; this only resolves what the branches decide.
 *
 * Example - branch 1000 is logged in and asks 5 pieces from 1006:
 *   supplyingBranch  1006 -> BRANCHSEC 1006, WHOUSESEC 1006 and the setData clientID
 *   requestingBranch 1000 -> TRDBRANCH 15
 */
function resolveEndoLineHeader(line: EndoLine) {
    const { supplyingBranch, requestingBranch } = line;

    // The branch that sends the items owns the document, so it also owns the
    // setData clientID it is submitted with.
    const clientID = getRequiredBranchSoftOneClientID(supplyingBranch);

    const trdBranch = getTrdBranchByBranchCode(requestingBranch);

    if (!trdBranch) {
        throw new Error(
            `Δεν βρέθηκε TRDBRANCH για το υποκατάστημα αίτησης (${requestingBranch})`
        );
    }

    return {
        clientID,
        trdBranch,
        supplyingBranch,
    };
}

async function verifyPendingLines(lines: EndoLine[], clientID: string, supplyingBranch: number) {
    const payload: EndoListExoPayload = {
        service: "SqlData",
        clientID,
        appId: "1305",
        SqlName: "ENDO_LIST_EXO",
        BRANCH: String(supplyingBranch),
    };
    const response = await postSoftOne(payload);
    if (!response.ok) {
        throw new Error("Αποτυχία ελέγχου εκκρεμών αιτημάτων στο S1.");
    }
    const data = await parseJsonWithEncodingFallback<{
        success?: boolean;
        rows?: Array<Record<string, unknown>>;
    }>(response);
    if (data.success === false || !Array.isArray(data.rows)) {
        throw new Error("Αποτυχία ελέγχου εκκρεμών αιτημάτων στο S1.");
    }
    const pending = new Map(
        data.rows.filter(Boolean).map((row) => [String(row.BASKETID ?? row.ID ?? "").trim(), row])
    );
    for (const line of lines) {
        const row = pending.get(line.basketId);
        const route = row && resolveEndoFulfillmentBranches(
            { BRANCH: String(row.BRANCH ?? ""), TO_BRANCH: String(row.TO_BRANCH ?? "") },
            String(supplyingBranch)
        );
        if (!row || Number(row.MTRL) !== line.mtrl || route?.requestingBranch !== line.requestingBranch) {
            throw new Error(`Το αίτημα ${line.basketId} δεν είναι πλέον διαθέσιμο για αυτή την ενδοδιακίνηση. Ανανεώστε τη λίστα.`);
        }
    }
}

export async function submitEndoOrder(body: EndoOrderRequestBody) {
    const appUserId = requireAppUserId(body.appUserId);
    const items = requireRawItems(body.items);
    const lines = normalizeEndoLines(items);
    const deliveryDate = resolveIsoDate(body.deliveryDate);
    const remarks = String(body.notes ?? "").trim();
    const allBasketIds = lines.map((line) => line.basketId);
    validateBasketIds(allBasketIds);
    if (lines.length !== items.length || new Set(allBasketIds).size !== lines.length ||
        lines.some((line) => ![line.mtrl, line.qty, line.supplyingBranch, line.requestingBranch].every(Number.isSafeInteger))) {
        throw new Error("Η αποστολή περιέχει διπλές ή μη έγκυρες γραμμές.");
    }

    const groupedLines = new Map<string, EndoLine[]>();
    for (const line of lines) {
        const key = `${line.supplyingBranch}:${line.requestingBranch}`;
        const group = groupedLines.get(key);
        if (group) group.push(line);
        else groupedLines.set(key, [line]);
    }

    getSoftOneEndpoint({ endpointEnvKey: ENDO_ENDPOINT_ENV_KEY });
    const preparedGroups = Array.from(groupedLines.values(), (group) => {
        const first = group[0];
        const { supplyingBranch, requestingBranch } = first;
        const { clientID, trdBranch } = resolveEndoLineHeader(first);
        const basketIds = group.map((line) => line.basketId);
        const payload = buildEndoPayload({
            clientID,
            trdr: ENDO_TRDR,
            trdBranch,
            deliveryDate,
            comments: buildEndoComments({
                basketId: first.basketId,
                requestCount: group.length,
                supplyingBranch,
                requestingBranch,
                customerName: group.length === 1 ? first.customerName : undefined,
            }),
            remarks,
            supplyingBranch,
            cccExtUser: appUserId,
            lines: group.map((line) => ({ MTRL: line.mtrl, QTY1: line.qty })),
        });
        return { group, clientID, payload, supplyingBranch, requestingBranch, basketIds };
    });

    const groups: EndoSubmitGroupResult[] = [];
    for (const { group, clientID, payload, supplyingBranch, requestingBranch, basketIds } of preparedGroups) {
        const result = { supplyingBranch, requestingBranch, basketIds };
        const unresolvedIds = basketIds.filter((id) => unresolvedBasketIds.has(id));
        const unresolved = unresolvedBasketIds.get(unresolvedIds[0]);
        if (unresolved) {
            groups.push({
                ...result,
                basketIds: unresolvedIds,
                status: unresolved.status,
                documentId: unresolvedIds.every((id) => unresolvedBasketIds.get(id) === unresolved)
                    ? unresolved.documentId : undefined,
                message: "Η επιλογή περιέχει αίτημα από προηγούμενη αποστολή που χρειάζεται έλεγχο στο S1.",
            });
            continue;
        }
        if (basketIds.some((id) => reservedBasketIds.has(id))) {
            groups.push({ ...result, status: "rejected", message: "Εκτελείται ήδη αποστολή για κάποιο από τα αιτήματα." });
            continue;
        }
        basketIds.forEach((id) => reservedBasketIds.add(id));

        let attempted = false;
        let documentId: string | undefined;
        try {
            await verifyPendingLines(group, clientID, supplyingBranch);
            attempted = true;
            documentId = await postSetDataDocument({
                payload,
                endpointEnvKey: ENDO_ENDPOINT_ENV_KEY,
                logLabel: ENDO_LOG_LABEL,
                failureMessage: "Αποτυχία υποβολής ενδοδιακίνησης",
                missingIdMessage: "Το S1 δεν επέστρεψε αναγνωριστικό παραστατικού.",
            });
            await linkBasketRowsToDocument({
                sqlClientID: clientID,
                basketIds,
                tableAction: ENDO_TABLE_ACTION,
                submitType: "endo",
                documentId,
                appUserId,
                logLabel: ENDO_LOG_LABEL,
            });
            groups.push({ ...result, status: "completed", documentId });
        } catch (error) {
            console.error(ENDO_LOG_LABEL, result, documentId, error);
            const failed: EndoSubmitGroupResult = documentId
                ? { ...result, status: "cleanup_pending", documentId, message: "Το παραστατικό δημιουργήθηκε. Εκκρεμεί η σύνδεση ή εκκαθάριση των αιτημάτων." }
                : attempted && !(error instanceof SetDataRejectedError)
                    ? { ...result, status: "unconfirmed", message: "Δεν επιβεβαιώθηκε η καταχώριση. Ελέγξτε το S1 πριν από νέα αποστολή." }
                    : { ...result, status: "rejected", message: error instanceof Error ? error.message : "Αποτυχία αποστολής." };
            if (failed.status !== "rejected") {
                basketIds.forEach((id) => unresolvedBasketIds.set(id, failed));
            }
            groups.push(failed);
        } finally {
            basketIds.forEach((id) => reservedBasketIds.delete(id));
        }
    }

    const orderIds = groups.flatMap(({ documentId }) => documentId ? [documentId] : []);
    return {
        success: groups.every(({ status }) => status === "completed"),
        id: orderIds[0],
        orderIds,
        basketIds: groups.filter(({ status }) => status === "completed").flatMap(({ basketIds }) => basketIds),
        groups,
    };
}
