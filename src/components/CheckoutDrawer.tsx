"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  MessageCircle,
  PhoneCall,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import {
  BRAND,
  buildAirtelTelHref,
  buildWhatsAppLink,
  formatUgPhoneDisplay,
  formatUgx,
} from "@/lib/brand";
import {
  normalizeUgandaAirtelPhone,
  type OrderItem,
  type OrderPublicView,
  type PaymentProviderMode,
  type Product,
} from "@/lib/schemas";

interface CheckoutDrawerProps {
  isOpen: boolean;
  bagItems: Product[];
  recommendedBump: Product | null;
  affiliateCode: string;
  paymentMode: PaymentProviderMode;
  onClose: () => void;
  onRemoveItem: (productId: string) => void;
  onAddItem: (product: Product) => void;
  onClearBag: () => void;
}

interface CheckoutInitResponse {
  orderId: string;
  reference: string;
  items: OrderItem[];
  subtotalUgx: number;
  discountUgx: number;
  amountUgx: number;
  customerPhone: string;
  status: "AWAITING_PAYMENT" | "AWAITING_PIN";
  provider: PaymentProviderMode;
  providerTxId: string | null;
  merchantNumber: string;
  merchantName: string;
  ussdCode: string;
  sandboxMode: boolean;
  message: string;
}

export function CheckoutDrawer({
  isOpen,
  bagItems,
  recommendedBump,
  affiliateCode,
  paymentMode,
  onClose,
  onRemoveItem,
  onAddItem,
  onClearBag,
}: CheckoutDrawerProps) {
  const [phone, setPhone] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [txProofInput, setTxProofInput] = useState("");
  const [pinInput, setPinInput] = useState("1234");
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeOrder, setActiveOrder] = useState<CheckoutInitResponse | null>(
    null
  );

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
  }, [isOpen]);

  const subtotalUgx = useMemo(
    () => bagItems.reduce((sum, p) => sum + p.priceUgx, 0),
    [bagItems]
  );
  const hasBundleDiscount = bagItems.length >= 2;
  const discountUgx = hasBundleDiscount
    ? Math.round(subtotalUgx * BRAND.bundleDiscountRate)
    : 0;
  const totalUgx = Math.max(0, subtotalUgx - discountUgx);

  const showUpsell =
    recommendedBump &&
    bagItems.length === 1 &&
    !bagItems.some((item) => item.id === recommendedBump.id);

  const phoneValidation = useMemo(() => {
    if (!phone.trim()) return null;
    return normalizeUgandaAirtelPhone(phone);
  }, [phone]);

  const orderQuery = useQuery<{ order: OrderPublicView }>({
    queryKey: ["order", activeOrder?.reference],
    enabled: Boolean(activeOrder?.reference),
    queryFn: async () => {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(activeOrder!.reference)}`,
        { cache: "no-store" }
      );
      if (!res.ok) throw new Error("Could not check order status");
      return res.json();
    },
    refetchInterval: (query) => {
      const st = query.state.data?.order?.status;
      if (st === "PAID" || st === "FAILED") return false;
      return 3000;
    },
  });

  const orderState = orderQuery.data?.order;
  const currentStatus = orderState?.status ?? activeOrder?.status ?? null;

  const checkoutMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productIds: bagItems.map((b) => b.id),
          phone,
          customerName,
          affiliateCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create order.");
      return data as CheckoutInitResponse;
    },
    onSuccess: (data) => {
      setFormError(null);
      setActiveOrder(data);
      setTxProofInput("");
    },
    onError: (err) => {
      setFormError(err instanceof Error ? err.message : "Checkout failed.");
    },
  });

  const proofMutation = useMutation({
    mutationFn: async () => {
      if (!activeOrder) throw new Error("Missing order");
      const res = await fetch(
        `/api/orders/${encodeURIComponent(activeOrder.reference)}/proof`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ airtelTxId: txProofInput }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save Transaction ID.");
      return data as { order: OrderPublicView };
    },
    onSuccess: () => {
      setFormError(null);
      void orderQuery.refetch();
    },
    onError: (err) => {
      setFormError(err instanceof Error ? err.message : "Could not submit ID.");
    },
  });

  const sandboxConfirmMutation = useMutation({
    mutationFn: async (action: "approve" | "decline") => {
      if (!activeOrder) throw new Error("Missing order");
      const res = await fetch("/api/payments/sandbox/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reference: activeOrder.reference,
          action,
          pin:
            action === "approve"
              ? pinInput.replace(/\D/g, "").slice(0, 4) || "1234"
              : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sandbox confirm failed.");
      return data as { order: OrderPublicView };
    },
    onSuccess: () => {
      void orderQuery.refetch();
    },
  });

  const handleCopy = (key: string, value: string) => {
    void navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleStartCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (bagItems.length === 0) {
      setFormError("Add at least one edition to your bag.");
      return;
    }
    const check = normalizeUgandaAirtelPhone(phone);
    if (!check.ok) {
      setFormError(check.error);
      return;
    }
    checkoutMutation.mutate();
  };

  const handleResetToBag = () => {
    if (currentStatus === "PAID") {
      onClearBag();
    }
    setActiveOrder(null);
    setFormError(null);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Shopping Bag and Airtel Money Checkout"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-ink/45 backdrop-blur-[2px]"
          />

          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-hairline bg-surface shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-hairline px-6 py-4">
              <div>
                <h2 className="font-serif text-2xl leading-none text-ink">
                  {activeOrder ? `Order ${activeOrder.reference}` : "Your Bag"}
                </h2>
                <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
                  {activeOrder
                    ? currentStatus === "PAID"
                      ? "Payment confirmed"
                      : "Airtel Money Uganda"
                    : `${bagItems.length} edition${bagItems.length === 1 ? "" : "s"} selected`}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-hairline p-2 text-stone transition-colors hover:border-ink hover:text-ink"
                aria-label="Close bag"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5">
              {/* STATE 1: Bag + Checkout Form */}
              {!activeOrder && (
                <div className="space-y-5">
                  {bagItems.length === 0 ? (
                    <div className="rounded-sm border border-dashed border-hairline-strong bg-paper px-6 py-12 text-center">
                      <p className="font-serif text-xl text-ink">
                        Your bag is empty
                      </p>
                      <p className="mt-1 text-xs text-stone">
                        Pick any edition from the catalog. Bundle two or more for
                        15% off automatically.
                      </p>
                    </div>
                  ) : (
                    <>
                      {/* Bundle discount banner */}
                      <div
                        className={`rounded-sm border px-3.5 py-2.5 text-xs ${
                          hasBundleDiscount
                            ? "border-verified/30 bg-verified-bg text-verified"
                            : "border-hairline bg-paper text-stone"
                        }`}
                      >
                        {hasBundleDiscount
                          ? `15% bundle discount applied — you save ${formatUgx(discountUgx)}.`
                          : "Add 1 more edition to unlock 15% off your entire order."}
                      </div>

                      {/* Bag line items */}
                      <ul className="divide-y divide-hairline border-y border-hairline">
                        {bagItems.map((item) => (
                          <li
                            key={item.id}
                            className="flex items-start justify-between gap-3 py-3.5"
                          >
                            <div>
                              <span className="font-mono text-[10px] uppercase tracking-wider text-stone">
                                {item.sku} · {item.fileLabel}
                              </span>
                              <p className="text-sm font-medium text-ink">
                                {item.title}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-2.5">
                              <span className="font-mono text-xs font-semibold tabular-nums text-ink">
                                {formatUgx(item.priceUgx)}
                              </span>
                              <button
                                type="button"
                                onClick={() => onRemoveItem(item.id)}
                                className="rounded p-1 text-stone-muted transition-colors hover:text-airtel"
                                aria-label={`Remove ${item.title}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>

                      {/* Clean single-click upsell when 1 item is in bag */}
                      {showUpsell && recommendedBump && (
                        <div className="rounded-sm border border-hairline-strong bg-paper p-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] uppercase tracking-wider text-stone">
                              Pair &amp; Save 15%
                            </span>
                            <span className="font-mono text-[11px] font-medium text-ink">
                              + {formatUgx(recommendedBump.priceUgx)}
                            </span>
                          </div>
                          <p className="mt-1 text-sm font-semibold text-ink">
                            {recommendedBump.title}
                          </p>
                          <p className="mt-0.5 text-xs text-stone">
                            {recommendedBump.tagline}
                          </p>
                          <button
                            type="button"
                            onClick={() => onAddItem(recommendedBump)}
                            className="mt-3 rounded-sm border border-ink bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-ink hover:text-surface"
                          >
                            + Add to order (unlock 15% off)
                          </button>
                        </div>
                      )}

                      {affiliateCode && (
                        <div className="flex items-center justify-between rounded-sm border border-verified/30 bg-verified-bg px-3 py-2 text-xs text-verified">
                          <span>
                            Partner code applied:{" "}
                            <strong className="font-mono">{affiliateCode}</strong>
                          </span>
                          <span className="font-mono text-[10px] uppercase">
                            Active
                          </span>
                        </div>
                      )}

                      {/* Checkout form */}
                      <form onSubmit={handleStartCheckout} className="space-y-4">
                        <div>
                          <label
                            htmlFor="checkout-airtel"
                            className="mb-1.5 flex items-center justify-between text-xs font-semibold text-ink"
                          >
                            <span>Your Airtel Money number</span>
                            <span className="font-mono text-[10px] font-normal text-stone">
                              070 · 074 · 075
                            </span>
                          </label>
                          <input
                            id="checkout-airtel"
                            type="tel"
                            inputMode="tel"
                            placeholder="0755 481 373"
                            value={phone}
                            onChange={(e) => {
                              setPhone(e.target.value);
                              setFormError(null);
                            }}
                            className="h-11 w-full rounded-sm border border-hairline-strong bg-surface px-3.5 font-mono text-sm text-ink placeholder:text-stone-muted focus:border-ink focus:outline-none"
                            required
                          />
                          {phoneValidation?.ok && (
                            <p className="mt-1 flex items-center gap-1 text-[11px] text-verified">
                              <Check className="h-3.5 w-3.5" />
                              Airtel Uganda: {phoneValidation.phone.display}
                            </p>
                          )}
                          {phoneValidation && !phoneValidation.ok && (
                            <p className="mt-1 text-[11px] text-airtel">
                              {phoneValidation.error}
                            </p>
                          )}
                        </div>

                        <div>
                          <label
                            htmlFor="checkout-name"
                            className="mb-1.5 block text-xs font-medium text-stone"
                          >
                            Name for receipt (optional)
                          </label>
                          <input
                            id="checkout-name"
                            type="text"
                            placeholder="e.g. Namukasa Grace"
                            value={customerName}
                            onChange={(e) => setCustomerName(e.target.value)}
                            className="h-10 w-full rounded-sm border border-hairline bg-surface px-3.5 text-sm text-ink placeholder:text-stone-muted focus:border-ink focus:outline-none"
                          />
                        </div>

                        {formError && (
                          <div className="flex items-start gap-2 rounded-sm border border-airtel/30 bg-airtel/10 px-3 py-2.5 text-xs text-airtel">
                            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                            <span>{formError}</span>
                          </div>
                        )}

                        <div className="space-y-1.5 border-t border-hairline pt-4 text-xs">
                          <div className="flex justify-between text-stone">
                            <span>Subtotal</span>
                            <span className="font-mono tabular-nums">
                              {formatUgx(subtotalUgx)}
                            </span>
                          </div>
                          {hasBundleDiscount && (
                            <div className="flex justify-between text-verified">
                              <span>Bundle discount (15%)</span>
                              <span className="font-mono tabular-nums">
                                − {formatUgx(discountUgx)}
                              </span>
                            </div>
                          )}
                          <div className="flex justify-between pt-1.5 text-sm font-semibold text-ink">
                            <span>Total due</span>
                            <span className="font-mono text-base tabular-nums">
                              {formatUgx(totalUgx)}
                            </span>
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={checkoutMutation.isPending}
                          className="flex h-12 w-full items-center justify-center gap-2 rounded-sm bg-airtel text-sm font-semibold text-white transition-colors hover:bg-airtel-dark disabled:opacity-60"
                        >
                          {checkoutMutation.isPending ? (
                            <span>Creating order...</span>
                          ) : (
                            <>
                              <span>Continue to Airtel Money</span>
                              <ArrowRight className="h-4 w-4" />
                            </>
                          )}
                        </button>

                        <p className="text-center text-[11px] text-stone">
                          {paymentMode === "direct_airtel_live"
                            ? `Direct payment to Airtel Money ${formatUgPhoneDisplay(BRAND.merchantNumber)} — zero extra fees.`
                            : "No card or account signup needed. Instant download link upon confirmation."}
                        </p>
                      </form>
                    </>
                  )}
                </div>
              )}

              {/* STATE 2A: Live Direct Airtel Money Instructions (0755 481 373) */}
              {activeOrder &&
                (currentStatus === "AWAITING_PAYMENT" ||
                  currentStatus === "VERIFYING") && (
                  <div className="space-y-5">
                    <div className="rounded-sm border border-hairline-strong bg-paper p-5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-airtel">
                          {currentStatus === "VERIFYING"
                            ? "Verifying Payment"
                            : "Step 1 · Send on Airtel Money"}
                        </span>
                        <span className="font-mono text-[11px] text-stone">
                          {activeOrder.reference}
                        </span>
                      </div>

                      <div className="mt-4 grid grid-cols-1 gap-3 border-t border-hairline pt-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-[11px] text-stone">
                              Send exact amount
                            </div>
                            <div className="font-mono text-xl font-semibold tabular-nums text-ink">
                              {formatUgx(activeOrder.amountUgx)}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy("amount", String(activeOrder.amountUgx))
                            }
                            className="inline-flex items-center gap-1 rounded-sm border border-hairline bg-surface px-2.5 py-1.5 font-mono text-[11px] text-ink hover:border-ink"
                          >
                            {copiedKey === "amount" ? (
                              <Check className="h-3 w-3 text-verified" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            {copiedKey === "amount" ? "Copied" : "Copy"}
                          </button>
                        </div>

                        <div className="flex items-center justify-between border-t border-hairline pt-3">
                          <div>
                            <div className="text-[11px] text-stone">
                              To Airtel Money line ({activeOrder.merchantName})
                            </div>
                            <div className="font-mono text-xl font-semibold tabular-nums text-ink">
                              {formatUgPhoneDisplay(activeOrder.merchantNumber)}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy("number", activeOrder.merchantNumber)
                            }
                            className="inline-flex items-center gap-1 rounded-sm border border-hairline bg-surface px-2.5 py-1.5 font-mono text-[11px] text-ink hover:border-ink"
                          >
                            {copiedKey === "number" ? (
                              <Check className="h-3 w-3 text-verified" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            {copiedKey === "number" ? "Copied" : "Copy"}
                          </button>
                        </div>
                      </div>

                      <a
                        href={buildAirtelTelHref(activeOrder.amountUgx)}
                        className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-sm bg-ink text-xs font-semibold text-paper transition-opacity hover:opacity-90"
                      >
                        <PhoneCall className="h-3.5 w-3.5" />
                        <span>Dial {activeOrder.ussdCode} on Phone</span>
                      </a>
                    </div>

                    {currentStatus === "AWAITING_PAYMENT" ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          proofMutation.mutate();
                        }}
                        className="space-y-3 rounded-sm border border-hairline bg-surface p-4"
                      >
                        <label
                          htmlFor="tx-proof"
                          className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink"
                        >
                          Step 2 · Paste Airtel SMS Transaction ID
                        </label>
                        <input
                          id="tx-proof"
                          type="text"
                          placeholder="e.g. MP261228.1540.A92310"
                          value={txProofInput}
                          onChange={(e) => setTxProofInput(e.target.value)}
                          className="h-11 w-full rounded-sm border border-hairline-strong bg-paper px-3 font-mono text-sm text-ink placeholder:text-stone-muted focus:border-ink focus:outline-none"
                          required
                        />
                        {formError && (
                          <p className="text-xs text-airtel">{formError}</p>
                        )}
                        <button
                          type="submit"
                          disabled={proofMutation.isPending}
                          className="flex h-11 w-full items-center justify-center gap-2 rounded-sm bg-airtel text-xs font-semibold text-white hover:bg-airtel-dark disabled:opacity-60"
                        >
                          {proofMutation.isPending
                            ? "Submitting..."
                            : "Submit & Unlock My Files"}
                        </button>
                      </form>
                    ) : (
                      <div className="rounded-sm border border-verified/30 bg-verified-bg p-4 text-xs text-verified">
                        <div className="flex items-center gap-2 font-semibold">
                          <Clock className="h-4 w-4" />
                          Transaction ID received — checking Airtel line now
                        </div>
                        <p className="mt-1.5 text-verified/90">
                          Submitted ID:{" "}
                          <strong className="font-mono">
                            {orderState?.submittedTxId}
                          </strong>
                          . This screen unlocks automatically the moment it is
                          verified.
                        </p>
                      </div>
                    )}

                    <a
                      href={buildWhatsAppLink(
                        `Hi Soko Press! I just sent ${formatUgx(
                          activeOrder.amountUgx
                        )} via Airtel Money for order ${
                          activeOrder.reference
                        }.${
                          orderState?.submittedTxId || txProofInput
                            ? ` Tx ID: ${orderState?.submittedTxId || txProofInput}.`
                            : ""
                        } Please verify and unlock my download.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-sm border border-hairline-strong bg-surface text-xs font-semibold text-ink transition-colors hover:border-verified hover:text-verified"
                    >
                      <MessageCircle className="h-4 w-4 text-verified" />
                      <span>
                        Confirm Faster on WhatsApp (
                        {formatUgPhoneDisplay(BRAND.merchantNumber)})
                      </span>
                    </a>
                  </div>
                )}

              {/* STATE 2B: Automated STK Push / Sandbox awaiting PIN */}
              {activeOrder && currentStatus === "AWAITING_PIN" && (
                <div className="space-y-5">
                  <div className="rounded-sm border border-hairline-strong bg-paper p-6 text-center">
                    <Smartphone className="mx-auto h-9 w-9 text-airtel" />
                    <h3 className="mt-3 font-serif text-2xl text-ink">
                      Check your Airtel phone
                    </h3>
                    <p className="mt-1.5 text-xs text-stone">
                      Prompt sent for{" "}
                      <strong className="font-mono text-ink">
                        {formatUgx(activeOrder.amountUgx)}
                      </strong>{" "}
                      to{" "}
                      <strong className="font-mono text-ink">
                        {activeOrder.customerPhone}
                      </strong>
                      .
                    </p>
                  </div>

                  {activeOrder.sandboxMode && (
                    <div className="rounded-sm border border-hairline-strong bg-surface p-4">
                      <p className="font-mono text-[10px] uppercase tracking-wider text-stone">
                        Sandbox PIN Prompt
                      </p>
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={pinInput}
                        onChange={(e) =>
                          setPinInput(e.target.value.replace(/\D/g, "").slice(0, 4))
                        }
                        className="mt-2 h-10 w-full rounded-sm border border-hairline-strong bg-paper text-center font-mono text-base tracking-[0.4em] text-ink"
                      />
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => sandboxConfirmMutation.mutate("decline")}
                          className="rounded-sm border border-hairline py-2 text-xs font-semibold text-stone hover:border-ink hover:text-ink"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => sandboxConfirmMutation.mutate("approve")}
                          className="rounded-sm bg-airtel py-2 text-xs font-semibold text-white hover:bg-airtel-dark"
                        >
                          Approve
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* STATE 3: PAID — Multi-file download vault */}
              {activeOrder &&
                currentStatus === "PAID" &&
                orderState?.downloads && (
                  <div className="space-y-5">
                    <div className="rounded-sm border border-verified/30 bg-verified-bg p-5 text-center">
                      <CheckCircle2 className="mx-auto h-9 w-9 text-verified" />
                      <h3 className="mt-2 font-serif text-2xl text-ink">
                        Order Unlocked
                      </h3>
                      <p className="mt-1 text-xs text-verified">
                        {formatUgx(orderState.amountUgx)} verified · Receipt{" "}
                        <span className="font-mono font-semibold">
                          {orderState.reference}
                        </span>
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      {orderState.downloads.map((dl) => (
                        <a
                          key={dl.index}
                          href={dl.url}
                          className="flex items-center justify-between gap-3 rounded-sm border border-ink bg-ink p-4 text-paper transition-opacity hover:opacity-90"
                        >
                          <div className="min-w-0">
                            <div className="font-mono text-[10px] uppercase tracking-wider opacity-75">
                              {dl.sku}
                            </div>
                            <div className="truncate text-sm font-semibold">
                              {dl.title}
                            </div>
                            <div className="truncate font-mono text-[10px] opacity-70">
                              {dl.fileName}
                            </div>
                          </div>
                          <Download className="h-4 w-4 shrink-0" />
                        </a>
                      ))}
                    </div>

                    <div className="flex items-center justify-between rounded-sm border border-hairline bg-paper px-4 py-3 text-xs">
                      <span className="text-stone">Permanent re-download link</span>
                      <a
                        href={`/order/${encodeURIComponent(orderState.reference)}`}
                        className="inline-flex items-center gap-1 font-mono font-semibold text-ink underline"
                      >
                        Open Vault <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>

                    <button
                      type="button"
                      onClick={handleResetToBag}
                      className="w-full rounded-sm border border-hairline py-2.5 text-xs font-medium text-stone hover:border-ink hover:text-ink"
                    >
                      Start a new order
                    </button>
                  </div>
                )}

              {/* STATE 4: FAILED */}
              {activeOrder && currentStatus === "FAILED" && (
                <div className="space-y-4 rounded-sm border border-airtel/30 bg-airtel/10 p-6 text-center">
                  <AlertCircle className="mx-auto h-9 w-9 text-airtel" />
                  <h3 className="font-serif text-2xl text-ink">
                    Payment Not Confirmed
                  </h3>
                  <p className="text-xs text-stone">
                    {orderState?.failureReason ||
                      "No matching payment was confirmed. Try again or message us on WhatsApp."}
                  </p>
                  <button
                    type="button"
                    onClick={handleResetToBag}
                    className="rounded-sm bg-ink px-5 py-2.5 text-xs font-semibold text-paper"
                  >
                    Return to Bag
                  </button>
                </div>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
