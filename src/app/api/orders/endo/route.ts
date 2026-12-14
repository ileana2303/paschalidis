import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { canAccessPath } from "@/lib/auth/permissions";
import { verifySessionToken } from "@/lib/auth/session-token";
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
        const result = await submitEndoOrder({ ...body, appUserId: session.username });
        return NextResponse.json(result);
    } catch (error) {
        console.error(ENDO_LOG_LABEL, error);
        return NextResponse.json({
            success: false,
            message: error instanceof Error ? error.message : "Αποτυχία υποβολής ενδοδιακίνησης.",
        }, { status: 500 });
    }
}
