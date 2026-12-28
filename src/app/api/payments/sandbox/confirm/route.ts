import { NextRequest, NextResponse } from "next/server";
import {
  getOrderByReference,
  markOrderFailed,
  markOrderPaid,
  toOrderPublicView,
} from "@/lib/db";
import { getPaymentMode } from "@/lib/payments";
import { SandboxConfirmSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (getPaymentMode() !== "sandbox") {
    return NextResponse.json(
      { error: "Sandbox simulator is disabled in live payment mode." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = SandboxConfirmSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid confirmation input." },
      { status: 400 }
    );
  }

  const existing = await getOrderByReference(parsed.data.reference);
  if (!existing) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  if (parsed.data.action === "approve") {
    const updated = await markOrderPaid(existing.reference, existing.providerTxId);
    if (!updated) {
      return NextResponse.json({ error: "Could not confirm order." }, { status: 500 });
    }
    return NextResponse.json({
      order: toOrderPublicView(updated),
      downloadToken: updated.downloadToken,
    });
  }

  const failed = await markOrderFailed(
    existing.reference,
    "Cancelled at Airtel Money PIN prompt (sandbox test)."
  );
  return NextResponse.json({
    order: failed ? toOrderPublicView(failed) : toOrderPublicView(existing),
  });
}
