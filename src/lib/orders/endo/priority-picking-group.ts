import {
    buildPriorityGroupingKey,
    getPickingOrderTimestamp,
    getPickingOrderType,
    groupPickingListRows,
    isOpenPickingStatus,
    parsePickingEndoRouteFromComments,
    type PickingListLine,
} from "@/lib/picking-list";
import {
    getSoftOneData,
    getRequiredBranchSoftOneClientID,
    parseJsonWithEncodingFallback,
    postSoftOne,
    SoftOneServiceError,
} from "@/lib/softone";
import { S1_APP_ID, type SetDataIteLine } from "../shared/setdata-envelope";
import { ENDO_PRIORITY_LOG_LABEL } from "./endo-constants";

const PICKING_LIST_SQL = "PICKING_LIST_TO_DO";
const PICKING_DOCUMENT_LOCATE_INFO =
    "SALDOC:TRDR,SERIES,PAYMENT,SUMAMNT;ITELINES:LINENUM,MTRL,MTRL_ITEM_CODE,MTRL_ITEM_NAME,QTY1,PRICE,LINEVAL,COMMENTS1";

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toPickingListLines(rows: unknown[]): PickingListLine[] {
    return rows.filter(isRecord).map((row) =>
        Object.fromEntries(
            Object.entries(row).map(([key, value]) => [
                key,
                value == null ? "" : String(value),
            ])
        ) as PickingListLine
    );
}

async function fetchActivePickingRows(clientID: string): Promise<PickingListLine[]> {
    const upstreamResponse = await postSoftOne({
        service: "SqlData",
        clientID,
        appId: S1_APP_ID,
        SqlName: PICKING_LIST_SQL,
    });

    if (!upstreamResponse.ok) {
        const errorText = await upstreamResponse.text();
        console.error(
            `${ENDO_PRIORITY_LOG_LABEL} PICKING_LIST_TO_DO HTTP ${upstreamResponse.status}:`,
            errorText
        );
        throw new SoftOneServiceError(
            "Αποτυχία φόρτωσης ενεργού Picking List για ομαδοποίηση Priority.",
            upstreamResponse.status
        );
    }

    const upstreamData = await parseJsonWithEncodingFallback<{
        success?: boolean;
        rows?: unknown[];
        message?: string;
    }>(upstreamResponse);

    if (upstreamData?.success === false) {
        throw new SoftOneServiceError(
            String(upstreamData.message ?? "Αποτυχία φόρτωσης Picking List."),
            502
        );
    }

    return toPickingListLines(Array.isArray(upstreamData?.rows) ? upstreamData.rows : []);
}

/**
 * Finds an open (not PICKED_IT_UP) Priority picking document for the same
 * supplying/requesting branch pair.
 */
export async function findOpenPriorityFindoc(
    supplyingBranch: number,
    requestingBranch: number
): Promise<string | null> {
    const clientID = getRequiredBranchSoftOneClientID(supplyingBranch);
    const targetKey = buildPriorityGroupingKey(supplyingBranch, requestingBranch);
    const rows = await fetchActivePickingRows(clientID);
    const orders = groupPickingListRows(rows);

    const candidates = orders.filter((order) => {
        if (getPickingOrderType(order) !== "PRIORITY") {
            return false;
        }

        if (!isOpenPickingStatus(order.status)) {
            return false;
        }

        const route = parsePickingEndoRouteFromComments(order.comments);

        if (!route) {
            return false;
        }

        return (
            buildPriorityGroupingKey(
                Number(route.supplyingBranch),
                Number(route.requestingBranch)
            ) === targetKey
        );
    });

    candidates.sort(
        (left, right) =>
            (getPickingOrderTimestamp(right) ?? 0) -
            (getPickingOrderTimestamp(left) ?? 0)
    );

    return candidates[0]?.findoc ?? null;
}

async function readSaldocIteLineRows(clientID: string, findoc: string) {
    const document = await getSoftOneData<{ ITELINES?: unknown[] }>({
        clientID,
        appId: S1_APP_ID,
        object: "SALDOC",
        key: findoc,
        locateInfo: PICKING_DOCUMENT_LOCATE_INFO,
    });

    const rows = document.data?.ITELINES;

    if (!Array.isArray(rows) || !rows.every(isRecord)) {
        throw new SoftOneServiceError(
            "Μη έγκυρες γραμμές παραγγελίας από το ERP.",
            502
        );
    }

    return { rows, readOnly: document.readOnly };
}

function mergeIteLines(
    existingRows: Record<string, unknown>[],
    additions: SetDataIteLine[]
) {
    const merged = existingRows.map((row) => ({ ...row }));

    for (const addition of additions) {
        const lineIndex = merged.findIndex(
            (row) => Number(String(row.MTRL ?? "").trim()) === addition.MTRL
        );

        if (lineIndex >= 0) {
            const currentQty = Number(String(merged[lineIndex].QTY1 ?? "").trim());
            const nextQty =
                (Number.isFinite(currentQty) ? currentQty : 0) + addition.QTY1;
            merged[lineIndex] = {
                ...merged[lineIndex],
                QTY1: String(nextQty),
            };
            continue;
        }

        merged.push({
            MTRL: String(addition.MTRL),
            QTY1: String(addition.QTY1),
        });
    }

    return merged.map(({ LINEVAL: _lineValue, ...line }) => line);
}

export async function appendSaldocIteLines({
    clientID,
    findoc,
    lines,
}: {
    clientID: string;
    findoc: string;
    lines: SetDataIteLine[];
}) {
    if (lines.length === 0) {
        return;
    }

    const { rows, readOnly } = await readSaldocIteLineRows(clientID, findoc);

    if (readOnly) {
        throw new SoftOneServiceError(
            "Η υπάρχουσα παραγγελία Priority είναι μόνο για ανάγνωση στο SoftOne.",
            409
        );
    }

    const nextLines = mergeIteLines(rows, lines);

    const upstreamResponse = await postSoftOne({
        service: "setData",
        clientID,
        appId: S1_APP_ID,
        OBJECT: "SALDOC",
        FORM: "",
        KEY: findoc,
        data: { ITELINES: nextLines },
    });

    if (!upstreamResponse.ok) {
        const errorText = await upstreamResponse.text();
        console.error(
            `${ENDO_PRIORITY_LOG_LABEL} append ITELINES HTTP ${upstreamResponse.status}:`,
            errorText
        );
        throw new SoftOneServiceError(
            "Αποτυχία προσθήκης γραμμών στην υπάρχουσα Priority παραγγελία.",
            upstreamResponse.status
        );
    }

    const upstreamData = await parseJsonWithEncodingFallback<{
        success?: boolean;
        message?: string;
    }>(upstreamResponse);

    if (upstreamData?.success !== true) {
        throw new SoftOneServiceError(
            String(
                upstreamData?.message ??
                    "Αποτυχία προσθήκης γραμμών στην υπάρχουσα Priority παραγγελία."
            ),
            502
        );
    }
}