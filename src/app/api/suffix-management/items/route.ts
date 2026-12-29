import { NextRequest, NextResponse } from "next/server";
import { canAccessAnyPath, getRequestSession } from "@/lib/auth/require-session";
import {
  getSoftOneClientID,
  parseJsonWithEncodingFallback,
  postSoftOne,
} from "@/lib/softone";
import type {
  SuffixItemsMode,
  SuffixItemsRequest,
  SuffixItemsResponse,
} from "@/lib/suffix-management/types";

/** Suffix summary/items open from the suffix modal, group lookups from groups. */
const SUFFIX_PATHS = ["/suffix-management"] as const;
const GROUP_PATHS = ["/group-management"] as const;
const MISSING_TARGET_MESSAGE = "Δώσε επίθεμα (SUFIX) ή ομάδα (ZGROUP)";

function jsonError(error: string, status: number) {
  return NextResponse.json({ success: false, error }, { status });
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function mode(value: unknown): SuffixItemsMode {
  return value === "LIST" ? "LIST" : "COUNT";
}

export async function POST(req: NextRequest) {
  try {
    const session = await getRequestSession(req);

    if (!session) {
      return jsonError("Απαιτείται σύνδεση.", 401);
    }

    const body = (await req.json().catch(() => ({}))) as {
      sufix?: unknown;
      zgroup?: unknown;
      mode?: unknown;
    };
    const zgroup = text(body.zgroup);
    const sufix = text(body.sufix);

    // The ERP does not enforce this itself, so check it here.
    if (!zgroup && !sufix) {
      return jsonError(MISSING_TARGET_MESSAGE, 400);
    }
    if (!canAccessAnyPath(session, zgroup ? GROUP_PATHS : SUFFIX_PATHS)) {
      return jsonError("Δεν έχετε δικαίωμα πρόσβασης.", 403);
    }

    const clientID = getSoftOneClientID();

    if (!clientID) {
      return jsonError("Δεν έχει ρυθμιστεί ο SoftOne client ID.", 500);
    }

    // All three parameters are always sent; ZGROUP overrides the other two.
    const payload: SuffixItemsRequest = {
      service: "SqlData",
      clientID,
      appId: "1305",
      SqlName: "SUFIX_ITEMS",
      SUFIX: zgroup ? "" : sufix,
      ZGROUP: zgroup,
      MODE: zgroup ? "COUNT" : mode(body.mode),
    };
    const response = await postSoftOne(payload);
    const data =
      await parseJsonWithEncodingFallback<SuffixItemsResponse<unknown>>(response);

    if (!response.ok && data.success !== false) {
      return jsonError(
        `Αποτυχία επικοινωνίας με το ERP (HTTP ${response.status}).`,
        response.status
      );
    }

    return NextResponse.json(data, { status: response.ok ? 200 : response.status });
  } catch (error) {
    console.error("[suffix-management:items] Server error", error);
    return jsonError(
      error instanceof Error ? error.message : "Σφάλμα διακομιστή.",
      500
    );
  }
}
