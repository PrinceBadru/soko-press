import { NextRequest, NextResponse } from "next/server";
import { createAffiliate, listAffiliates } from "@/lib/db";
import { CreateAffiliateSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isAuthorizedAdmin(req: NextRequest): boolean {
  const configuredPin = process.env.ADMIN_PIN || "2560";
  const providedPin = req.headers.get("x-admin-pin") || "";
  return providedPin.length > 0 && providedPin === configuredPin;
}

export async function GET(req: NextRequest) {
  if (!isAuthorizedAdmin(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const affiliates = await listAffiliates();
  return NextResponse.json({ affiliates });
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

  const parsed = CreateAffiliateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid affiliate details." },
      { status: 400 }
    );
  }

  try {
    const affiliate = await createAffiliate(parsed.data);
    return NextResponse.json({ affiliate }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not create affiliate.";
    if (msg.toLowerCase().includes("unique")) {
      return NextResponse.json(
        { error: "That creator code already exists." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
