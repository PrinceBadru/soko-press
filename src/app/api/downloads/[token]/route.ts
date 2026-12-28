import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import {
  DOWNLOADS_DIR,
  getOrderByDownloadToken,
  incrementDownloadCount,
} from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function getContentType(fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".csv")) return "text/csv; charset=utf-8";
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".zip")) return "application/zip";
  if (lower.endsWith(".html")) return "text/html; charset=utf-8";
  return "text/plain; charset=utf-8";
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const indexRaw = req.nextUrl.searchParams.get("index");
  const index = indexRaw !== null ? Math.max(0, Number.parseInt(indexRaw, 10) || 0) : 0;

  const order = await getOrderByDownloadToken(token);
  if (!order) {
    return NextResponse.json({ error: "Invalid download link." }, { status: 404 });
  }

  if (order.status !== "PAID") {
    return NextResponse.json(
      { error: "Order payment has not been confirmed yet." },
      { status: 403 }
    );
  }

  if (order.downloadCount >= order.maxDownloads) {
    return NextResponse.json(
      {
        error:
          "Download limit reached for this link. Message us on WhatsApp (0755 481 373) with your order reference for a reset.",
      },
      { status: 429 }
    );
  }

  const item = order.items[index];
  if (!item) {
    return NextResponse.json(
      { error: "Requested file not found in this order." },
      { status: 404 }
    );
  }

  const safeName = path.basename(item.fileName);
  const filePath = path.join(DOWNLOADS_DIR, safeName);
  if (!fs.existsSync(filePath)) {
    return NextResponse.json(
      { error: "Digital edition file is missing on server." },
      { status: 404 }
    );
  }

  const content = fs.readFileSync(filePath);
  const count = await incrementDownloadCount(order.id);

  return new NextResponse(content, {
    status: 200,
    headers: {
      "Content-Type": getContentType(safeName),
      "Content-Disposition": `attachment; filename="${safeName}"`,
      "Cache-Control": "no-store",
      "X-Download-Count": String(count),
      "X-Download-Limit": String(order.maxDownloads),
    },
  });
}
