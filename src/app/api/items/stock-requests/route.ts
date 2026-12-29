import { NextRequest, NextResponse } from "next/server";
import { branchForbiddenResponse, canUseBranch, requireSession } from "@/lib/auth/require-session";
import { ANATROF_SUPPLYING_BRANCH } from "@/lib/orders/anatrof/anatrof-constants";
import {
    getSoftOneClientID,
    parseJsonWithEncodingFallback,
    postSoftOne,
} from "@/lib/softone";
import type {
    StockRequestListPayload,
    StockRequestListOrigin,
    StockRequestListRoutePayload,
    StockRequestListResponse,
    StockRequestUpdateAction,
    StockRequestUpdatePayload,
    StockRequestUpdateResponse,
    StockRequestUpdateRoutePayload,
} from "@/lib/interface";

const S1_APP_ID = "1305";
const APPROVAL_APPUSER_ID = "00000001-0001-0001-0001-000000000001";

async function callSoftOne(payload: unknown, logLabel: string) {
    const response = await postSoftOne(payload);

    if (!response.ok) {
        const errorText = await response.text();

        console.error(`${logLabel} Upstream error body:`, errorText);

        throw new Error(`Αποτυχία επικοινωνίας με το ERP (HTTP ${response.status}).`);
    }

    return response;
}

function isValidUpdateAction(value: string): value is StockRequestUpdateAction {
    return value === "APPROVE" || value === "DELETE" || value === "UPDATE";
}

function normalizePositiveInteger(value: unknown) {
    const parsed = Number(value);

    if (!Number.isInteger(parsed) || parsed <= 0) {
        return null;
    }

    return parsed;
}

function normalizePositiveIntegerString(value: unknown) {
    const parsed = normalizePositiveInteger(value);

    return parsed == null ? null : String(parsed);
}

function normalizeListOrigin(value: unknown): StockRequestListOrigin | null {
    return value === "STORE" || value === "PASCHALIDIS" ? value : null;
}

function missingClientResponse() {
    return NextResponse.json(
        {
            success: false,
            message: 'Δεν έχει ρυθμιστεί ο πελάτης SoftOne.',
        },
        { status: 500 }
    );
}

export async function POST(req: NextRequest) {
    try {
        const session = await requireSession(req);
        if (session instanceof NextResponse) return session;

        const body = (await req.json().catch(() => ({}))) as StockRequestListRoutePayload;
        const branch = typeof body.branch === "string" ? body.branch.trim() : "";
        const origin = normalizeListOrigin(body.origin);
        const clientID = getSoftOneClientID();

        if (!branch) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'Απαιτείται υποκατάστημα.',
                },
                { status: 400 }
            );
        }

        if (!origin) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'Η προέλευση λίστας πρέπει να είναι STORE ή PASCHALIDIS.',
                },
                { status: 400 }
            );
        }

        if (!clientID) {
            return missingClientResponse();
        }

        const payload: StockRequestListPayload = {
            service: "SqlData",
            clientID,
            appId: S1_APP_ID,
            SqlName: "ANTROF_LIST",
            BRANCH: branch,
            APPORIGIN: origin,
        };

        const response = await callSoftOne(payload, "[items/stock-requests:list]");
        const data = (await parseJsonWithEncodingFallback(
            response
        )) as StockRequestListResponse;

        return NextResponse.json(data);
    } catch (error) {
        console.error("[items/stock-requests:list] Server error", error);

        return NextResponse.json(
            {
                success: false,
                message: error instanceof Error ? error.message : 'Σφάλμα διακομιστή.',
            },
            { status: 500 }
        );
    }
}

export async function PATCH(req: NextRequest) {
    try {
        const session = await requireSession(req);
        if (session instanceof NextResponse) return session;

        // Requests are approved or rejected by the supplying branch (stock-requests page).
        if (!canUseBranch(session, ANATROF_SUPPLYING_BRANCH)) {
            return branchForbiddenResponse(ANATROF_SUPPLYING_BRANCH);
        }

        const body = (await req.json().catch(() => ({}))) as StockRequestUpdateRoutePayload;

        const action =
            typeof body.action === "string" ? body.action.toUpperCase() : "";

        const basketId = normalizePositiveInteger(body.basketId);
        const qty =
            action === "DELETE"
                ? String(body.qty || "1")
                : normalizePositiveIntegerString(body.qty);

        const clientID = getSoftOneClientID();

        if (!clientID) {
            return missingClientResponse();
        }

        if (!isValidUpdateAction(action) || basketId == null) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'Μη έγκυρα δεδομένα ενημέρωσης.',
                },
                { status: 400 }
            );
        }

        if ((action === "UPDATE" || action === "APPROVE") && !qty) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'Μη έγκυρη ποσότητα.',
                },
                { status: 400 }
            );
        }

        const trdr = typeof body.trdr === "string" ? body.trdr.trim() : "";
        if (body.trdr !== undefined && (action !== "UPDATE" || !/^[1-9]\d*$/.test(trdr))) {
            return NextResponse.json(
                { success: false, message: "Μη έγκυρος προμηθευτής (TRDR)." },
                { status: 400 }
            );
        }

        const payload: StockRequestUpdatePayload = {
            service: "SqlData",
            clientID,
            appId: S1_APP_ID,
            SqlName: "ANATROF_UPDATE",
            ACTION: action,
            BASKETID: action === "UPDATE" ? String(basketId) : basketId,
            QTY: String(qty),
            ...(trdr ? { TRDR: trdr } : {}),
            APPUSER_ID: action === "UPDATE" ? session.username : APPROVAL_APPUSER_ID,
        };

        const response = await callSoftOne(payload, "[items/stock-requests:update]");
        const data = (await parseJsonWithEncodingFallback(
            response
        )) as StockRequestUpdateResponse;

        return NextResponse.json(data);
    } catch (error) {
        console.error("[items/stock-requests:update] Server error", error);

        return NextResponse.json(
            {
                success: false,
                message: error instanceof Error ? error.message : 'Σφάλμα διακομιστή.',
            },
            { status: 500 }
        );
    }
}
