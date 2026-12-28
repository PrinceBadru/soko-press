import { NextRequest, NextResponse } from "next/server";
import {
  getOrderByReference,
  markOrderFailed,
  markOrderPaid,
} from "@/lib/db";
import { verifyFlutterwaveWebhook } from "@/lib/payments/flutterwave-ug";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const sig = req.headers.get("verif-hash");
  if (!verifyFlutterwaveWebhook(sig)) {
    return NextResponse.json({ error: "Invalid verif-hash." }, { status: 401 });
  }

  let payload: {
    event?: string;
    data?: {
      id?: number | string;
      tx_ref?: string;
      status?: string;
      processor_response?: string;
    };
  };

  try {
    payload = (await req.json()) as typeof payload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const txRef = payload.data?.tx_ref;
  if (!txRef) {
    return NextResponse.json({ received: true, ignored: "missing tx_ref" });
  }

  const order = await getOrderByReference(txRef);
  if (!order) {
    return NextResponse.json({ received: true, ignored: "order not found" });
  }

  const status = (payload.data?.status || "").toLowerCase();
  const providerTxId = payload.data?.id ? String(payload.data.id) : null;

  if (status === "successful") {
    await markOrderPaid(order.reference, providerTxId);
  } else if (status === "failed" || status === "cancelled") {
    await markOrderFailed(
      order.reference,
      payload.data?.processor_response || `Flutterwave status: ${status}`
    );
  }

  return NextResponse.json({ received: true, reference: order.reference });
}
