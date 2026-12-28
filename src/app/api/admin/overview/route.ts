import { NextRequest, NextResponse } from "next/server";
import { getAdminOverview } from "@/lib/db";
import { getPaymentMode } from "@/lib/payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isAuthorizedAdmin(req: NextRequest): boolean {
  const configuredPin = process.env.ADMIN_PIN || "2560";
  const providedPin = req.headers.get("x-admin-pin") || "";
  return providedPin.length > 0 && providedPin === configuredPin;
}

export async function GET(req: NextRequest) {
  if (!isAuthorizedAdmin(req)) {
    return NextResponse.json(
      { error: "Invalid merchant admin PIN." },
      { status: 401 }
    );
  }

  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    `${req.nextUrl.protocol}//${req.nextUrl.host}`;

  const overview = await getAdminOverview(getPaymentMode(), baseUrl);
  return NextResponse.json(overview);
}
