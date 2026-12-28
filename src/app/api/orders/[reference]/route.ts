import { NextRequest, NextResponse } from "next/server";
import {
  getOrderByReference,
  markOrderFailed,
  markOrderPaid,
  toOrderPublicView,
} from "@/lib/db";
import { getPaymentProvider } from "@/lib/payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ reference: string }> }
) {
  const { reference } = await context.params;
  let order = await getOrderByReference(reference);

  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  // In automated live STK push modes, poll the gateway if the webhook hasn't arrived
  if (
    order.status === "AWAITING_PIN" &&
    (order.provider === "airtel_direct" || order.provider === "flutterwave") &&
    order.providerTxId
  ) {
    const provider = getPaymentProvider();
    const check = await provider.checkStatus(order.providerTxId);
    if (check.status === "PAID") {
      order = (await markOrderPaid(order.reference, check.providerTxId)) ?? order;
    } else if (check.status === "FAILED") {
      order =
        (await markOrderFailed(
          order.reference,
          check.failureReason || "Airtel Money payment failed."
        )) ?? order;
    }
  }

  return NextResponse.json({ order: toOrderPublicView(order) });
}
