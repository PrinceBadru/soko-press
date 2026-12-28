import { NextRequest, NextResponse } from "next/server";
import {
  getOrderByProviderTxId,
  markOrderFailed,
  markOrderPaid,
} from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const configuredSecret = process.env.AIRTEL_WEBHOOK_SECRET;
  if (configuredSecret) {
    const provided =
      req.headers.get("x-airtel-signature") ||
      req.headers.get("x-webhook-secret") ||
      req.nextUrl.searchParams.get("secret") ||
      "";
    if (provided !== configuredSecret) {
      return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
    }
  }

  let payload: {
    transaction?: {
      id?: string;
      status_code?: string;
      message?: string;
    };
  };

  try {
    payload = (await req.json()) as typeof payload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const txId = payload.transaction?.id;
  const statusCode = (payload.transaction?.status_code || "").toUpperCase();

  if (!txId) {
    return NextResponse.json({ received: true, ignored: "missing transaction.id" });
  }

  const order = await getOrderByProviderTxId(txId);
  if (!order) {
    return NextResponse.json({ received: true, ignored: "order not found" });
  }

  if (statusCode === "TS") {
    await markOrderPaid(order.reference, txId);
  } else if (statusCode === "TF" || statusCode === "TE") {
    await markOrderFailed(
      order.reference,
      payload.transaction?.message || `Airtel Money callback status: ${statusCode}`
    );
  }

  return NextResponse.json({ received: true, reference: order.reference });
}
