import { NextRequest, NextResponse } from "next/server";
import { branchForbiddenResponse, canUseBranch, requireSession } from "@/lib/auth/require-session";
import { getRequiredBranchSoftOneClientID } from "@/lib/softone";
import { insertEndoBasketRow } from "@/lib/orders/endo/insert-endo-basket-row";
import type {
    EndoBasketActionResponse,
    EndoBasketAddRoutePayload,
} from "@/lib/interface";

export async function POST(req: NextRequest) {
    try {
        const session = await requireSession(req);
        if (session instanceof NextResponse) return session;

        const body = await req.json() as EndoBasketAddRoutePayload;
        const normalizedMtrl = Number(body.MTRL);
        const normalizedQty = Number(body.QTY);
        const normalizedBranch = Number(body.BRANCH);
        const normalizedToBranch = Number(body.TO_BRANCH);
        const normalizedAppUserId = String(body.APPUSER_ID ?? "").trim();
        let clientID: string;

        try {
            clientID = getRequiredBranchSoftOneClientID(normalizedBranch);
        } catch (error) {
            return NextResponse.json(
                {
                    success: false,
                    message:
                        error instanceof Error
                            ? error.message
                            : "Δεν έχει ρυθμιστεί ο πελάτης SoftOne για το υποκατάστημα προέλευσης.",
                },
                { status: 500 }
            );
        }

        if (!Number.isFinite(normalizedMtrl) || normalizedMtrl <= 0) {
            return NextResponse.json(
                { success: false, message: 'Απαιτείται κωδικός προϊόντος (MTRL).' },
                { status: 400 }
            );
        }

        if (!Number.isFinite(normalizedQty) || normalizedQty <= 0) {
            return NextResponse.json(
                { success: false, message: 'Η ποσότητα πρέπει να είναι θετικός αριθμός.' },
                { status: 400 }
            );
        }

        if (!Number.isFinite(normalizedBranch) || normalizedBranch <= 0) {
            return NextResponse.json(
                { success: false, message: 'Απαιτείται υποκατάστημα προέλευσης.' },
                { status: 400 }
            );
        }

        if (!Number.isFinite(normalizedToBranch) || normalizedToBranch <= 0) {
            return NextResponse.json(
                { success: false, message: 'Απαιτείται υποκατάστημα προορισμού.' },
                { status: 400 }
            );
        }

        if (normalizedBranch === normalizedToBranch) {
            return NextResponse.json(
                { success: false, message: 'Το υποκατάστημα προέλευσης και προορισμού πρέπει να διαφέρουν.' },
                { status: 400 }
            );
        }

        // TO_BRANCH is the requesting branch: the user's own.
        if (!canUseBranch(session, normalizedToBranch)) {
            return branchForbiddenResponse(normalizedToBranch);
        }

        const inserted = await insertEndoBasketRow({
            clientID,
            mtrl: normalizedMtrl,
            qty: normalizedQty,
            supplyingBranch: normalizedBranch,
            requestingBranch: normalizedToBranch,
            appUserId: normalizedAppUserId,
            logLabel: "[endo/basket/add-item]",
        });

        if (!inserted.ok) {
            return NextResponse.json(
                { success: false, message: inserted.message },
                { status: inserted.status }
            );
        }

        const data: EndoBasketActionResponse = {
            success: true,
            message: inserted.message,
            basketId: inserted.basketId || undefined,
        };

        return NextResponse.json(data);
    } catch (error) {
        console.error("[endo/basket/add-item] Server error", error);

        return NextResponse.json(
            { success: false, message: 'Σφάλμα διακομιστή.' },
            { status: 500 }
        );
    }
}
