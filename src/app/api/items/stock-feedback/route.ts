import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/require-session";
import {
    getSoftOneClientID,
    parseJsonWithEncodingFallback,
    postSoftOne,
} from "@/lib/softone";
import type {
    StockFeedbackPayload,
    StockFeedbackResponse,
    StockFeedbackRoutePayload,
} from "@/lib/interface";

function normalizeDays(value: unknown) {
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 31) {
        return null;
    }

    return parsed;
}

export async function POST(req: NextRequest) {
    try {
        const session = await requireSession(req, { errorBody: { totalcount: 0, rows: [] } });
        if (session instanceof NextResponse) return session;

        const body = (await req.json().catch(() => ({}))) as StockFeedbackRoutePayload;
        const branch = typeof body.branch === "string" ? body.branch.trim() : "";
        const days = normalizeDays(body.days);

        if (!branch) {
            return NextResponse.json(
                { success: false, message: 'Απαιτείται υποκατάστημα.', totalcount: 0, rows: [] },
                { status: 400 }
            );
        }

        if (days == null) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'Οι ημέρες πρέπει να είναι ακέραιος από 1 έως 31.',
                    totalcount: 0,
                    rows: [],
                },
                { status: 400 }
            );
        }

        const clientID = getSoftOneClientID(branch);

        if (!clientID) {
            return NextResponse.json(
                { success: false, message: 'Δεν έχει ρυθμιστεί ο πελάτης SoftOne.', totalcount: 0, rows: [] },
                { status: 500 }
            );
        }

        const payload: StockFeedbackPayload = {
            service: "SqlData",
            clientID,
            appId: "1305",
            SqlName: "SALES_PASCHA",
            BRANCH: branch,
            DAYS: String(days),
        };

        const response = await postSoftOne(payload);

        if (!response.ok) {
            const errorText = await response.text();
            console.error("[items/stock-feedback] Upstream error body:", errorText);

            return NextResponse.json(
                {
                    success: false,
                    message: `Αποτυχία επικοινωνίας με το ERP (HTTP ${response.status}).`,
                    totalcount: 0,
                    rows: [],
                },
                { status: response.status }
            );
        }

        const data = (await parseJsonWithEncodingFallback(
            response
        )) as StockFeedbackResponse;

        if (!data?.success) {
            // SoftOne reports failures in `error` / `errorcode`, not `message`.
            const erp = data as StockFeedbackResponse & { error?: unknown; errorcode?: unknown };
            const erpMessage = [erp?.message, erp?.error, erp?.errorcode]
                .map((value) => (value == null ? "" : String(value).trim()))
                .find(Boolean);

            console.error("[items/stock-feedback] ERP returned success=false", {
                branch,
                days,
                error: erp?.error,
                errorcode: erp?.errorcode,
                message: erp?.message,
            });

            return NextResponse.json(
                {
                    success: false,
                    message: erpMessage || 'Σφάλμα εφαρμογής από το ERP.',
                    totalcount: data?.totalcount ?? 0,
                    rows: data?.rows ?? [],
                },
                { status: 502 }
            );
        }

        return NextResponse.json(data);
    } catch (error) {
        console.error("[items/stock-feedback] Server error", error);

        return NextResponse.json(
            { success: false, message: 'Σφάλμα διακομιστή.', totalcount: 0, rows: [] },
            { status: 500 }
        );
    }
}
