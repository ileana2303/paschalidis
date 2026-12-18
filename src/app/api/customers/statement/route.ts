import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/require-session";
import type { CustomerStatementResponse } from "@/lib/interface";
import {
    getSoftOneClientID,
    parseJsonWithEncodingFallback,
    postSoftOne,
} from "@/lib/softone";

const emptyResult = { totalcount: 0, rows: [] } as const;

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

        const body = (await req.json()) as { trdr?: unknown; from?: unknown };
        const trdr = typeof body.trdr === "string" ? body.trdr.trim() : "";
        const from = typeof body.from === "string" ? body.from.trim() : "";

        if (!/^\d+$/.test(trdr)) {
            return NextResponse.json(
                { success: false, error: "Απαιτείται έγκυρο TRDR πελάτη.", ...emptyResult },
                { status: 400 }
            );
        }

        if (!/^\d{8}$/.test(from)) {
            return NextResponse.json(
                { success: false, error: "Η ημερομηνία από πρέπει να είναι σε μορφή YYYYMMDD.", ...emptyResult },
                { status: 400 }
            );
        }

        const clientID = getSoftOneClientID();
        if (!clientID) {
            console.error("[customers/statement] Missing S1_CLIENT_ID");
            return NextResponse.json(
                { success: false, error: "Δεν έχει ρυθμιστεί ο πελάτης SoftOne.", ...emptyResult },
                { status: 500 }
            );
        }

        const response = await postSoftOne({
            service: "SqlData",
            clientID,
            appId: "1305",
            SqlName: "CUSTOMER_STATEMENT",
            TRDR: trdr,
            FROM: from,
        });

        if (!response.ok) {
            return NextResponse.json(
                { success: false, error: "Αποτυχία επικοινωνίας με το ERP.", ...emptyResult },
                { status: response.status }
            );
        }

        const data = await parseJsonWithEncodingFallback<CustomerStatementResponse>(response);

        if (data?.success === false) {
            const error = getUpstreamError(data) || "Αποτυχία ανάκτησης καρτέλας πελάτη.";
            console.error("[customers/statement] Upstream application error", { error });
            return NextResponse.json(
                { ...data, success: false, error, ...emptyResult },
                { status: 502 }
            );
        }

        const rows = Array.isArray(data?.rows) ? data.rows : [];
        return NextResponse.json({
            ...data,
            success: true,
            totalcount: Number(data?.totalcount) || rows.length,
            rows,
        });
    } catch (error) {
        console.error("[customers/statement] Server error", error);
        return NextResponse.json(
            { success: false, error: "Σφάλμα διακομιστή.", ...emptyResult },
            { status: 500 }
        );
    }
}
