import { NextRequest, NextResponse } from "next/server";
import { BranchAccessError, requireSession } from "@/lib/auth/require-session";
import type { SessionUser } from "@/lib/auth/session-token";

type OrderSubmitResult = {
    id?: string;
    orderIds: string[];
    basketIds: string[];
};

type HandleOrderSubmitParams<TBody> = {
    req: NextRequest;
    logLabel: string;
    successMessage: string;
    /** Receives the verified session: take the user from it, never from the body. */
    submit: (body: TBody, session: SessionUser) => Promise<OrderSubmitResult>;
};

function jsonError(message: string, status: number) {
    return NextResponse.json({ success: false, message }, { status });
}

export async function handleOrderSubmit<TBody>({
    req,
    logLabel,
    successMessage,
    submit,
}: HandleOrderSubmitParams<TBody>) {
    try {
        const session = await requireSession(req);
        if (session instanceof NextResponse) return session;

        const body = (await req.json()) as TBody;
        const result = await submit(body, session);

        return NextResponse.json({
            success: true,
            id: result.id,
            orderIds: result.orderIds,
            basketIds: result.basketIds,
            message: successMessage,
        });
    } catch (error) {
        if (error instanceof BranchAccessError) {
            return jsonError(error.message, error.status);
        }

        console.error(`${logLabel} Server error`, error);

        const message =
            error instanceof Error
                ? error.message
                : 'Σφάλμα διακομιστή κατά την υποβολή.';

        return jsonError(message, 500);
    }
}
