import { NextRequest } from "next/server";
import { assertBranchAccess } from "@/lib/auth/require-session";
import { handleOrderSubmit } from "../order-route";
import {
    ANATROF_LOG_LABEL,
    ANATROF_SUPPLYING_BRANCH,
} from "@/lib/orders/anatrof/anatrof-constants";
import {
    submitAnatrofOrder,
    type AnatrofOrderRequestBody,
} from "@/lib/orders/anatrof/submit-anatrof-order";

export async function POST(req: NextRequest) {
    return handleOrderSubmit<AnatrofOrderRequestBody>({
        req,
        logLabel: ANATROF_LOG_LABEL,
        successMessage: 'Η ανατροφοδοσία υποβλήθηκε επιτυχώς.',
        // Replenishment is always sent by the supplying branch (stock-requests page).
        submit: (body, session) => {
            assertBranchAccess(session, ANATROF_SUPPLYING_BRANCH);

            return submitAnatrofOrder({ ...body, appUserId: session.username });
        },
    });
}
