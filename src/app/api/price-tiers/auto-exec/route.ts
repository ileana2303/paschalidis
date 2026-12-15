import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/require-session";
import {
    callTierSql,
    getFirstRowOutcome,
    jsonFailure,
} from "../_lib/shared";

/** Recalculates the automatic customer tiers without loading the management grid. */
export async function POST(req: NextRequest) {
    try {
        // The basket page refreshes the automatic tiers before an order.
        const session = await requireSession(req, { path: ["/price-tiers", "/basket"] });
        if (session instanceof NextResponse) return session;

        const prepared = await callTierSql(
            "TIER_AUTO_EXEC",
            {},
            "Αποτυχία ανανέωσης των αυτόματων βαθμίδων τιμών."
        );
        if (!prepared.ok) return jsonFailure(prepared.message, prepared.status);

        const outcome = getFirstRowOutcome(
            prepared.rows,
            "Αποτυχία ανανέωσης των αυτόματων βαθμίδων τιμών."
        );
        if (!outcome.ok) return jsonFailure(outcome.message, 502);

        return NextResponse.json({
            success: true,
            message: "Οι αυτόματες βαθμίδες τιμών ανανεώθηκαν.",
        });
    } catch (error) {
        console.error("[price-tiers:auto-exec] Server error", error);
        return jsonFailure(
            error instanceof Error ? error.message : "Σφάλμα διακομιστή.",
            500
        );
    }
}
