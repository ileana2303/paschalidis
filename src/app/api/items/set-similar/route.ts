import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { canAccessPath } from "@/lib/auth/permissions";
import { verifySessionToken } from "@/lib/auth/session-token";
import type { SetSimilarItemResponse, SimilarItemGroup, SimilarItemResult, SimilarItemTarget } from "@/lib/interface";
import {
    getSoftOneClientID,
    getSoftOneData,
    parseJsonWithEncodingFallback,
    postSoftOne,
} from "@/lib/softone";
import {
    hasSimilarGroupConflict,
    sameSimilarGroup,
    similarGroupValue,
} from "@/lib/utils/search-set-similar";

const updatingItems = new Set<string>();

function field(value: unknown) {
    return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
}

function itemKey(value: unknown) {
    const key = field(value);
    return /^[1-9]\d*$/.test(key) ? key : "";
}

function record(value: unknown): Record<string, unknown> | null {
    return value && typeof value === "object" && !Array.isArray(value)
        ? value as Record<string, unknown>
        : null;
}

function readGroup(value: unknown): SimilarItemGroup | null {
    const group = record(value);
    if (typeof group?.code1 !== "string" || typeof group.apvCode !== "string") return null;
    return {
        code1: similarGroupValue(group.code1),
        apvCode: similarGroupValue(group.apvCode),
    };
}

function readTarget(value: unknown): SimilarItemTarget | null {
    const target = record(value);
    const mtrl = itemKey(target?.mtrl);
    const currentGroup = readGroup(target?.currentGroup);
    return mtrl && currentGroup ? { mtrl, currentGroup } : null;
}

async function loadItem(clientID: string, mtrl: string) {
    const response = await getSoftOneData<{ ITEM?: unknown[] }>({
        clientID,
        appId: "1305",
        object: "ITEM",
        key: mtrl,
        locateInfo: "ITEM:MTRL,CODE,NAME,CODE1,CODE2,APVCODE",
    });
    const item = record(response.data?.ITEM?.[0]);
    if (!item || !field(item.CODE) || !field(item.NAME)) {
        throw new Error("Το ERP δεν επέστρεψε τα στοιχεία του προϊόντος.");
    }
    return {
        code: item.CODE,
        name: item.NAME,
        code2: item.CODE2,
        readOnly: response.readOnly === true,
        group: {
            code1: similarGroupValue(item.CODE1),
            apvCode: similarGroupValue(item.APVCODE),
        },
    };
}

async function updateItem(
    clientID: string,
    target: SimilarItemTarget,
    group: SimilarItemGroup,
    allowReassign: boolean
): Promise<SimilarItemResult> {
    const { mtrl } = target;
    if (updatingItems.has(mtrl)) {
        return { mtrl, status: "failed", message: "Εκτελείται ήδη ενημέρωση αυτού του κωδικού." };
    }
    updatingItems.add(mtrl);
    try {
        const item = await loadItem(clientID, mtrl);
        if (sameSimilarGroup(item.group, group)) {
            return { mtrl, status: "unchanged" };
        }
        const currentGroupChanged = !sameSimilarGroup(item.group, target.currentGroup);
        const currentGroupConflicts = hasSimilarGroupConflict(item.group, group);
        if (currentGroupConflicts && (currentGroupChanged || !allowReassign)) {
            return {
                mtrl,
                status: "failed",
                currentGroup: item.group,
                message: "Ελέγξτε και επιβεβαιώστε την τρέχουσα αντιστοίχιση.",
            };
        }
        if (item.readOnly) {
            return { mtrl, status: "failed", message: "Το προϊόν είναι μόνο για ανάγνωση στο ERP." };
        }

        const response = await postSoftOne({
            service: "setData",
            clientID,
            appId: "1305",
            OBJECT: "ITEM",
            KEY: mtrl,
            data: {
                ITEM: [{
                    CODE: item.code,
                    NAME: item.name,
                    CODE1: group.code1,
                    ...(item.code2 !== undefined ? { CODE2: item.code2 } : {}),
                    APVCODE: group.apvCode,
                }],
            },
        });
        if (!response.ok) {
            const errorBody = await response.text().catch(() => "");
            console.error(
                "[items/set-similar] setData HTTP error",
                mtrl,
                response.status,
                errorBody
            );
            return { mtrl, status: "failed", message: "Η ενημέρωση δεν επιβεβαιώθηκε από το ERP." };
        }
        const data = await parseJsonWithEncodingFallback<{
            success?: boolean;
            error?: string;
            message?: string;
        }>(response);
        // Some successful SoftOne setData responses only return the saved id/key
        // and omit `success`. Treat only an explicit rejection as a failure.
        if (data?.success === false) {
            return {
                mtrl,
                status: "failed",
                message: field(data?.error) || field(data?.message) || "Η ενημέρωση δεν επιβεβαιώθηκε από το ERP.",
            };
        }
        return { mtrl, status: "updated" };
    } catch (error) {
        console.error("[items/set-similar] Item update error", mtrl, error);
        return { mtrl, status: "failed", message: "Δεν επιβεβαιώθηκε η αντιστοίχιση στο ERP." };
    } finally {
        updatingItems.delete(mtrl);
    }
}

export async function POST(req: NextRequest) {
    const session = await verifySessionToken(req.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!session) {
        return NextResponse.json({ success: false, message: "Απαιτείται σύνδεση." }, { status: 401 });
    }
    if (!canAccessPath(session, "/search-set-similar")) {
        return NextResponse.json({ success: false, message: "Δεν έχετε πρόσβαση στην αντιστοίχιση ομοίων." }, { status: 403 });
    }

    const body = record(await req.json().catch(() => null));
    const referenceMtrl = itemKey(body?.referenceMtrl);
    const expectedGroup = readGroup(body?.group);
    const targets = Array.isArray(body?.items) ? body.items.map(readTarget) : [];

    if (!referenceMtrl || !expectedGroup?.code1 || targets.length === 0 ||
        !targets.every((item): item is SimilarItemTarget => item !== null && item.mtrl !== referenceMtrl) ||
        new Set(targets.map(({ mtrl }) => mtrl)).size !== targets.length) {
        return NextResponse.json({ success: false, message: "Ελέγξτε το προϊόν αναφοράς και τους επιλεγμένους κωδικούς." }, { status: 400 });
    }

    const clientID = getSoftOneClientID();
    if (!clientID) {
        return NextResponse.json({ success: false, message: "Δεν έχει ρυθμιστεί η σύνδεση με το ERP." }, { status: 500 });
    }

    let group: SimilarItemGroup;
    try {
        ({ group } = await loadItem(clientID, referenceMtrl));
    } catch (error) {
        console.error("[items/set-similar] Reference lookup error", referenceMtrl, error);
        return NextResponse.json({ success: false, message: "Δεν ήταν δυνατός ο έλεγχος του προϊόντος αναφοράς στο ERP." }, { status: 502 });
    }
    if (!sameSimilarGroup(group, expectedGroup)) {
        return NextResponse.json({ success: false, message: "Η ομάδα του προϊόντος αναφοράς έχει αλλάξει. Αναζητήστε το ξανά και επιλέξτε το από τα νέα αποτελέσματα." }, { status: 409 });
    }

    const items: SimilarItemResult[] = [];
    for (const target of targets) {
        items.push(await updateItem(clientID, target, group, body?.allowReassign === true));
    }
    const result: SetSimilarItemResponse = {
        success: items.every(({ status }) => status !== "failed"),
        group,
        items,
    };
    return NextResponse.json(result);
}
