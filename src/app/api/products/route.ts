import { NextRequest, NextResponse } from "next/server";
import {
  createProduct,
  listProducts,
  toggleProductActive,
} from "@/lib/db";
import { CreateProductSchema, ToggleProductSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isAuthorizedAdmin(req: NextRequest): boolean {
  const configuredPin = process.env.ADMIN_PIN || "2560";
  const providedPin = req.headers.get("x-admin-pin") || "";
  return providedPin.length > 0 && providedPin === configuredPin;
}

export async function GET(req: NextRequest) {
  const includeInactive = req.nextUrl.searchParams.get("all") === "1";
  if (includeInactive && !isAuthorizedAdmin(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const products = await listProducts(includeInactive);
  return NextResponse.json({ products });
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

  if (
    body &&
    typeof body === "object" &&
    "action" in body &&
    (body as { action?: unknown }).action === "toggle"
  ) {
    const parsedToggle = ToggleProductSchema.safeParse(body);
    if (!parsedToggle.success) {
      return NextResponse.json(
        { error: parsedToggle.error.issues[0]?.message || "Invalid toggle request." },
        { status: 400 }
      );
    }
    const updated = await toggleProductActive(
      parsedToggle.data.productId,
      parsedToggle.data.active
    );
    if (!updated) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }
    return NextResponse.json({ product: updated });
  }

  const parsed = CreateProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid product details." },
      { status: 400 }
    );
  }

  const product = await createProduct(parsed.data);
  return NextResponse.json({ product }, { status: 201 });
}
