import { NextRequest, NextResponse } from "next/server";
import { callUserService, getSession } from "@/app/api/users/_lib/shared";
import { normalizeBranchCode } from "@/lib/auth/branches";
import { canAccessPath } from "@/lib/auth/permissions";
import {
    getSoftOneClientID,
    parseJsonWithEncodingFallback,
    postSoftOne,
} from "@/lib/softone";
import type { CreateRetailCustomerResponse } from "@/lib/interface";
import type { GetUserResponse } from "@/lib/users/types";

const MAX_FIELD_LENGTH = 100;

function normalizeField(value: unknown): string {
    return typeof value === "string"
        ? value.normalize("NFC").trim().slice(0, MAX_FIELD_LENGTH)
        : "";
}

export async function POST(req: NextRequest) {
    try {
        const session = await getSession(req);
        if (!session) {
            return NextResponse.json(
                { success: false, message: "Απαιτείται σύνδεση." },
                { status: 401 }
            );
        }

        if (!canAccessPath(session, "/search-customer")) {
            return NextResponse.json(
                { success: false, message: "Δεν έχετε πρόσβαση στην αναζήτηση πελατών." },
                { status: 403 }
            );
        }

        const body = await req.json();
        const branch = typeof body.branch === "string" ? normalizeBranchCode(body.branch) : "";
        const name = normalizeField(body.name);
        const phone = normalizeField(body.phone);
        const address = normalizeField(body.address) || ".";
        const zip = normalizeField(body.zip) || ".";
        const city = normalizeField(body.city) || ".";

        if (!/^\d+$/.test(branch)) {
            return NextResponse.json(
                { success: false, message: "Επιλέξτε έγκυρο ενεργό κατάστημα." },
                { status: 400 }
            );
        }

        if (!name || !phone) {
            return NextResponse.json<CreateRetailCustomerResponse>(
                {
                    success: false,
                    message: "Το όνομα και το τηλέφωνο είναι υποχρεωτικά.",
                },
                { status: 400 }
            );
        }

        const lookupClientID = getSoftOneClientID();
        const clientID = getSoftOneClientID(branch);
        if (!lookupClientID || !clientID) {
            console.error("[customers/retail] Missing SoftOne client ID");
            return NextResponse.json<CreateRetailCustomerResponse>(
                {
                    success: false,
                    message: "Δεν έχει ρυθμιστεί ο πελάτης SoftOne για τη δημιουργία πελάτη λιανικής.",
                },
                { status: 500 }
            );
        }

        const account = await callUserService<GetUserResponse>(
            { clientID: lookupClientID, username: session.username },
            "getUser"
        );
        if (!account.success) {
            return NextResponse.json(
                { success: false, message: "Δεν ήταν δυνατή η επιβεβαίωση του ενεργού καταστήματος." },
                { status: 502 }
            );
        }

        const creator = account.users?.find(
            ({ user }) => user.username.toLowerCase() === session.username.toLowerCase()
        );
        const canUseBranch = creator?.user.isActive === 1 && (
            normalizeBranchCode(creator.user.mainBranch) === branch ||
            creator.permissions.branches.some(
                ({ code, isActive }) => isActive === 1 && normalizeBranchCode(code) === branch
            )
        );
        if (!canUseBranch) {
            return NextResponse.json(
                { success: false, message: "Δεν έχετε πρόσβαση στο επιλεγμένο κατάστημα." },
                { status: 403 }
            );
        }

        const response = await postSoftOne({
            service: "setData",
            clientID,
            appId: "1305",
            OBJECT: "CUSTOMER",
            KEY: 0,
            data: {
                CUSTOMER: [
                    {
                        CODE: phone,
                        NAME: name,
                        PHONE01: phone,
                        COUNTRY: "1000|Ελλάς",
                        SOCURRENCY: "100|EURO",
                        BRANCH: branch,
                        ADDRESS: address,
                        ZIP: zip,
                        CITY: city,
                        TRDCATEGORY: "3099|Πελάτες Λιανικής",
                        PAYMENT: "1000|Τοίς Μετρητοίς",
                        AFM: "000000000",
                        CHKAFM: "0",
                    },
                ],
            },
        });

        if (!response.ok) {
            console.error("[customers/retail] Upstream HTTP error", response.status);
            return NextResponse.json<CreateRetailCustomerResponse>(
                { success: false, message: "Αποτυχία επικοινωνίας με το ERP." },
                { status: response.status }
            );
        }

        const data = await parseJsonWithEncodingFallback<CreateRetailCustomerResponse>(response);
        const id = String(data.id ?? "").trim();

        if (!data.success || !id) {
            console.error("[customers/retail] Upstream rejected customer creation", {
                message: data.message,
            });
            return NextResponse.json<CreateRetailCustomerResponse>(
                {
                    success: false,
                    message: data.message || "Το ERP δεν δημιούργησε τον πελάτη λιανικής.",
                },
                { status: 502 }
            );
        }

        return NextResponse.json<CreateRetailCustomerResponse>({ success: true, id });
    } catch (error) {
        console.error("[customers/retail] Server error", error);
        return NextResponse.json<CreateRetailCustomerResponse>(
            { success: false, message: "Σφάλμα διακομιστή." },
            { status: 500 }
        );
    }
}
