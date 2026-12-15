import { NextRequest, NextResponse } from "next/server";
import { canAccessAnyPath, requireSession } from "@/lib/auth/require-session";
import { getSoftOneClientID } from "@/lib/softone";
import type { BasketActionResponse, BasketMassDeleteRoutePayload } from "@/lib/interface";
import { callMassDelete, MassDeleteError } from "@/app/api/mass-delete/mass-delete";

// Fixed on the server: the client only chooses which kind of basket line it removes.
const DELETE_METHOD = "DELETE";
const DELETE_S1_KEY = "1305";
const DELETE_APPUSER_ID = "00000001-0001-0001-0001-000000000001";

/** Basket line kinds this route may remove, and the pages that remove them. */
const DELETE_PATHS_BY_TABLE_ACTION: Record<string, readonly string[]> = {
    USRCUST: ["/basket", "/all-baskets", "/search-parts"],
    ENDO: ["/endo/endo-parts", "/endo/endo-lists"],
};

export async function DELETE(req: NextRequest) {
    try {
        const session = await requireSession(req);
        if (session instanceof NextResponse) return session;

        const body = await req.json() as BasketMassDeleteRoutePayload;
        const clientID = getSoftOneClientID();

        if (!clientID) {
            return NextResponse.json(
                { success: false, message: 'Δεν έχει ρυθμιστεί ο πελάτης SoftOne.' },
                { status: 500 }
            );
        }

        const basketIds = Array.isArray(body.basketIds)
            ? body.basketIds
                .map((id) => String(id).trim())
                .filter(Boolean)
            : [];

        if (basketIds.length === 0) {
            return NextResponse.json(
                { success: false, message: 'Δεν δόθηκαν αναγνωριστικά γραμμών καλαθιού.' },
                { status: 400 }
            );
        }

        const tableAction =
            typeof body.tableAction === "string" && body.tableAction.trim()
                ? body.tableAction.trim()
                : "USRCUST";
        const allowedPaths = Object.hasOwn(DELETE_PATHS_BY_TABLE_ACTION, tableAction)
            ? DELETE_PATHS_BY_TABLE_ACTION[tableAction]
            : null;

        if (!allowedPaths) {
            return NextResponse.json(
                { success: false, message: 'Μη έγκυρη ενέργεια πίνακα για διαγραφή.' },
                { status: 400 }
            );
        }

        if (!canAccessAnyPath(session, allowedPaths)) {
            return NextResponse.json(
                { success: false, message: 'Δεν έχετε δικαίωμα πρόσβασης.' },
                { status: 403 }
            );
        }

        const result = await callMassDelete({
            clientID,
            basketIds,
            tableAction,
            method: DELETE_METHOD,
            s1Key: DELETE_S1_KEY,
            appUserId: DELETE_APPUSER_ID,
            logLabel: "[basket/delete-items]",
        });

        const responseData: BasketActionResponse = {
            success: true,
            message: result.message ?? 'Οι επιλεγμένες γραμμές αφαιρέθηκαν.',
        };

        return NextResponse.json(responseData);
    } catch (error) {
        if (error instanceof MassDeleteError) {
            return NextResponse.json(
                { success: false, message: error.message },
                { status: error.status }
            );
        }

        console.error("[basket/delete-items] Server error", error);

        return NextResponse.json(
            { success: false, message: 'Σφάλμα διακομιστή.' },
            { status: 500 }
        );
    }
}
