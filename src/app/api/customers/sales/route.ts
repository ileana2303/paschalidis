import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/require-session";
import type { CustomerSalesResponse } from "@/lib/interface";
import {
    getSoftOneClientID,
    parseJsonWithEncodingFallback,
    postSoftOne,
} from "@/lib/softone";

const emptyResult = { totalcount: 0, rows: [] } as const;
const MIN_DAYS = 1;
const MAX_DAYS = 720;

function getUpstreamError(data: unknown) {
    if (typeof data !== "object" || data === null) return "";

    const result = data as { error?: unknown; message?: unknown };
    const value = result.error ?? result.message;
    return typeof value === "string" ? value.trim() : "";
}

export async function POST(req: NextRequest) {
    try {
        const session = await requireSession(req, { errorBody: emptyResult });
        if (session instanceof NextResponse) return session;

        const body = (await req.json()) as { trdr?: unknown; days?: unknown };
        const trdr = typeof body.trdr === "string" ? body.trdr.trim() : "";
        const days = Number(body.days);

        if (!/^\d+$/.test(trdr)) {
            return NextResponse.json(
                { success: false, error: "Απαιτείται έγκυρο TRDR πελάτη.", ...emptyResult },
                { status: 400 }
            );
        }

        if (!Number.isInteger(days) || days < MIN_DAYS || days > MAX_DAYS) {
            return NextResponse.json(
                { success: false, error: `Οι ημέρες πρέπει να είναι από ${MIN_DAYS} έως ${MAX_DAYS}.`, ...emptyResult },
                { status: 400 }
            );
        }

        const clientID = getSoftOneClientID();
        if (!clientID) {
            console.error("[customers/sales] Missing S1_CLIENT_ID");
            return NextResponse.json(
                { success: false, error: "Δεν έχει ρυθμιστεί ο πελάτης SoftOne.", ...emptyResult },
                { status: 500 }
            );
        }

        const response = await postSoftOne({
            service: "SqlData",
            clientID,
            appId: "1305",
            SqlName: "SALES_PER_TRDR",
            TRDR: trdr,
            DAYS: String(days),
        });

        if (!response.ok) {
            return NextResponse.json(
                { success: false, error: "Αποτυχία επικοινωνίας με το ERP.", ...emptyResult },
                { status: response.status }
            );
        }

        const data = await parseJsonWithEncodingFallback<CustomerSalesResponse>(response);

        if (data?.success === false) {
            const error = getUpstreamError(data) || "Αποτυχία ανάκτησης πωλήσεων πελάτη.";
            console.error("[customers/sales] Upstream application error", { error });
            return NextResponse.json(
                { ...data, success: false, error, ...emptyResult },
                { status: 502 }
            );
        }

        const rows = Array.isArray(data?.rows) ? data.rows : [];
        return NextResponse.json({
            ...data,
            success: true,
            totalcount: rows.length,
            rows,
        });
    } catch (error) {
        console.error("[customers/sales] Server error", error);
        return NextResponse.json(
            { success: false, error: "Σφάλμα διακομιστή.", ...emptyResult },
            { status: 500 }
        );
    }
}
