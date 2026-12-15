import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/require-session";
import { closeSupplierPriceBatch } from "@/lib/supplier-price-catalog/softone-batch";

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession(req, { path: "/supplier-price-catalog-upload" });
    if (session instanceof NextResponse) return session;

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const batchId = Number(body.batchId);

    if (!Number.isFinite(batchId)) {
      return NextResponse.json(
        {
          success: false,
          message: "Μη έγκυρο batchId.",
        },
        { status: 400 }
      );
    }

    await closeSupplierPriceBatch(batchId);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[supplier-price-catalog:batch:close] Server error", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Αποτυχία κλεισίματος batch.",
      },
      { status: 500 }
    );
  }
}
