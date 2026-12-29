"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  MessageCircle,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  X,
} from "lucide-react";
import {
  BRAND,
  buildWhatsAppLink,
  formatUgPhoneDisplay,
  formatUgx,
} from "@/lib/brand";
import type {
  PaymentProviderMode,
  Product,
  ProductCategory,
} from "@/lib/schemas";
import { CheckoutDrawer } from "./CheckoutDrawer";
import { Navbar } from "./Navbar";
import { ProductCover } from "./ProductCover";
import { ProductModal } from "./ProductModal";

interface StorefrontClientProps {
  products: Product[];
  paymentMode: PaymentProviderMode;
}

type SortOption = "featured" | "popular" | "price_asc" | "price_desc";

const CATEGORIES: Array<"All" | ProductCategory> = [
  "All",
  "Finance & Stock",
  "Sales & Growth",
  "Creators",
  "Compliance",
];

const FAQ_ITEMS = [
  {
    q: "How fast do I get my files after paying on Airtel Money?",
    a: `Once you dial *185*1*1*${BRAND.merchantNumber}*AMOUNT# and submit your SMS Transaction ID (or message us on WhatsApp), your order unlocks right on screen and on your permanent Track Order link as soon as it is confirmed—typically within minutes during business hours.`,
  },
  {
    q: "Can I open the ledgers and manuals on my phone?",
    a: "Yes. Every spreadsheet (.csv) opens cleanly in Google Sheets or Excel on Android/iPhone, and every manual (.txt) is formatted to read cleanly right inside your phone's browser or notes app.",
  },
  {
    q: "What if I lose the download link later?",
    a: "Visit the Track Order page anytime and enter your order reference (e.g. SP-A1B2C3). Each paid order includes up to 5 re-downloads, and you can message us on WhatsApp if you ever need a reset.",
  },
  {
    q: "How does the 15% bundle discount work?",
    a: "Add any two or more editions to your bag. The 15% discount applies automatically before you pay—no coupon code required.",
  },
];

const EASE_SNAPPY = [0.16, 1, 0.3, 1] as const;

export function StorefrontClient({
  products,
  paymentMode,
}: StorefrontClientProps) {
  const searchParams = useSearchParams();
  const [selectedCategory, setSelectedCategory] = useState<
    "All" | ProductCategory
  >("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("featured");
  const [bagIds, setBagIds] = useState<string[]>([]);
  const [bagOpen, setBagOpen] = useState(false);
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null);
  const [affiliateCode, setAffiliateCode] = useState("");
  const [heroIndex, setHeroIndex] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [toast, setToast] = useState<{ id: number; message: string } | null>(
    null
  );
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    const id = Date.now();
    setToast({ id, message });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const ref = searchParams.get("ref");
    if (ref) {
      const clean = ref.trim().toUpperCase();
      setAffiliateCode(clean);
      try {
        window.localStorage.setItem("soko_press_ref", clean);
      } catch {
        // ignore storage errors
      }
      return;
    }
    try {
      const saved = window.localStorage.getItem("soko_press_ref");
      if (saved) setAffiliateCode(saved);
    } catch {
      // ignore storage errors
    }
  }, [searchParams]);

  const deckProducts = useMemo(() => {
    const featured = products.filter((p) => p.isFeatured);
    return featured.length > 0 ? featured : products.slice(0, 3);
  }, [products]);

  const activeDeckProduct =
    deckProducts[heroIndex % Math.max(1, deckProducts.length)] ?? null;

  const bagItems = useMemo(
    () => products.filter((p) => bagIds.includes(p.id)),
    [products, bagIds]
  );

  const bagSubtotalUgx = useMemo(
    () => bagItems.reduce((sum, p) => sum + p.priceUgx, 0),
    [bagItems]
  );
  const bagHasDiscount = bagItems.length >= 2;
  const bagDiscountUgx = bagHasDiscount
    ? Math.round(bagSubtotalUgx * BRAND.bundleDiscountRate)
    : 0;
  const bagTotalUgx = Math.max(0, bagSubtotalUgx - bagDiscountUgx);

  const recommendedBump = useMemo(
    () => products.find((p) => p.isBumpOffer) ?? products[0] ?? null,
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategory !== "All" && p.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.tagline.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    if (sortBy === "popular") {
      sorted.sort((a, b) => b.salesCount - a.salesCount);
    } else if (sortBy === "price_asc") {
      sorted.sort((a, b) => a.priceUgx - b.priceUgx);
    } else if (sortBy === "price_desc") {
      sorted.sort((a, b) => b.priceUgx - a.priceUgx);
    } else {
      sorted.sort((a, b) => a.sku.localeCompare(b.sku));
    }
    return sorted;
  }, [products, selectedCategory, searchQuery, sortBy]);

  const handleAddToBag = (product: Product) => {
    setBagIds((prev) => {
      if (prev.includes(product.id)) {
        showToast(`${product.sku} is already in your bag`);
        return prev;
      }
      const next = [...prev, product.id];
      if (next.length === 2) {
        showToast(`15% bundle discount unlocked!`);
      } else {
        showToast(`Added ${product.sku} to bag`);
      }
      return next;
    });
  };

  const handleBuyNow = (product: Product) => {
    setBagIds((prev) =>
      prev.includes(product.id) ? prev : [...prev, product.id]
    );
    setPreviewProduct(null);
    setBagOpen(true);
  };

  const handleBundleStarter = () => {
    const ids = [products[0]?.id, products[3]?.id].filter(Boolean) as string[];
    setBagIds(ids);
    showToast("Starter bundle added — 15% off applied");
    setBagOpen(true);
  };

  const stepDeck = (delta: number) => {
    if (deckProducts.length === 0) return;
    setHeroIndex((i) => (i + delta + deckProducts.length) % deckProducts.length);
  };

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink transition-colors">
      <Navbar
        paymentMode={paymentMode}
        bagCount={bagItems.length}
        onOpenBag={() => setBagOpen(true)}
      />

      <main className="flex-1 pb-20">
        {affiliateCode && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="border-b border-verified/20 bg-verified-bg py-2 text-center text-xs text-verified"
          >
            Partner code{" "}
            <strong className="font-mono">{affiliateCode}</strong> applied —
            thank you for supporting a Ugandan creator.
          </motion.div>
        )}

        {/* Choreographed Editorial Split Hero */}
        <section className="border-b border-hairline bg-surface transition-colors">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, ease: EASE_SNAPPY }}
              className="lg:col-span-7"
            >
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.05, ease: EASE_SNAPPY }}
                className="font-mono text-[11px] uppercase tracking-[0.18em] text-stone"
              >
                Independent digital press · Kampala, Uganda
              </motion.p>
              <motion.h1
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.11, ease: EASE_SNAPPY }}
                className="mt-4 font-serif text-5xl leading-[1.02] tracking-tight text-ink sm:text-6xl"
              >
                Working manuals &amp; ledgers for{" "}
                <em className="italic">Ugandan</em> businesses.
              </motion.h1>
              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.48, delay: 0.17, ease: EASE_SNAPPY }}
                className="mt-5 max-w-xl text-base leading-relaxed text-stone"
              >
                No fluff, no foreign spreadsheets full of dollars you don&apos;t
                use. Pick an edition, pay directly via Airtel Money Uganda (
                {formatUgPhoneDisplay(BRAND.merchantNumber)}), and unlock your
                files with a permanent order code.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.44, delay: 0.23, ease: EASE_SNAPPY }}
                className="mt-8 flex flex-wrap items-center gap-3"
              >
                <a
                  href="#catalog"
                  className="inline-flex items-center justify-center rounded-sm bg-ink px-6 py-3 text-sm font-semibold text-paper transition-transform hover:opacity-90 active:scale-[0.98]"
                >
                  Browse {products.length} Editions
                </a>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={handleBundleStarter}
                  className="inline-flex items-center justify-center gap-1.5 rounded-sm border border-hairline-strong bg-paper px-5 py-3 text-sm font-semibold text-ink transition-colors hover:border-ink"
                >
                  <Sparkles className="h-3.5 w-3.5 text-airtel" />
                  Bundle &amp; Save 15%
                </motion.button>
              </motion.div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.45, delay: 0.3 }}
                className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-hairline pt-5 text-xs text-stone"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-verified" />
                  Airtel Money UGX
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-verified" />
                  Zero signup required
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-verified" />
                  5 re-downloads per order
                </span>
              </motion.div>
            </motion.div>

            {/* Right: Interactive Featured Edition Deck */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.14, ease: EASE_SNAPPY }}
              className="lg:col-span-5"
            >
              <div className="paper-grid relative mx-auto max-w-md rounded-md border border-hairline p-5">
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
                    Featured Edition{" "}
                    {String((heroIndex % deckProducts.length) + 1).padStart(
                      2,
                      "0"
                    )}{" "}
                    / {String(deckProducts.length).padStart(2, "0")}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => stepDeck(-1)}
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-hairline bg-surface text-ink transition-colors hover:border-ink"
                      aria-label="Previous featured edition"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => stepDeck(1)}
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-hairline bg-surface text-ink transition-colors hover:border-ink"
                      aria-label="Next featured edition"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <AnimatePresence mode="wait">
                  {activeDeckProduct && (
                    <motion.div
                      key={activeDeckProduct.id}
                      initial={{ opacity: 0, x: 18 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -18 }}
                      transition={{ duration: 0.28, ease: EASE_SNAPPY }}
                    >
                      <button
                        type="button"
                        onClick={() => setPreviewProduct(activeDeckProduct)}
                        className="group block w-full text-left"
                      >
                        <ProductCover
                          sku={activeDeckProduct.sku}
                          title={activeDeckProduct.title}
                          category={activeDeckProduct.category}
                          coverStyle={activeDeckProduct.coverStyle}
                          fileLabel={activeDeckProduct.fileLabel}
                        />
                      </button>

                      <div className="mt-4 flex items-center justify-between gap-3 border-t border-hairline pt-4">
                        <div className="min-w-0">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-stone">
                            {formatUgx(activeDeckProduct.priceUgx)} ·{" "}
                            {activeDeckProduct.salesCount} sold
                          </span>
                          <p className="truncate text-sm font-semibold text-ink">
                            {activeDeckProduct.title}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleBuyNow(activeDeckProduct)}
                          className="shrink-0 rounded-sm bg-airtel px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-airtel-dark"
                        >
                          Buy Now
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Deck indicator dots */}
                <div className="mt-4 flex justify-center gap-1.5">
                  {deckProducts.map((p, idx) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setHeroIndex(idx)}
                      aria-label={`View ${p.title}`}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        idx === heroIndex % deckProducts.length
                          ? "w-6 bg-ink"
                          : "w-1.5 bg-hairline-strong hover:bg-stone"
                      }`}
                    />
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Main E-Commerce Catalog */}
        <section
          id="catalog"
          className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8"
        >
          <div className="flex flex-col justify-between gap-5 border-b border-hairline pb-5 md:flex-row md:items-end">
            <div>
              <h2 className="font-serif text-3xl text-ink sm:text-4xl">
                Current Editions
              </h2>
              <p className="mt-1 text-sm text-stone">
                Preview what&apos;s inside any edition before adding it to your bag.
              </p>
            </div>

            {/* Animated category tabs with Framer Motion layoutId */}
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((category) => {
                const active = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setSelectedCategory(category)}
                    className={`relative rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? "border-ink text-paper"
                        : "border-hairline bg-surface text-stone hover:border-ink hover:text-ink"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="sokoCategoryPill"
                        transition={{ duration: 0.28, ease: EASE_SNAPPY }}
                        className="absolute inset-0 rounded-full bg-ink"
                      />
                    )}
                    <span className="relative z-10">{category}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Search & Sort Toolbar */}
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-muted" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by title, SKU (SP-01), or topic..."
                className="h-10 w-full rounded-sm border border-hairline bg-surface pl-9 pr-9 text-xs text-ink placeholder:text-stone-muted focus:border-ink focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-stone-muted hover:text-ink"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <span className="font-mono text-[11px] text-stone">
                Showing {filteredProducts.length} of {products.length}
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort editions"
                className="h-10 rounded-sm border border-hairline bg-surface px-3 text-xs font-medium text-ink focus:border-ink focus:outline-none"
              >
                <option value="featured">Sort: Featured (SKU)</option>
                <option value="popular">Sort: Most Popular</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="mt-10 rounded-md border border-dashed border-hairline-strong bg-surface px-6 py-14 text-center">
              <p className="font-serif text-2xl text-ink">No matching editions</p>
              <p className="mt-1 text-xs text-stone">
                Try another search term or switch back to all categories.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedCategory("All");
                }}
                className="mt-4 rounded-sm border border-ink px-4 py-2 text-xs font-semibold text-ink hover:bg-ink hover:text-paper"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <motion.div
              layout
              className="mt-8 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3"
            >
              <AnimatePresence mode="popLayout">
                {filteredProducts.map((product, index) => {
                  const inBag = bagIds.includes(product.id);
                  return (
                    <motion.article
                      layout
                      key={product.id}
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      whileHover={{ y: -4 }}
                      transition={{
                        duration: 0.34,
                        delay: Math.min(index * 0.04, 0.2),
                        ease: EASE_SNAPPY,
                      }}
                      className="group flex flex-col justify-between rounded-md border border-transparent p-1 transition-colors hover:border-hairline hover:bg-surface/60"
                    >
                      <div>
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setPreviewProduct(product)}
                            className="block w-full text-left"
                          >
                            <ProductCover
                              sku={product.sku}
                              title={product.title}
                              category={product.category}
                              coverStyle={product.coverStyle}
                              fileLabel={product.fileLabel}
                              compact
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewProduct(product)}
                            className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full border border-hairline bg-surface/95 px-2.5 py-1 font-mono text-[10px] font-medium text-ink opacity-90 shadow-sm backdrop-blur-sm transition-all hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                          >
                            <Eye className="h-3 w-3" /> Preview
                          </button>
                        </div>

                        <div className="mt-4 flex items-baseline justify-between gap-3 px-1">
                          <h3 className="text-base font-semibold leading-snug text-ink">
                            <button
                              type="button"
                              onClick={() => setPreviewProduct(product)}
                              className="text-left hover:underline"
                            >
                              {product.title}
                            </button>
                          </h3>
                          <span className="shrink-0 font-mono text-sm font-semibold tabular-nums text-ink">
                            {formatUgx(product.priceUgx)}
                          </span>
                        </div>

                        <p className="mt-1.5 px-1 text-xs leading-relaxed text-stone">
                          {product.tagline}
                        </p>

                        <div className="mt-2 flex items-center gap-2 px-1 font-mono text-[10px] text-stone-muted">
                          <span>{product.pagesOrSize}</span>
                          <span>·</span>
                          <span>{product.salesCount} sold</span>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center gap-2 border-t border-hairline px-1 pt-3.5">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          onClick={() => handleAddToBag(product)}
                          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-sm border px-3 py-2 text-xs font-semibold transition-colors ${
                            inBag
                              ? "border-verified/40 bg-verified-bg text-verified"
                              : "border-hairline-strong bg-surface text-ink hover:border-ink"
                          }`}
                        >
                          {inBag ? (
                            <>
                              <Check className="h-3.5 w-3.5" /> In Bag
                            </>
                          ) : (
                            <>
                              <Plus className="h-3.5 w-3.5" /> Add to Bag
                            </>
                          )}
                        </motion.button>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          onClick={() => handleBuyNow(product)}
                          className="flex-1 rounded-sm bg-airtel px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-airtel-dark"
                        >
                          Buy Now
                        </motion.button>
                      </div>
                    </motion.article>
                  );
                })}
              </AnimatePresence>
            </motion.div>
          )}
        </section>

        {/* How Payment Works */}
        <section className="border-y border-hairline bg-surface transition-colors">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
              {[
                {
                  num: "01",
                  title: "Select & bundle",
                  body: "Pick a single edition or pair two or more for an automatic 15% discount applied at checkout.",
                },
                {
                  num: "02",
                  title: "Pay on Airtel Money",
                  body: `Send exact UGX directly to ${formatUgPhoneDisplay(BRAND.merchantNumber)} using our 1-tap USSD dial code and submit your SMS ID.`,
                },
                {
                  num: "03",
                  title: "Download anytime",
                  body: "Once confirmed, your files unlock right on screen and stay accessible anytime via Track Order.",
                },
              ].map((step, i) => (
                <motion.div
                  key={step.num}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{
                    duration: 0.4,
                    delay: i * 0.08,
                    ease: EASE_SNAPPY,
                  }}
                >
                  <span className="font-mono text-[11px] text-stone">
                    {step.num}
                  </span>
                  <h3 className="mt-1 font-serif text-2xl text-ink">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm text-stone">{step.body}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive FAQ Accordion */}
        <section className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
              Quick Answers
            </p>
            <h2 className="mt-1 font-serif text-3xl text-ink sm:text-4xl">
              Before you order
            </h2>
          </div>

          <div className="mt-8 divide-y divide-hairline border-y border-hairline">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 py-4 text-left"
                    aria-expanded={isOpen}
                  >
                    <span className="text-sm font-semibold text-ink">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-stone transition-transform duration-200 ${
                        isOpen ? "rotate-180 text-ink" : ""
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.24, ease: EASE_SNAPPY }}
                        className="overflow-hidden"
                      >
                        <p className="pb-4 text-sm leading-relaxed text-stone">
                          {item.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </section>

        {/* Partner CTA */}
        <section className="mx-auto max-w-6xl px-4 pb-8 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.45, ease: EASE_SNAPPY }}
            className="flex flex-col items-start justify-between gap-6 rounded-md border border-hairline-strong bg-surface p-7 sm:p-9 md:flex-row md:items-center"
          >
            <div className="max-w-xl">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
                Creator Partner Program
              </p>
              <h2 className="mt-1 font-serif text-3xl text-ink">
                Share Soko Press &amp; earn 20% every Friday
              </h2>
              <p className="mt-2 text-sm text-stone">
                Get your personal link (
                <code className="font-mono text-xs text-ink">
                  /?ref=YOURCODE
                </code>
                ). Every confirmed Airtel Money order pays 20% straight back to
                your Airtel line.
              </p>
            </div>
            <a
              href={buildWhatsAppLink(
                "Hi Soko Press! I'd like to get a 20% creator partner code."
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-2 rounded-sm border border-ink bg-ink px-5 py-3 text-xs font-semibold text-paper transition-opacity hover:opacity-90"
            >
              <MessageCircle className="h-4 w-4" />
              Request Partner Code
            </a>
          </motion.div>
        </section>
      </main>

      <footer className="border-t border-hairline bg-surface transition-colors">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 text-xs text-stone sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <span className="font-serif text-lg text-ink">Soko Press</span>
            <span className="ml-3">
              Kampala, Uganda · Airtel Money{" "}
              {formatUgPhoneDisplay(BRAND.merchantNumber)}
            </span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/track" className="hover:text-ink">
              Track Order
            </Link>
            <Link href="/admin" className="hover:text-ink">
              Merchant Login
            </Link>
            <a
              href={buildWhatsAppLink(
                "Hi Soko Press! I need help with an order."
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-ink"
            >
              WhatsApp Support
            </a>
          </div>
        </div>
      </footer>

      {/* Floating Bottom Bag Bar when items are in bag & drawer is closed */}
      <AnimatePresence>
        {bagItems.length > 0 && !bagOpen && (
          <motion.div
            initial={{ y: 90, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 90, opacity: 0 }}
            transition={{ duration: 0.28, ease: EASE_SNAPPY }}
            className="fixed bottom-4 left-1/2 z-30 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2"
          >
            <button
              type="button"
              onClick={() => setBagOpen(true)}
              className="flex w-full items-center justify-between gap-4 rounded-full border border-hairline-strong bg-ink px-5 py-3 text-paper shadow-xl transition-transform hover:scale-[1.01] active:scale-[0.99]"
            >
              <div className="flex items-center gap-3 text-left">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-airtel text-white">
                  <ShoppingBag className="h-4 w-4" />
                </div>
                <div>
                  <div className="font-mono text-xs font-semibold tabular-nums">
                    {bagItems.length} edition{bagItems.length === 1 ? "" : "s"} ·{" "}
                    {formatUgx(bagTotalUgx)}
                  </div>
                  <div className="text-[10px] opacity-80">
                    {bagHasDiscount
                      ? `15% off saved you ${formatUgx(bagDiscountUgx)}`
                      : "Add 1 more to unlock 15% off"}
                  </div>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-paper px-3.5 py-1.5 text-xs font-semibold text-ink">
                Checkout <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Subtle Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 16, x: -8 }}
            animate={{ opacity: 1, y: 0, x: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.22, ease: EASE_SNAPPY }}
            className="fixed bottom-20 left-4 z-40 rounded-sm border border-hairline-strong bg-surface px-4 py-2.5 text-xs font-medium text-ink shadow-lg sm:bottom-5"
          >
            <span className="inline-flex items-center gap-2">
              <Check className="h-3.5 w-3.5 text-verified" />
              {toast.message}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      <ProductModal
        product={previewProduct}
        inBag={previewProduct ? bagIds.includes(previewProduct.id) : false}
        onClose={() => setPreviewProduct(null)}
        onAddToBag={(p) => {
          handleAddToBag(p);
          setPreviewProduct(null);
        }}
        onBuyNow={handleBuyNow}
      />

      <CheckoutDrawer
        isOpen={bagOpen}
        bagItems={bagItems}
        recommendedBump={recommendedBump}
        affiliateCode={affiliateCode}
        paymentMode={paymentMode}
        onClose={() => setBagOpen(false)}
        onRemoveItem={(id) =>
          setBagIds((prev) => prev.filter((existing) => existing !== id))
        }
        onAddItem={handleAddToBag}
        onClearBag={() => setBagIds([])}
      />
    </div>
  );
}
