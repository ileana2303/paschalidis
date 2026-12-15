import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { canAccessPath } from "@/lib/auth/permissions";
import { verifySessionToken } from "@/lib/auth/session-token";
import { BranchAccessError, assertBranchAccess } from "@/lib/auth/require-session";
import { ENDO_LOG_LABEL } from "@/lib/orders/endo/endo-constants";
import {
    submitEndoOrder,
    type EndoOrderRequestBody,
} from "@/lib/orders/endo/submit-endo-order";

export async function POST(req: NextRequest) {
    const session = await verifySessionToken(req.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!session) {
        return NextResponse.json({ success: false, message: "Απαιτείται σύνδεση." }, { status: 401 });
    }
    if (!canAccessPath(session, "/endo/endo-lists-received")) {
        return NextResponse.json({ success: false, message: "Δεν έχετε πρόσβαση στα εισερχόμενα αιτήματα." }, { status: 403 });
    }
    try {
        const body = await req.json() as EndoOrderRequestBody;
        // Received requests are fulfilled by the supplying branch (the user's).
        const items = Array.isArray(body.items) ? body.items : [];
        assertBranchAccess(session, ...items.map((item) => item?.supplyingBranch));

        const result = await submitEndoOrder({ ...body, appUserId: session.username });
        return NextResponse.json(result);
    } catch (error) {
        if (error instanceof BranchAccessError) {
            return NextResponse.json({ success: false, message: error.message }, { status: error.status });
        }
        console.error(ENDO_LOG_LABEL, error);
        return NextResponse.json({
            success: false,
            message: error instanceof Error ? error.message : "Αποτυχία υποβολής ενδοδιακίνησης.",
        }, { status: 500 });
    }
}
