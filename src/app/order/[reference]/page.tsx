import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  MessageCircle,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import {
  BRAND,
  buildWhatsAppLink,
  formatUgPhoneDisplay,
  formatUgx,
} from "@/lib/brand";
import { getOrderByReference, toOrderPublicView } from "@/lib/db";
import { getPaymentMode } from "@/lib/payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function OrderVaultPage({
  params,
}: {
  params: Promise<{ reference: string }>;
}) {
  const { reference } = await params;
  const rawOrder = await getOrderByReference(reference);
  const order = rawOrder ? toOrderPublicView(rawOrder) : null;
  const paymentMode = getPaymentMode();

  return (
    <div className="min-h-screen bg-paper">
      <Navbar paymentMode={paymentMode} />
      <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-stone transition-colors hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Soko Press
        </Link>

        {!order ? (
          <div className="mt-6 rounded-md border border-hairline bg-surface p-8 text-center">
            <AlertCircle className="mx-auto h-9 w-9 text-airtel" />
            <h1 className="mt-3 font-serif text-3xl text-ink">
              Order not found
            </h1>
            <p className="mt-2 text-sm text-stone">
              No record found for reference{" "}
              <span className="font-mono font-medium text-ink">{reference}</span>.
            </p>
            <Link
              href="/track"
              className="mt-5 inline-block rounded-sm border border-ink px-4 py-2 text-xs font-semibold text-ink"
            >
              Try another code
            </Link>
          </div>
        ) : (
          <div className="mt-6 space-y-6 rounded-md border border-hairline bg-surface p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-5">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
                  Order Reference
                </span>
                <h1 className="mt-1 font-mono text-2xl font-semibold text-ink">
                  {order.reference}
                </h1>
                <p className="mt-1 text-xs text-stone">
                  {order.customerPhone} ·{" "}
                  {new Date(order.createdAt).toLocaleString()}
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] font-semibold ${
                  order.status === "PAID"
                    ? "bg-verified-bg text-verified"
                    : order.status === "FAILED"
                      ? "bg-airtel/10 text-airtel"
                      : "bg-paper text-stone border border-hairline"
                }`}
              >
                {order.status === "PAID" && <CheckCircle2 className="h-3.5 w-3.5" />}
                {order.status === "FAILED" && <AlertCircle className="h-3.5 w-3.5" />}
                {(order.status === "AWAITING_PAYMENT" ||
                  order.status === "VERIFYING" ||
                  order.status === "AWAITING_PIN") && (
                  <Clock className="h-3.5 w-3.5" />
                )}
                {order.status}
              </span>
            </div>

            <ul className="divide-y divide-hairline text-sm">
              {order.items.map((item) => (
                <li
                  key={item.productId}
                  className="flex items-center justify-between py-2.5"
                >
                  <div>
                    <span className="mr-2 font-mono text-[10px] text-stone">
                      {item.sku}
                    </span>
                    <span className="font-medium text-ink">{item.title}</span>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-stone">
                    {formatUgx(item.priceUgx)}
                  </span>
                </li>
              ))}
              {order.discountUgx > 0 && (
                <li className="flex justify-between py-2.5 text-xs text-verified">
                  <span>Bundle discount (15%)</span>
                  <span className="font-mono tabular-nums">
                    − {formatUgx(order.discountUgx)}
                  </span>
                </li>
              )}
              <li className="flex justify-between pt-3 font-semibold text-ink">
                <span>Total</span>
                <span className="font-mono tabular-nums">
                  {formatUgx(order.amountUgx)}
                </span>
              </li>
            </ul>

            {order.status === "PAID" && order.downloads ? (
              <div className="space-y-2.5 pt-2">
                {order.downloads.map((dl) => (
                  <a
                    key={dl.index}
                    href={dl.url}
                    className="flex items-center justify-between rounded-sm bg-ink p-4 text-paper transition-opacity hover:opacity-90"
                  >
                    <div>
                      <div className="font-mono text-[10px] uppercase opacity-75">
                        {dl.sku}
                      </div>
                      <div className="text-sm font-semibold">{dl.title}</div>
                      <div className="font-mono text-[10px] opacity-70">
                        {dl.fileName}
                      </div>
                    </div>
                    <Download className="h-4 w-4" />
                  </a>
                ))}
                <p className="pt-1 font-mono text-[11px] text-stone">
                  Downloads used: {order.downloadCount} / {order.maxDownloads}
                </p>
              </div>
            ) : (
              <div className="space-y-3 rounded-sm border border-hairline bg-paper p-4 text-xs text-stone">
                <p>
                  {order.status === "VERIFYING"
                    ? `We received Transaction ID "${order.submittedTxId}". Once confirmed on Airtel Money ${formatUgPhoneDisplay(BRAND.merchantNumber)}, your downloads appear right here.`
                    : `Send ${formatUgx(order.amountUgx)} to Airtel Money ${formatUgPhoneDisplay(BRAND.merchantNumber)} and confirm on WhatsApp with reference ${order.reference}.`}
                </p>
                <a
                  href={buildWhatsAppLink(
                    `Hi Soko Press! Checking on order ${order.reference} (${formatUgx(
                      order.amountUgx
                    )}).${
                      order.submittedTxId
                        ? ` Tx ID: ${order.submittedTxId}`
                        : ""
                    }`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-sm border border-hairline-strong bg-surface px-3.5 py-2 font-semibold text-ink hover:border-verified hover:text-verified"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-verified" />
                  Message Support on WhatsApp
                </a>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
