import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/require-session";
import { normalizeCustomerRow } from "@/lib/customers/normalize-customer-row";
import type { ApiResponse, ICustomerInfo } from "@/lib/interface";
import {
    getSoftOneClientID,
    parseJsonWithEncodingFallback,
    postSoftOne,
} from "@/lib/softone";

export async function POST(req: NextRequest) {
    try {
        const session = await requireSession(req, { errorBody: { totalcount: 0, rows: [] } });
        if (session instanceof NextResponse) return session;

        const { search, mode = "general" } = await req.json();
        const normalizedSearch = typeof search === "string" ? search.trim() : "";
        const clientID = getSoftOneClientID();

        if (!normalizedSearch) {
            return NextResponse.json(
                { success: false, message: 'Απαιτείται όρος αναζήτησης.', totalcount: 0, rows: [] },
                { status: 400 }
            );
        }

        if (mode !== "general" && mode !== "code" && mode !== "afm") {
            return NextResponse.json(
                { success: false, message: "Μη έγκυρος τύπος αναζήτησης.", totalcount: 0, rows: [] },
                { status: 400 }
            );
        }

        if (!clientID) {
            console.error("[customers/search] Missing S1_CLIENT_ID");

            return NextResponse.json(
                { success: false, message: 'Δεν έχει ρυθμιστεί ο πελάτης SoftOne.', totalcount: 0, rows: [] },
                { status: 500 }
            );
        }

        const response = await postSoftOne({
            service: "SqlData",
            clientID,
            appId: "1305",
            SqlName: "BCUSTOMERS",
            SEA: normalizedSearch,
        });

        if (!response.ok) {
            return NextResponse.json(
                { success: false, message: 'Αποτυχία επικοινωνίας με το ERP.' },
                { status: response.status }
            );
        }

        const data = await parseJsonWithEncodingFallback(response);

        if (
            typeof data === "object" &&
            data !== null &&
            "success" in data &&
            data.success === false
        ) {
            console.error("[customers/search] Upstream returned an application error", {
                message: "message" in data ? data.message : undefined,
            });

            return NextResponse.json(data, { status: 502 });
        }

        if (mode === "general") {
            return NextResponse.json(data);
        }

        // BCUSTOMERS provides candidates through SEA. The selected field alone
        // decides which rows qualify for an exact search.
        const result = data as ApiResponse<ICustomerInfo>;
        const field = mode === "code" ? "CODE" : "AFM";
        const term = normalizedSearch.toUpperCase();
        const rows = (Array.isArray(result?.rows) ? result.rows : [])
            .map(normalizeCustomerRow)
            .filter((row) => row[field].toUpperCase() === term);

        return NextResponse.json({ ...result, rows, totalcount: rows.length });
    } catch (error) {
        console.error("[customers/search] Server error", error);

        return NextResponse.json(
            { success: false, message: 'Σφάλμα διακομιστή.' },
            { status: 500 }
        );
    }
}
