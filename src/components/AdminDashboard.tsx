"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Check,
  CheckCircle2,
  Copy,
  Database,
  KeyRound,
  Plus,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { BRAND, formatUgPhoneDisplay, formatUgx } from "@/lib/brand";
import type {
  AdminOverview,
  PaymentProviderMode,
  ProductCategory,
} from "@/lib/schemas";
import { Navbar } from "./Navbar";

type TabKey = "orders" | "products" | "affiliates" | "deploy";

export function AdminDashboard({
  initialPaymentMode,
}: {
  initialPaymentMode: PaymentProviderMode;
}) {
  const [pinInput, setPinInput] = useState("");
  const [activePin, setActivePin] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>("orders");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Add Product form state
  const [prodTitle, setProdTitle] = useState("");
  const [prodTagline, setProdTagline] = useState("");
  const [prodPrice, setProdPrice] = useState("25000");
  const [prodCategory, setProdCategory] =
    useState<ProductCategory>("Sales & Growth");

  // Add Affiliate form state
  const [affCode, setAffCode] = useState("");
  const [affName, setAffName] = useState("");
  const [affPhone, setAffPhone] = useState("");
  const [affPct, setAffPct] = useState("20");

  const overviewQuery = useQuery<AdminOverview>({
    queryKey: ["admin-overview", activePin],
    enabled: Boolean(activePin),
    queryFn: async () => {
      const res = await fetch("/api/admin/overview", {
        headers: { "x-admin-pin": activePin || "" },
        cache: "no-store",
      });
      if (res.status === 401) {
        setActivePin(null);
        setAuthError("Invalid Merchant PIN. Default local PIN is 2560.");
        throw new Error("Unauthorized");
      }
      if (!res.ok) throw new Error("Failed to load overview");
      return res.json();
    },
    refetchInterval: 10_000,
    retry: false,
  });

  const verifyMutation = useMutation({
    mutationFn: async (vars: {
      reference: string;
      action: "approve" | "decline";
    }) => {
      const res = await fetch("/api/admin/orders/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-pin": activePin || "",
        },
        body: JSON.stringify(vars),
      });
      if (!res.ok) throw new Error("Verification action failed");
      return res.json();
    },
    onSuccess: () => {
      void overviewQuery.refetch();
    },
  });

  const createProductMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-pin": activePin || "",
        },
        body: JSON.stringify({
          title: prodTitle,
          tagline: prodTagline,
          description: `${prodTagline} Instant Airtel Money delivery.`,
          category: prodCategory,
          priceUgx: Number(prodPrice),
          fileName: "sp02-whatsapp-catalog-closing-manual.txt",
          fileLabel: "Edition (.txt)",
          pagesOrSize: "Instant download",
          coverStyle: "manual",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create product");
      return data;
    },
    onSuccess: () => {
      setProdTitle("");
      setProdTagline("");
      setProdPrice("25000");
      void overviewQuery.refetch();
    },
  });

  const toggleProductMutation = useMutation({
    mutationFn: async (vars: { productId: string; active: boolean }) => {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-pin": activePin || "",
        },
        body: JSON.stringify({
          action: "toggle",
          productId: vars.productId,
          active: vars.active,
        }),
      });
      if (!res.ok) throw new Error("Failed to toggle product");
      return res.json();
    },
    onSuccess: () => {
      void overviewQuery.refetch();
    },
  });

  const createAffiliateMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/affiliates", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-pin": activePin || "",
        },
        body: JSON.stringify({
          code: affCode,
          creatorName: affName,
          phone: affPhone,
          commissionPercent: Number(affPct),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not add partner");
      return data;
    },
    onSuccess: () => {
      setAffCode("");
      setAffName("");
      setAffPhone("");
      void overviewQuery.refetch();
    },
  });

  const handleCopy = (key: string, value: string) => {
    void navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  if (!activePin) {
    return (
      <div className="min-h-screen bg-paper">
        <Navbar paymentMode={initialPaymentMode} />
        <main className="mx-auto max-w-sm px-4 py-24">
          <div className="rounded-md border border-hairline bg-surface p-8 text-center">
            <h1 className="font-serif text-3xl text-ink">Merchant Desk</h1>
            <p className="mt-1.5 text-xs text-stone">
              Confirm Airtel Money receipts on{" "}
              <span className="font-mono text-ink">
                {formatUgPhoneDisplay(BRAND.merchantNumber)}
              </span>{" "}
              and manage editions.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setAuthError(null);
                setActivePin(pinInput.trim());
              }}
              className="mt-6 space-y-3"
            >
              <input
                type="password"
                inputMode="numeric"
                placeholder="Merchant PIN"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                className="h-11 w-full rounded-sm border border-hairline-strong bg-paper px-3 text-center font-mono text-lg tracking-[0.3em] text-ink focus:border-ink focus:outline-none"
                required
              />
              {authError && <p className="text-xs text-airtel">{authError}</p>}
              <button
                type="submit"
                className="flex h-11 w-full items-center justify-center gap-2 rounded-sm bg-ink text-xs font-semibold text-surface hover:bg-stone"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Unlock Desk
              </button>
            </form>
            <p className="mt-4 font-mono text-[10px] text-stone">
              Default local PIN: 2560 (change ADMIN_PIN before public launch)
            </p>
          </div>
        </main>
      </div>
    );
  }

  const data = overviewQuery.data;
  const pendingQueue =
    data?.orders.filter(
      (o) => o.status === "VERIFYING" || o.status === "AWAITING_PAYMENT"
    ) ?? [];

  return (
    <div className="min-h-screen bg-paper">
      <Navbar paymentMode={data?.paymentMode ?? initialPaymentMode} />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-5">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
              Airtel Money line: {formatUgPhoneDisplay(data?.merchantNumber || BRAND.merchantNumber)}
            </p>
            <h1 className="mt-1 font-serif text-4xl text-ink">Merchant Desk</h1>
          </div>
          <div className="flex items-center gap-2.5">
            {data && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface px-3 py-1.5 font-mono text-[10px] text-stone">
                <Database className="h-3 w-3" />
                {data.dbDriver === "turso" ? "Turso Cloud DB" : "Local SQLite"}
              </span>
            )}
            <button
              type="button"
              onClick={() => void overviewQuery.refetch()}
              className="inline-flex items-center gap-1.5 rounded-sm border border-hairline-strong bg-surface px-3.5 py-1.5 text-xs font-medium text-ink hover:border-ink"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  overviewQuery.isFetching ? "animate-spin" : ""
                }`}
              />
              Refresh
            </button>
          </div>
        </div>

        {data && (
          <>
            {/* Prominent Live Verification Queue */}
            {pendingQueue.length > 0 && (
              <section className="mt-6 rounded-md border border-airtel/40 bg-airtel/10 p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-airtel">
                    Pending Airtel Money Verifications ({pendingQueue.length})
                  </h2>
                  <span className="text-[11px] text-stone">
                    Check your SMS on {formatUgPhoneDisplay(data.merchantNumber)}
                  </span>
                </div>
                <div className="mt-4 space-y-2.5">
                  {pendingQueue.map((ord) => (
                    <div
                      key={ord.id}
                      className="flex flex-col justify-between gap-3 rounded-sm border border-hairline bg-surface p-4 md:flex-row md:items-center"
                    >
                      <div className="space-y-0.5 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-semibold text-ink">
                            {ord.reference}
                          </span>
                          <span className="rounded bg-paper px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink">
                            {ord.status}
                          </span>
                          <span className="font-mono font-semibold text-airtel">
                            {formatUgx(ord.amountUgx)}
                          </span>
                        </div>
                        <div className="text-stone">
                          Buyer: <span className="font-mono text-ink">{ord.customerPhone}</span>{" "}
                          · Items: {ord.items.map((i) => i.sku).join(", ")}
                        </div>
                        {ord.submittedTxId && (
                          <div className="font-mono text-xs font-medium text-verified">
                            Submitted Airtel Tx ID: {ord.submittedTxId}
                          </div>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          disabled={verifyMutation.isPending}
                          onClick={() =>
                            verifyMutation.mutate({
                              reference: ord.reference,
                              action: "decline",
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-sm border border-hairline-strong px-3 py-2 text-xs font-medium text-stone hover:border-airtel hover:text-airtel"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Decline
                        </button>
                        <button
                          type="button"
                          disabled={verifyMutation.isPending}
                          onClick={() =>
                            verifyMutation.mutate({
                              reference: ord.reference,
                              action: "approve",
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-sm bg-verified px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; Unlock
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* KPIs */}
            <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
              <div className="rounded-md border border-hairline bg-surface p-4">
                <p className="text-[11px] text-stone">Gross Sales</p>
                <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-ink">
                  {formatUgx(data.kpis.grossRevenueUgx)}
                </p>
                <p className="mt-1 font-mono text-[10px] text-stone">
                  {data.kpis.paidOrders} paid orders
                </p>
              </div>
              <div className="rounded-md border border-verified/30 bg-verified-bg p-4">
                <p className="text-[11px] text-verified">Est. Net Take-Home</p>
                <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-verified">
                  {formatUgx(data.kpis.netProfitUgx)}
                </p>
                <p className="mt-1 text-[10px] text-verified/80">
                  After excise &amp; affiliates
                </p>
              </div>
              <div className="rounded-md border border-hairline bg-surface p-4">
                <p className="text-[11px] text-stone">Pending Verify</p>
                <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-airtel">
                  {data.kpis.verifyingOrders}
                </p>
                <p className="mt-1 text-[10px] text-stone">Awaiting check</p>
              </div>
              <div className="rounded-md border border-hairline bg-surface p-4">
                <p className="text-[11px] text-stone">Bundle Rate (2+)</p>
                <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-ink">
                  {data.kpis.bundleAttachRate}%
                </p>
                <p className="mt-1 text-[10px] text-stone">15% discount tier</p>
              </div>
              <div className="rounded-md border border-hairline bg-surface p-4">
                <p className="text-[11px] text-stone">Affiliates Owed</p>
                <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-ink">
                  {formatUgx(data.kpis.affiliateOwedUgx)}
                </p>
                <p className="mt-1 font-mono text-[10px] text-stone">
                  0.5% excise: {formatUgx(data.kpis.withdrawalExciseUgx)}
                </p>
              </div>
            </div>

            {/* Navigation tabs */}
            <div className="mt-8 flex flex-wrap gap-2 border-b border-hairline pb-3">
              {(
                [
                  { id: "orders", label: "Orders" },
                  { id: "products", label: "Editions" },
                  { id: "affiliates", label: "Affiliates" },
                  { id: "deploy", label: "Deploy ($0/mo) & APIs" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                    tab === t.id
                      ? "bg-ink text-surface"
                      : "border border-hairline bg-surface text-stone hover:border-ink hover:text-ink"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Orders ledger */}
            {tab === "orders" && (
              <div className="mt-5 overflow-x-auto rounded-md border border-hairline bg-surface">
                <table className="w-full min-w-[740px] text-left text-xs">
                  <thead className="border-b border-hairline bg-paper font-mono text-[10px] uppercase tracking-wider text-stone">
                    <tr>
                      <th className="px-4 py-3">Ref</th>
                      <th className="px-4 py-3">Editions</th>
                      <th className="px-4 py-3">Buyer Phone</th>
                      <th className="px-4 py-3">Airtel Tx ID</th>
                      <th className="px-4 py-3">Total</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Downloads</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {data.orders.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-4 py-10 text-center text-stone"
                        >
                          No orders yet. Place a test order from the storefront to
                          see the live verification queue here.
                        </td>
                      </tr>
                    ) : (
                      data.orders.map((ord) => (
                        <tr key={ord.id} className="hover:bg-paper/60">
                          <td className="px-4 py-3 font-mono font-semibold text-ink">
                            {ord.reference}
                          </td>
                          <td className="px-4 py-3 text-ink">
                            {ord.items.map((i) => i.sku).join(" + ")}
                            {ord.affiliateCode && (
                              <span className="ml-2 font-mono text-[10px] text-verified">
                                via {ord.affiliateCode}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono text-stone">
                            {ord.customerPhone}
                          </td>
                          <td className="px-4 py-3 font-mono text-stone">
                            {ord.submittedTxId || ord.providerTxId || "—"}
                          </td>
                          <td className="px-4 py-3 font-mono font-semibold tabular-nums text-ink">
                            {formatUgx(ord.amountUgx)}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-block rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                                ord.status === "PAID"
                                  ? "bg-verified-bg text-verified"
                                  : ord.status === "FAILED"
                                    ? "bg-airtel/10 text-airtel"
                                    : "bg-paper text-stone border border-hairline"
                              }`}
                            >
                              {ord.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-stone">
                            {ord.downloadCount}/{ord.maxDownloads}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* Editions */}
            {tab === "products" && (
              <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-3">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    createProductMutation.mutate();
                  }}
                  className="space-y-3 rounded-md border border-hairline bg-surface p-5"
                >
                  <h2 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                    <Plus className="h-4 w-4" /> Add New Edition
                  </h2>
                  <input
                    type="text"
                    placeholder="Title"
                    value={prodTitle}
                    onChange={(e) => setProdTitle(e.target.value)}
                    className="h-10 w-full rounded-sm border border-hairline bg-paper px-3 text-xs text-ink"
                    required
                  />
                  <input
                    type="text"
                    placeholder="One-line summary"
                    value={prodTagline}
                    onChange={(e) => setProdTagline(e.target.value)}
                    className="h-10 w-full rounded-sm border border-hairline bg-paper px-3 text-xs text-ink"
                    required
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={1000}
                      value={prodPrice}
                      onChange={(e) => setProdPrice(e.target.value)}
                      className="h-10 w-full rounded-sm border border-hairline bg-paper px-3 font-mono text-xs text-ink"
                      required
                    />
                    <select
                      value={prodCategory}
                      onChange={(e) =>
                        setProdCategory(e.target.value as ProductCategory)
                      }
                      className="h-10 w-full rounded-sm border border-hairline bg-paper px-2 text-xs text-ink"
                    >
                      <option value="Finance & Stock">Finance &amp; Stock</option>
                      <option value="Sales & Growth">Sales &amp; Growth</option>
                      <option value="Creators">Creators</option>
                      <option value="Compliance">Compliance</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-sm bg-ink py-2.5 text-xs font-semibold text-surface hover:bg-stone"
                  >
                    Create Edition
                  </button>
                </form>

                <div className="space-y-2.5 lg:col-span-2">
                  {data.products.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-hairline bg-surface p-4"
                    >
                      <div>
                        <span className="mr-2 font-mono text-[10px] text-stone">
                          {p.sku}
                        </span>
                        <span className="text-sm font-semibold text-ink">
                          {p.title}
                        </span>
                        <div className="mt-0.5 font-mono text-[11px] text-stone">
                          {formatUgx(p.priceUgx)} · {p.salesCount} sold
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          toggleProductMutation.mutate({
                            productId: p.id,
                            active: !p.active,
                          })
                        }
                        className={`rounded-sm border px-3 py-1 font-mono text-[11px] font-medium ${
                          p.active
                            ? "border-verified/40 bg-verified-bg text-verified"
                            : "border-hairline bg-paper text-stone"
                        }`}
                      >
                        {p.active ? "Active" : "Paused"}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Affiliates */}
            {tab === "affiliates" && (
              <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-3">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    createAffiliateMutation.mutate();
                  }}
                  className="space-y-3 rounded-md border border-hairline bg-surface p-5"
                >
                  <h2 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                    <Plus className="h-4 w-4" /> Add Creator Partner
                  </h2>
                  <input
                    type="text"
                    placeholder="CODE (e.g. KAMPALA20)"
                    value={affCode}
                    onChange={(e) => setAffCode(e.target.value.toUpperCase())}
                    className="h-10 w-full rounded-sm border border-hairline bg-paper px-3 font-mono text-xs text-ink"
                    required
                  />
                  <input
                    type="text"
                    placeholder="Creator Name"
                    value={affName}
                    onChange={(e) => setAffName(e.target.value)}
                    className="h-10 w-full rounded-sm border border-hairline bg-paper px-3 text-xs text-ink"
                    required
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="tel"
                      placeholder="Airtel phone"
                      value={affPhone}
                      onChange={(e) => setAffPhone(e.target.value)}
                      className="h-10 w-full rounded-sm border border-hairline bg-paper px-3 font-mono text-xs text-ink"
                      required
                    />
                    <input
                      type="number"
                      min={5}
                      max={50}
                      value={affPct}
                      onChange={(e) => setAffPct(e.target.value)}
                      className="h-10 w-full rounded-sm border border-hairline bg-paper px-3 font-mono text-xs text-ink"
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-sm bg-ink py-2.5 text-xs font-semibold text-surface hover:bg-stone"
                  >
                    Create Partner Link
                  </button>
                </form>

                <div className="space-y-2.5 lg:col-span-2">
                  {data.affiliates.map((aff) => {
                    const shareUrl = `${
                      typeof window !== "undefined" ? window.location.origin : ""
                    }/?ref=${aff.code}`;
                    return (
                      <div
                        key={aff.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-hairline bg-surface p-4"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-semibold text-ink">
                              {aff.code}
                            </span>
                            <span className="text-xs text-stone">
                              {aff.creatorName}
                            </span>
                            <span className="font-mono text-[10px] text-verified">
                              {aff.commissionPercent}%
                            </span>
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-stone">
                            {aff.phone} · {aff.totalOrders} orders · Owed{" "}
                            <strong className="text-ink">
                              {formatUgx(aff.totalEarnedUgx)}
                            </strong>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(aff.id, shareUrl)}
                          className="inline-flex items-center gap-1 rounded-sm border border-hairline-strong px-3 py-1.5 font-mono text-[11px] text-ink hover:border-ink"
                        >
                          {copiedKey === aff.id ? (
                            <>
                              <Check className="h-3 w-3 text-verified" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" /> Copy Link
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Deploy ($0/mo) & Live API upgrade tab */}
            {tab === "deploy" && (
              <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
                <div className="rounded-md border border-hairline bg-surface p-6">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-verified">
                    Active now · $0 fees · $0 hosting
                  </p>
                  <h3 className="mt-1 font-serif text-2xl text-ink">
                    Direct Airtel Money ({formatUgPhoneDisplay(data.merchantNumber)})
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-stone">
                    Buyers dial <code>*185*1*1*0755481373*AMOUNT#</code>, send
                    exact UGX straight to your line, submit the SMS Transaction
                    ID, and you click <strong>Approve &amp; Unlock</strong> above.
                  </p>
                </div>
                <div className="rounded-md border border-hairline bg-surface p-6">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-stone">
                    Upgrade later when volume grows
                  </p>
                  <h3 className="mt-1 font-serif text-2xl text-ink">
                    Automated STK Push Webhooks
                  </h3>
                  <p className="mt-2 text-xs text-stone">
                    Switch <code className="font-mono text-ink">PAYMENT_PROVIDER</code>{" "}
                    to <code>flutterwave</code> or <code>airtel_direct</code> in
                    Vercel Environment Variables.
                  </p>
                  <div className="mt-3 space-y-1.5 font-mono text-[10px] text-stone">
                    <div className="truncate rounded border border-hairline bg-paper px-2.5 py-1.5">
                      Airtel: {data.webhookUrls.airtel}
                    </div>
                    <div className="truncate rounded border border-hairline bg-paper px-2.5 py-1.5">
                      Flutterwave: {data.webhookUrls.flutterwave}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
