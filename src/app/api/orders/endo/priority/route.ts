import { NextRequest } from "next/server";
import { assertBranchAccess } from "@/lib/auth/require-session";
import { handleOrderSubmit } from "../../order-route";
import { ENDO_PRIORITY_LOG_LABEL } from "@/lib/orders/endo/endo-constants";
import {
    submitEndoPriorityOrder,
    type EndoPriorityOrderRequestBody,
} from "@/lib/orders/endo/submit-endo-priority-order";

export async function POST(req: NextRequest) {
    return handleOrderSubmit<EndoPriorityOrderRequestBody>({
        req,
        logLabel: ENDO_PRIORITY_LOG_LABEL,
        successMessage: "Η Priority ενδοδιακίνηση δημιουργήθηκε επιτυχώς.",
        // The requesting branch (the user's) asks another branch for priority stock.
        submit: (body, session) => {
            const items = Array.isArray(body.items) ? body.items : [];
            assertBranchAccess(session, ...items.map((item) => item?.requestingBranch));

            return submitEndoPriorityOrder({ ...body, appUserId: session.username });
        },
    });
}
