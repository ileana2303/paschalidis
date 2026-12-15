import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/require-session";
import { BASKET_LOG_LABEL } from "@/lib/orders/customer-basket/basket-constants";
import {
    calculateBasketInvoiceTotal,
    type BasketOrderRequestBody,
} from "@/lib/orders/customer-basket/calculate-basket-invoice-total";

export async function POST(req: NextRequest) {
    try {
        const session = await requireSession(req);
        if (session instanceof NextResponse) return session;

        const body = (await req.json()) as BasketOrderRequestBody;
        const result = await calculateBasketInvoiceTotal({
            ...body,
            username: session.username,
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