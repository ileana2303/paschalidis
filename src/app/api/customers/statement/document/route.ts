import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/require-session";
import type {
    CustomerStatementDocumentHeader,
    CustomerStatementDocumentLine,
    CustomerStatementDocumentResponse,
} from "@/lib/interface";
import { getSoftOneClientID, getSoftOneData, SoftOneServiceError } from "@/lib/softone";

const S1_APP_ID = "1305";
const DOCUMENT_LOCATE_INFO = [
    "SALDOC:FINCODE,TRNDATE,SERIES,SERIES_SERIES_NAME,TRDR,PAYMENT,PAYMENT_PAYMENT_NAME,BRANCH,COMMENTS,NETAMNT,VATAMNT,SUMAMNT",
    "ITELINES:LINENUM,MTRL,MTRL_ITEM_CODE,MTRL_ITEM_NAME,QTY1,PRICE,DISC1PRC,LINEVAL,COMMENTS1",
].join(";");

type Row = Record<string, unknown>;

const isRow = (value: unknown): value is Row =>
    typeof value === "object" && value !== null && !Array.isArray(value);

const text = (value: unknown) => (value == null ? "" : String(value).trim());

/** S1 lookups come as "1005|Επί Πιστώσει": keep the readable part. */
const lookupName = (value: unknown) => {
    const raw = text(value);
    const separator = raw.indexOf("|");
    return separator >= 0 ? raw.slice(separator + 1).trim() : raw;
};

function errorResponse(message: string, status: number) {
    const body: CustomerStatementDocumentResponse = { success: false, message, lines: [] };
    return NextResponse.json(body, { status });
}

export async function GET(req: NextRequest) {
    try {
        const session = await requireSession(req, { errorBody: { lines: [] } });
        if (session instanceof NextResponse) return session;

        const findoc = req.nextUrl.searchParams.get("findoc")?.trim() ?? "";
        const trdr = req.nextUrl.searchParams.get("trdr")?.trim() ?? "";
        if (!/^\d+$/.test(findoc) || !/^\d+$/.test(trdr)) {
            return errorResponse("Μη έγκυρα στοιχεία παραστατικού.", 400);
        }

        const clientID = getSoftOneClientID();
        if (!clientID) {
            console.error("[customers/statement/document] Missing S1_CLIENT_ID");
            return errorResponse("Δεν έχει ρυθμιστεί ο πελάτης SoftOne.", 500);
        }

        const document = await getSoftOneData<{ SALDOC?: unknown[]; ITELINES?: unknown[] }>({
            clientID,
            appId: S1_APP_ID,
            object: "SALDOC",
            key: findoc,
            locateInfo: DOCUMENT_LOCATE_INFO,
        });

        const head = document.data?.SALDOC?.[0];
        if (!isRow(head)) {
            return errorResponse("Δεν βρέθηκε το παραστατικό.", 404);
        }

        // Only show the document if it belongs to the customer of the statement.
        if (text(head.TRDR) !== trdr) {
            return errorResponse("Το παραστατικό δεν ανήκει στον πελάτη.", 403);
        }

        const header: CustomerStatementDocumentHeader = {
            findoc,
            fincode: text(head.FINCODE),
            trnDate: text(head.TRNDATE),
            series: text(head.SERIES_SERIES_NAME) || lookupName(head.SERIES),
            payment: text(head.PAYMENT_PAYMENT_NAME) || lookupName(head.PAYMENT),
            branch: lookupName(head.BRANCH).replaceAll("\\", "/"),
            comments: text(head.COMMENTS),
            netAmount: text(head.NETAMNT),
            vatAmount: text(head.VATAMNT),
            totalAmount: text(head.SUMAMNT),
        };

        const rows = Array.isArray(document.data?.ITELINES) ? document.data.ITELINES.filter(isRow) : [];
        const lines: CustomerStatementDocumentLine[] = rows.map((row) => ({
            lineNumber: text(row.LINENUM),
            mtrl: text(row.MTRL),
            code: text(row.MTRL_ITEM_CODE),
            description: text(row.MTRL_ITEM_NAME),
            quantity: text(row.QTY1),
            price: text(row.PRICE),
            discountPercent: text(row.DISC1PRC),
            lineValue: text(row.LINEVAL),
            comment: text(row.COMMENTS1),
        }));

        const body: CustomerStatementDocumentResponse = { success: true, header, lines };
        return NextResponse.json(body);
    } catch (error) {
        console.error("[customers/statement/document] Server error", error);
        return errorResponse(
            error instanceof SoftOneServiceError ? error.message : "Σφάλμα διακομιστή.",
            error instanceof SoftOneServiceError ? error.status : 500
        );
    }
}
