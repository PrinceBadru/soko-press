import { NextRequest, NextResponse } from "next/server";
import { markOrderFailed, markOrderPaid, toOrderPublicView } from "@/lib/db";
import { AdminVerifyOrderSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isAuthorizedAdmin(req: NextRequest): boolean {
  const configuredPin = process.env.ADMIN_PIN || "2560";
  const providedPin = req.headers.get("x-admin-pin") || "";
  return providedPin.length > 0 && providedPin === configuredPin;
}

export async function POST(req: NextRequest) {
  if (!isAuthorizedAdmin(req)) {
    return NextResponse.json(
      { error: "Invalid merchant admin PIN." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = AdminVerifyOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid verification payload." },
      { status: 400 }
    );
  }

  if (parsed.data.action === "approve") {
    const order = await markOrderPaid(parsed.data.reference);
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    return NextResponse.json({ order: toOrderPublicView(order) });
  }

  const order = await markOrderFailed(
    parsed.data.reference,
    parsed.data.reason ||
      "Payment not found on Airtel Money line 0755 481 373. Please check the Transaction ID or message us on WhatsApp."
  );
  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }
  return NextResponse.json({ order: toOrderPublicView(order) });
}
