import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { canAccessPath, PICKING_LIST_STATUS_PATH } from "@/lib/auth/permissions";
import { verifySessionToken } from "@/lib/auth/session-token";
import {
  getSoftOneClientID,
  getSoftOneData,
  parseJsonWithEncodingFallback,
  postSoftOne,
  SoftOneServiceError,
} from "@/lib/softone";
import {
  isPickingStatus,
  type PickingListDeletePayload,
  type PickingListDeleteResponse,
  type PickingListDocumentLine,
  type PickingListDocumentResponse,
  type PickingListLine,
  type PickingListLineUpdatePayload,
  type PickingListLineUpdateResponse,
  type PickingListResponse,
  type PickingListUpdatePayload,
  type PickingListUpdateResponse,
  type PickingStatus,
} from "@/lib/picking-list";

const S1_APP_ID = "1305";
const DEFAULT_SQL_NAME = "PICKING_LIST_TO_DO";
const FILTERED_SQL_NAME = "PICKING_W_FILTER";
const PICKING_DOCUMENT_LOCATE_INFO =
  "SALDOC:TRDR,SERIES,PAYMENT,SUMAMNT;ITELINES:LINENUM,MTRL,MTRL_ITEM_CODE,MTRL_ITEM_NAME,QTY1,PRICE,LINEVAL,COMMENTS1";

async function getAccessError(req: NextRequest, read = false) {
  const session = await verifySessionToken(req.cookies.get(SESSION_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ success: false, message: "Απαιτείται σύνδεση." }, { status: 401 });
  }
  if (canAccessPath(session, "/picking-list") || (read && canAccessPath(session, PICKING_LIST_STATUS_PATH))) {
    return null;
  }
  return NextResponse.json({ success: false, message: "Δεν έχετε πρόσβαση στο Picking List." }, { status: 403 });
}

function getUpstreamMessage(data: unknown, fallback: string) {
  if (!data || typeof data !== "object") return fallback;

  const record = data as Record<string, unknown>;
  const message = [record.message, record.error, record.errorcode].find(
    (value) => typeof value === "string" && value.trim()
  );

  return typeof message === "string" ? message.trim() : fallback;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function valueAsText(value: unknown) {
  return value == null ? "" : String(value).trim();
}

function toDocumentLine(row: Record<string, unknown>): PickingListDocumentLine {
  return {
    lineNumber: valueAsText(row.LINENUM),
    material: valueAsText(row.MTRL),
    code: valueAsText(row.MTRL_ITEM_CODE),
    description: valueAsText(row.MTRL_ITEM_NAME),
    quantity: valueAsText(row.QTY1),
    lineValue: valueAsText(row.LINEVAL),
    comment: valueAsText(row.COMMENTS1),
  };
}

async function readDocumentLines(clientID: string, findoc: string) {
  const document = await getSoftOneData<{ ITELINES?: unknown[] }>({
    clientID,
    appId: S1_APP_ID,
    object: "SALDOC",
    key: findoc,
    locateInfo: PICKING_DOCUMENT_LOCATE_INFO,
  });

  const rows = document.data?.ITELINES;
  if (!Array.isArray(rows) || !rows.every(isRecord)) {
    throw new SoftOneServiceError("Μη έγκυρες γραμμές παραγγελίας από το ERP.", 502);
  }
  return { rows, readOnly: document.readOnly };
}

export async function GET(req: NextRequest) {
  try {
    const accessError = await getAccessError(req, true);
    if (accessError) return accessError;

    const findoc = req.nextUrl.searchParams.get("findoc")?.trim() ?? "";
    const branch = req.nextUrl.searchParams.get("branch")?.trim() ?? "";
    if (!findoc || !branch) {
      return NextResponse.json(
        { success: false, message: "Μη έγκυρα στοιχεία παραγγελίας.", lines: [] },
        { status: 400 }
      );
    }

    const clientID = getSoftOneClientID(branch);
    if (!clientID) {
      return NextResponse.json(
        { success: false, message: "Δεν έχει ρυθμιστεί ο πελάτης SoftOne.", lines: [] },
        { status: 500 }
      );
    }

    const { rows, readOnly } = await readDocumentLines(clientID, findoc);
    const response: PickingListDocumentResponse = {
      success: true,
      readOnly,
      lines: rows.map(toDocumentLine),
    };
    return NextResponse.json(response);
  } catch (error) {
    console.error("[picking-list:document] Server error", error);
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Σφάλμα διακομιστή.",
        lines: [],
      },
      { status: error instanceof SoftOneServiceError ? error.status : 500 }
    );
  }
}

function normalizeRow(row: Record<string, unknown>): PickingListLine {
  const normalizedRow = Object.fromEntries(
    Object.entries(row).map(([key, value]) => [
      key,
      value == null ? "" : String(value),
    ])
  ) as PickingListLine;
  const fields = Object.entries(normalizedRow);
  const read = (name: string) =>
    fields.find(([key, value]) =>
      key.trim().replaceAll("_", "").toUpperCase() === name && value?.trim()
    )?.[1]?.trim() ?? "";

  return {
    ...normalizedRow,
    FINDOC: read("FINDOC"),
    FINCODE: read("FINCODE"),
    PARASTATIKO: read("PARASTATIKO"),
    InsDate: read("INSDATE"),
    TrnDate: read("TRNDATE"),
    STATUS_ORDER: read("STATUSORDER"),
    VARCHAR02: read("VARCHAR02"),
    CCCEXTUSER: read("CCCEXTUSER"),
    LPELATIS: read("LPELATIS"),
    VARCHAR01: read("COMMENTPICKER") || read("VARCHAR01"),
    COMMENTS1: read("LINECOMMENT") || read("COMMENTS1"),
  };
}

export async function POST(req: NextRequest) {
  try {
    const accessError = await getAccessError(req, true);
    if (accessError) return accessError;

    const body = (await req.json().catch(() => ({}))) as { status?: unknown };
    const rawStatus = String(body.status ?? "").trim().toUpperCase();

    if (rawStatus && !isPickingStatus(rawStatus)) {
      return NextResponse.json(
        {
          success: false,
          message: "Μη έγκυρη κατάσταση Picking List.",
          totalcount: 0,
          rows: [],
        },
        { status: 400 }
      );
    }

    const status = rawStatus as PickingStatus | "";
    const clientID = getSoftOneClientID();

    if (!clientID) {
      return NextResponse.json(
        {
          success: false,
          message: "Δεν έχει ρυθμιστεί ο πελάτης SoftOne.",
          totalcount: 0,
          rows: [],
        },
        { status: 500 }
      );
    }

    const payload = status
      ? {
          service: "SqlData" as const,
          clientID,
          appId: S1_APP_ID,
          SqlName: FILTERED_SQL_NAME,
          STATUS: status,
        }
      : {
          service: "SqlData" as const,
          clientID,
          appId: S1_APP_ID,
          SqlName: DEFAULT_SQL_NAME,
        };

    const upstreamResponse = await postSoftOne(payload);

    if (!upstreamResponse.ok) {
      const errorText = await upstreamResponse.text();
      console.error("[picking-list:list] Upstream error body:", errorText);

      return NextResponse.json(
        {
          success: false,
          message: `Αποτυχία επικοινωνίας με το ERP (HTTP ${upstreamResponse.status}).`,
          totalcount: 0,
          rows: [],
        },
        { status: upstreamResponse.status }
      );
    }

    const upstreamData = (await parseJsonWithEncodingFallback(
      upstreamResponse
    )) as {
      success?: boolean;
      message?: string;
      totalcount?: number;
      rows?: unknown[];
    };

    if (upstreamData?.success === false) {
      return NextResponse.json(
        {
          success: false,
          message: getUpstreamMessage(
            upstreamData,
            "Αποτυχία φόρτωσης Picking List."
          ),
          totalcount: 0,
          rows: [],
        },
        { status: 502 }
      );
    }

    const rows = Array.isArray(upstreamData?.rows)
      ? upstreamData.rows.filter(isRecord).map(normalizeRow)
      : [];
    const response: PickingListResponse = {
      success: true,
      message: upstreamData?.message,
      totalcount:
        typeof upstreamData?.totalcount === "number"
          ? upstreamData.totalcount
          : rows.length,
      rows,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("[picking-list:list] Server error", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error ? error.message : "Σφάλμα διακομιστή.",
        totalcount: 0,
        rows: [],
      },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const accessError = await getAccessError(req);
    if (accessError) return accessError;

    const body = (await req.json().catch(() => ({}))) as PickingListUpdatePayload;
    const findoc = String(body.findoc ?? "").trim();
    const branch = String(body.branch ?? "").trim();
    const hasPickerComment = Object.prototype.hasOwnProperty.call(
      body,
      "pickerComment"
    );
    const pickerComment = hasPickerComment
      ? String(body.pickerComment ?? "").trim()
      : undefined;
    const rawStatus = String(body.status ?? "").trim().toUpperCase();
    const status = rawStatus && isPickingStatus(rawStatus) ? rawStatus : undefined;

    if (
      !findoc ||
      !branch ||
      (!hasPickerComment && !status) ||
      (rawStatus && !status)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Μη έγκυρα δεδομένα ενημέρωσης Picking List.",
        },
        { status: 400 }
      );
    }

    const clientID = getSoftOneClientID(branch);

    if (!clientID) {
      return NextResponse.json(
        {
          success: false,
          message: "Δεν έχει ρυθμιστεί ο πελάτης setData SoftOne.",
        },
        { status: 500 }
      );
    }

    const documentData = await getSoftOneData<{ SALDOC?: unknown[] }>({
      clientID,
      appId: S1_APP_ID,
      object: "SALDOC",
      key: findoc,
      locateInfo: "SALDOC:FISCPRD,PERIOD",
    });
    const documentFields = documentData.data?.SALDOC?.find(isRecord);
    const fiscalPeriod = documentFields?.FISCPRD;
    const period = documentFields?.PERIOD;
    const hasFiscalPeriod =
      fiscalPeriod !== null &&
      fiscalPeriod !== undefined &&
      String(fiscalPeriod).trim() !== "";
    const hasPeriod =
      period !== null && period !== undefined && String(period).trim() !== "";

    if (!hasFiscalPeriod || !hasPeriod) {
      return NextResponse.json(
        {
          success: false,
          message: getUpstreamMessage(
            documentData,
            "Δεν βρέθηκαν η Χρήση και η Περίοδος της παραγγελίας στο ERP."
          ),
        },
        { status: 502 }
      );
    }

    const fields: {
      FISCPRD: unknown;
      PERIOD: unknown;
      VARCHAR01?: string;
      VARCHAR02?: PickingStatus;
    } = {
      FISCPRD: fiscalPeriod,
      PERIOD: period,
    };
    if (hasPickerComment) fields.VARCHAR01 = pickerComment;
    if (status) fields.VARCHAR02 = status;

    const upstreamResponse = await postSoftOne({
      service: "setData",
      clientID,
      appId: S1_APP_ID,
      OBJECT: "SALDOC",
      KEY: findoc,
      data: {
        SALDOC: [fields],
      },
    });

    if (!upstreamResponse.ok) {
      const errorText = await upstreamResponse.text();
      console.error("[picking-list:update] Upstream error body:", errorText);

      return NextResponse.json(
        {
          success: false,
          message: `Αποτυχία επικοινωνίας με το ERP (HTTP ${upstreamResponse.status}).`,
        },
        { status: upstreamResponse.status }
      );
    }

    const upstreamData = (await parseJsonWithEncodingFallback(
      upstreamResponse
    )) as {
      success?: boolean;
      message?: string;
    };

    if (upstreamData?.success === false) {
      return NextResponse.json(
        {
          success: false,
          message: getUpstreamMessage(
            upstreamData,
            "Αποτυχία ενημέρωσης Picking List."
          ),
        },
        { status: 502 }
      );
    }

    const response: PickingListUpdateResponse = {
      success: true,
      message: upstreamData?.message ?? "Η παραγγελία ενημερώθηκε.",
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("[picking-list:update] Server error", error);

    if (error instanceof SoftOneServiceError) {
      if (error.details) {
        console.error(
          "[picking-list:update:getData] Upstream error body:",
          error.details
        );
      }

      return NextResponse.json(
        { success: false, message: error.message },
        { status: error.status }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error ? error.message : "Σφάλμα διακομιστή.",
      },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const accessError = await getAccessError(req);
    if (accessError) return accessError;

    const rawBody: unknown = await req.json().catch(() => null);
    const body = (isRecord(rawBody) ? rawBody : {}) as Partial<PickingListLineUpdatePayload>;
    const findoc = String(body.findoc ?? "").trim();
    const branch = String(body.branch ?? "").trim();
    const lineNumber = String(body.lineNumber ?? "").trim();
    const action = body.action;
    const hasQuantity = Object.prototype.hasOwnProperty.call(body, "quantity");
    const hasComment = Object.prototype.hasOwnProperty.call(body, "comment");
    const quantity = body.quantity;

    if (
      !findoc ||
      !branch ||
      !lineNumber ||
      (action !== "update" && action !== "delete") ||
      (action === "update" && !hasQuantity && !hasComment) ||
      (hasQuantity && (typeof quantity !== "number" || !Number.isSafeInteger(quantity) || quantity <= 0)) ||
      (hasComment && typeof body.comment !== "string")
    ) {
      return NextResponse.json(
        { success: false, message: "Μη έγκυρα δεδομένα γραμμής.", lines: [] },
        { status: 400 }
      );
    }

    const clientID = getSoftOneClientID(branch);
    if (!clientID) {
      return NextResponse.json(
        { success: false, message: "Δεν έχει ρυθμιστεί ο πελάτης setData SoftOne.", lines: [] },
        { status: 500 }
      );
    }

    const { rows, readOnly } = await readDocumentLines(clientID, findoc);
    const currentLines = rows.map(toDocumentLine);
    if (readOnly) {
      return NextResponse.json(
        { success: false, message: "Η παραγγελία είναι μόνο για ανάγνωση στο SoftOne.", lines: currentLines },
        { status: 409 }
      );
    }

    const lineIndex = currentLines.findIndex((line) => line.lineNumber === lineNumber);
    if (lineIndex < 0) {
      return NextResponse.json(
        { success: false, message: "Η γραμμή δεν βρέθηκε στο SoftOne.", lines: currentLines },
        { status: 404 }
      );
    }

    const editedLines = action === "delete"
      ? rows.filter((_, index) => index !== lineIndex)
      : rows.map((line, index) =>
          index === lineIndex
            ? {
                ...line,
                ...(hasQuantity ? { QTY1: String(quantity) } : {}),
                ...(hasComment ? { COMMENTS1: body.comment?.trim() } : {}),
              }
            : line
        );
    // Never send LINEVAL back: SoftOne keeps a sent LINEVAL as a manual value,
    // so it would not be recalculated from QTY1 × PRICE.
    const nextLines = editedLines.map(({ LINEVAL: _lineValue, ...line }) => line);

    const upstreamResponse = await postSoftOne({
      service: "setData",
      clientID,
      appId: S1_APP_ID,
      OBJECT: "SALDOC",
      FORM: "",
      KEY: findoc,
      data: { ITELINES: nextLines },
    });

    if (!upstreamResponse.ok) {
      const errorText = await upstreamResponse.text();
      console.error("[picking-list:line-update] Upstream error body:", errorText);
      return NextResponse.json(
        {
          success: false,
          message: `Αποτυχία επικοινωνίας με το ERP (HTTP ${upstreamResponse.status}).`,
          lines: currentLines,
        },
        { status: upstreamResponse.status }
      );
    }

    const upstreamData = await parseJsonWithEncodingFallback<{
      success?: boolean;
      message?: string;
    }>(upstreamResponse);
    if (upstreamData?.success !== true) {
      return NextResponse.json(
        {
          success: false,
          message: getUpstreamMessage(upstreamData, "Αποτυχία ενημέρωσης γραμμής."),
          lines: currentLines,
        },
        { status: 502 }
      );
    }

    const response: PickingListLineUpdateResponse = {
      success: true,
      message: upstreamData.message ??
        (action === "delete" ? "Η γραμμή διαγράφηκε." : "Η γραμμή ενημερώθηκε."),
      lines: nextLines.map(toDocumentLine),
    };
    return NextResponse.json(response);
  } catch (error) {
    console.error("[picking-list:line-update] Server error", error);
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Σφάλμα διακομιστή.",
        lines: [],
      },
      { status: error instanceof SoftOneServiceError ? error.status : 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const accessError = await getAccessError(req);
    if (accessError) return accessError;

    const body = (await req.json().catch(() => ({}))) as PickingListDeletePayload;
    const findoc = String(body.findoc ?? "").trim();
    const branch = String(body.branch ?? "").trim();

    if (!findoc || !branch) {
      return NextResponse.json(
        {
          success: false,
          message: "Μη έγκυρα δεδομένα διαγραφής Picking List.",
        },
        { status: 400 }
      );
    }

    const clientID = getSoftOneClientID(branch);

    if (!clientID) {
      return NextResponse.json(
        {
          success: false,
          message: "Δεν έχει ρυθμιστεί ο πελάτης setData SoftOne.",
        },
        { status: 500 }
      );
    }

    const upstreamResponse = await postSoftOne({
      service: "delData",
      clientID,
      appId: S1_APP_ID,
      OBJECT: "SALDOC",
      FORM: "",
      KEY: findoc,
    });

    if (!upstreamResponse.ok) {
      const errorText = await upstreamResponse.text();
      console.error("[picking-list:delete] Upstream error body:", errorText);

      return NextResponse.json(
        {
          success: false,
          message: `Αποτυχία επικοινωνίας με το ERP (HTTP ${upstreamResponse.status}).`,
        },
        { status: upstreamResponse.status }
      );
    }

    const upstreamData = (await parseJsonWithEncodingFallback(
      upstreamResponse
    )) as {
      success?: boolean;
      message?: string;
    };

    if (upstreamData?.success === false) {
      return NextResponse.json(
        {
          success: false,
          message: getUpstreamMessage(
            upstreamData,
            "Αποτυχία διαγραφής παραγγελίας."
          ),
        },
        { status: 502 }
      );
    }

    const response: PickingListDeleteResponse = {
      success: true,
      message: upstreamData?.message ?? "Η παραγγελία διαγράφηκε.",
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("[picking-list:delete] Server error", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error ? error.message : "Σφάλμα διακομιστή.",
      },
      { status: 500 }
    );
  }
}
