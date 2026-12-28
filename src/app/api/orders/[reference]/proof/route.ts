import { NextRequest, NextResponse } from "next/server";
import { submitOrderTxProof, toOrderPublicView } from "@/lib/db";
import { SubmitTxProofSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ reference: string }> }
) {
  const { reference } = await context.params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = SubmitTxProofSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Enter your Airtel Money Transaction ID." },
      { status: 400 }
    );
  }

  const updated = await submitOrderTxProof(reference, parsed.data.airtelTxId);
  if (!updated) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  return NextResponse.json({ order: toOrderPublicView(updated) });
}
