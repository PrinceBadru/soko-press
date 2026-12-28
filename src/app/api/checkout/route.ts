import { NextRequest, NextResponse } from "next/server";
import { BRAND, buildAirtelUssdCode } from "@/lib/brand";
import {
  createOrder,
  getAffiliateByCode,
  getProductsByIds,
  updateOrderProviderState,
} from "@/lib/db";
import { getPaymentMode, getPaymentProvider } from "@/lib/payments";
import {
  CheckoutRequestSchema,
  normalizeUgandaAirtelPhone,
  type OrderItem,
} from "@/lib/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = CheckoutRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid checkout fields." },
      { status: 400 }
    );
  }

  const phoneCheck = normalizeUgandaAirtelPhone(parsed.data.phone);
  if (!phoneCheck.ok) {
    return NextResponse.json({ error: phoneCheck.error }, { status: 400 });
  }

  const requestedIds =
    parsed.data.productIds && parsed.data.productIds.length > 0
      ? parsed.data.productIds
      : parsed.data.productId
        ? [parsed.data.productId]
        : [];

  const products = await getProductsByIds(requestedIds);
  if (products.length === 0) {
    return NextResponse.json(
      { error: "Selected editions are currently unavailable." },
      { status: 404 }
    );
  }

  const items: OrderItem[] = products.map((p) => ({
    productId: p.id,
    sku: p.sku,
    title: p.title,
    fileName: p.fileName,
    priceUgx: p.priceUgx,
  }));

  const subtotalUgx = items.reduce((sum, item) => sum + item.priceUgx, 0);
  const discountUgx =
    items.length >= 2 ? Math.round(subtotalUgx * BRAND.bundleDiscountRate) : 0;
  const amountUgx = Math.max(500, subtotalUgx - discountUgx);

  const affiliate = parsed.data.affiliateCode
    ? await getAffiliateByCode(parsed.data.affiliateCode)
    : null;
  const affiliateCommissionUgx = affiliate
    ? Math.round((amountUgx * affiliate.commissionPercent) / 100)
    : 0;

  const provider = getPaymentProvider();
  const mode = getPaymentMode();
  const gatewayFeeUgx = provider.estimateFeeUgx(amountUgx);

  const order = await createOrder({
    items,
    customerName: parsed.data.customerName || "",
    customerPhone: phoneCheck.phone.display,
    msisdn: phoneCheck.phone.msisdn,
    subtotalUgx,
    discountUgx,
    amountUgx,
    gatewayFeeUgx,
    provider: mode,
    status: "PENDING",
    providerTxId: null,
    affiliateCode: affiliate ? affiliate.code : null,
    affiliateCommissionUgx,
  });

  try {
    const pushResult = await provider.initiateCollection({
      reference: order.reference,
      msisdn: phoneCheck.phone.msisdn,
      localPhone: phoneCheck.phone.local,
      amountUgx,
      description:
        items.length === 1
          ? items[0].title
          : `${items[0].sku} + ${items.length - 1} more`,
      customerName: parsed.data.customerName || "Soko Press Buyer",
    });

    const updated = await updateOrderProviderState(
      order.reference,
      pushResult.status,
      pushResult.providerTxId,
      pushResult.status === "FAILED" ? pushResult.message : null
    );

    if (pushResult.status === "FAILED") {
      return NextResponse.json(
        {
          error: pushResult.message,
          reference: order.reference,
          status: "FAILED",
        },
        { status: 502 }
      );
    }

    return NextResponse.json(
      {
        orderId: updated?.id ?? order.id,
        reference: updated?.reference ?? order.reference,
        items,
        subtotalUgx,
        discountUgx,
        amountUgx,
        customerPhone: phoneCheck.phone.display,
        status: updated?.status ?? pushResult.status,
        provider: mode,
        providerTxId: updated?.providerTxId ?? pushResult.providerTxId,
        merchantNumber: BRAND.merchantNumber,
        merchantName: BRAND.merchantName,
        ussdCode: buildAirtelUssdCode(amountUgx),
        sandboxMode: mode === "sandbox",
        message: pushResult.message,
      },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not initialize Airtel Money payment.";
    await updateOrderProviderState(order.reference, "FAILED", null, message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
