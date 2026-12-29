import { NextRequest, NextResponse } from "next/server";
import { canAccessAnyPath, getRequestSession } from "@/lib/auth/require-session";
import {
  getSoftOneClientID,
  parseJsonWithEncodingFallback,
  postSoftOne,
} from "@/lib/softone";
import type {
  SyncMtrGroupFromSuffixRequest,
  SyncMtrGroupFromSuffixResponse,
} from "@/lib/suffix-management/types";

const SYNC_PATHS = ["/suffix-management"] as const;

function jsonError(error: string, status: number) {
  return NextResponse.json({ success: false, error }, { status });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getRequestSession(req);

    if (!session) {
      return jsonError("Απαιτείται σύνδεση.", 401);
    }
    if (!canAccessAnyPath(session, SYNC_PATHS)) {
      return jsonError("Δεν έχετε δικαίωμα πρόσβασης.", 403);
    }

    const clientID = getSoftOneClientID();

    if (!clientID) {
      return jsonError("Δεν έχει ρυθμιστεί ο SoftOne client ID.", 500);
    }

    const body = (await req.json().catch(() => ({}))) as { sufix?: unknown };
    if (body.sufix !== undefined && typeof body.sufix !== "string") {
      return jsonError("Το suffix πρέπει να είναι κείμενο.", 400);
    }

    // An empty SUFIX tells the ERP to sync every suffix.
    const payload: SyncMtrGroupFromSuffixRequest = {
      service: "SqlData",
      clientID,
      appId: "1305",
      SqlName: "SYNC_MTRGROUP_FROM_SUFIX",
      SUFIX: body.sufix?.trim() ?? "",
    };
    const response = await postSoftOne(payload);
    const data =
      await parseJsonWithEncodingFallback<SyncMtrGroupFromSuffixResponse>(response);

    if (!response.ok && data.success !== false) {
      return jsonError(
        `Αποτυχία επικοινωνίας με το ERP (HTTP ${response.status}).`,
        response.status
      );
    }

    return NextResponse.json(data, { status: response.ok ? 200 : response.status });
  } catch (error) {
    console.error("[suffix-management:sync-mtrgroup] Server error", error);
    return jsonError(
      error instanceof Error ? error.message : "Σφάλμα διακομιστή.",
      500
    );
  }
}
