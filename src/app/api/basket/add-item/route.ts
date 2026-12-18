import { NextRequest, NextResponse } from "next/server";
import { branchForbiddenResponse, canUseBranch, requireSession } from "@/lib/auth/require-session";
import {
    getSoftOneClientID,
    parseJsonWithEncodingFallback,
    postSoftOne,
} from "@/lib/softone";
import type {
    BasketActionResponse,
    BasketInPayload,
    BasketInRoutePayload,
} from "@/lib/interface";

const DEFAULT_COMPANY = 1001;
const ZERO_GUID = "00000000-0000-0000-0000-000000000000";

export async function POST(req: NextRequest) {
    try {
        const session = await requireSession(req);
        if (session instanceof NextResponse) return session;

        const body = await req.json() as BasketInRoutePayload;
        const normalizedTrdr = Number(body.TRDR);
        const normalizedMtrl = Number(body.MTRL);
        const normalizedQty = Number(body.QTY);
        const normalizedPriceErp = Number(body.PRICE_ERP);
        const normalizedPriceReq =
            body.PRICE_REQ != null ? Number(body.PRICE_REQ) : 0;
        const normalizedBranch = Number(body.BRANCH);
        const parsedTrdBranch = Number(body.TRD_BRANCH);
        const normalizedTrdBranch =
            Number.isFinite(parsedTrdBranch) && parsedTrdBranch > 0
                ? parsedTrdBranch
                : 0;
        const normalizedCompany =
            body.COMPANY != null ? Number(body.COMPANY) : DEFAULT_COMPANY;
        const normalizedAppUserId = String(body.APPUSER_ID ?? "").trim() || ZERO_GUID;
        const clientID = getSoftOneClientID();

        if (!clientID) {
            return NextResponse.json(
                { success: false, message: 'Δεν έχει ρυθμιστεί ο πελάτης SoftOne.' },
                { status: 500 }
            );
        }

        if (!Number.isFinite(normalizedTrdr) || normalizedTrdr <= 0) {
            return NextResponse.json(
                { success: false, message: 'Απαιτείται κωδικός πελάτη (TRDR).' },
                { status: 400 }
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

        if (!Number.isFinite(normalizedPriceErp) || normalizedPriceErp <= 0) {
            return NextResponse.json(
                { success: false, message: 'Απαιτείται έγκυρη τιμή πώλησης (PRICE_ERP > 0).' },
                { status: 400 }
            );
        }

        if (!Number.isFinite(normalizedPriceReq) || normalizedPriceReq < 0) {
            return NextResponse.json(
                { success: false, message: 'Μη έγκυρη τιμή αίτησης (PRICE_REQ).' },
                { status: 400 }
            );
        }

        if (!Number.isFinite(normalizedBranch) || normalizedBranch <= 0) {
            return NextResponse.json(
                { success: false, message: 'Απαιτείται υποκατάστημα.' },
                { status: 400 }
            );
        }

        if (!canUseBranch(session, normalizedBranch)) {
            return branchForbiddenResponse(normalizedBranch);
        }

        const payload: BasketInPayload = {
            service: "SqlData",
            clientID,
            appId: "1305",
            SqlName: "BASKET_IN",
            TRDR: normalizedTrdr,
            MTRL: normalizedMtrl,
            QTY: normalizedQty,
            PRICE_ERP: normalizedPriceErp,
            PRICE_REQ: normalizedPriceReq,
            BRANCH: normalizedBranch,
            TRD_BRANCH: normalizedTrdBranch,
            APPUSER_ID: normalizedAppUserId,
            COMPANY: normalizedCompany,
        };

        const response = await postSoftOne(payload);

        if (!response.ok) {
            const errorText = await response.text();
            console.error("[basket/add-item] Upstream error body:", errorText);

            return NextResponse.json(
                { success: false, message: 'Αποτυχία επικοινωνίας με το ERP.' },
                { status: response.status }
            );
        }

        const upstreamData = await parseJsonWithEncodingFallback(response) as {
            success?: boolean;
            message?: string;
            totalcount?: number;
            rows?: Array<{ MESSAGE_TO_CALLER?: string }>;
        };

        if (upstreamData?.success === false) {
            return NextResponse.json(
                {
                    success: false,
                    message: upstreamData.message ?? 'Αποτυχία προσθήκης στο καλάθι.',
                },
                { status: 502 }
            );
        }

        const data: BasketActionResponse = {
            success: true,
            message:
                upstreamData?.message ??
                upstreamData?.rows?.[0]?.MESSAGE_TO_CALLER ??
                'Το είδος προστέθηκε στο καλάθι.',
        };

        return NextResponse.json(data);
    } catch (error) {
        console.error("[basket/add-item] Server error", error);

        return NextResponse.json(
            { success: false, message: 'Σφάλμα διακομιστή.' },
            { status: 500 }
        );
    }
}
