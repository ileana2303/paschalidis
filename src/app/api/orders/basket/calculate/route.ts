import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { verifySessionToken } from "@/lib/auth/session-token";
import { BASKET_LOG_LABEL } from "@/lib/orders/customer-basket/basket-constants";
import {
    calculateBasketInvoiceTotal,
    type BasketOrderRequestBody,
} from "@/lib/orders/customer-basket/calculate-basket-invoice-total";

export async function POST(req: NextRequest) {
    try {
        const sessionCookie = req.cookies.get(SESSION_COOKIE_NAME)?.value;

        if (!sessionCookie?.trim()) {
            return NextResponse.json(
                { success: false, message: "Απαιτείται σύνδεση." },
                { status: 401 }
            );
        }

        const body = (await req.json()) as BasketOrderRequestBody;
        const session = await verifySessionToken(sessionCookie);

        const result = await calculateBasketInvoiceTotal({
            ...body,
            username: session?.username ?? body.username,
        });

        return NextResponse.json(result);
    } catch (error) {
        console.error(`${BASKET_LOG_LABEL} calculate server error`, error);

        const message =
            error instanceof Error
                ? error.message
                : "Σφάλμα διακομιστή κατά τον υπολογισμό συνόλου με ΦΠΑ.";

        return NextResponse.json({ success: false, message }, { status: 500 });
    }
}