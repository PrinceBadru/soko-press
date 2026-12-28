"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, MessageCircle, Plus } from "lucide-react";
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

const CATEGORIES: Array<"All" | ProductCategory> = [
  "All",
  "Finance & Stock",
  "Sales & Growth",
  "Creators",
  "Compliance",
];

export function StorefrontClient({
  products,
  paymentMode,
}: StorefrontClientProps) {
  const searchParams = useSearchParams();
  const [selectedCategory, setSelectedCategory] = useState<
    "All" | ProductCategory
  >("All");
  const [bagIds, setBagIds] = useState<string[]>([]);
  const [bagOpen, setBagOpen] = useState(false);
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null);
  const [affiliateCode, setAffiliateCode] = useState("");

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

  const bagItems = useMemo(
    () => products.filter((p) => bagIds.includes(p.id)),
    [products, bagIds]
  );

  const recommendedBump = useMemo(
    () => products.find((p) => p.isBumpOffer) ?? products[0] ?? null,
    [products]
  );

  const filteredProducts = useMemo(() => {
    if (selectedCategory === "All") return products;
    return products.filter((p) => p.category === selectedCategory);
  }, [products, selectedCategory]);

  const heroFeatured = products[0] ?? null;
  const heroSecondary = products[1] ?? null;

  const handleAddToBag = (product: Product) => {
    setBagIds((prev) =>
      prev.includes(product.id) ? prev : [...prev, product.id]
    );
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
    setBagOpen(true);
  };

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <Navbar
        paymentMode={paymentMode}
        bagCount={bagItems.length}
        onOpenBag={() => setBagOpen(true)}
      />

      <main className="flex-1">
        {affiliateCode && (
          <div className="border-b border-verified/20 bg-verified-bg py-2 text-center text-xs text-verified">
            Partner code{" "}
            <strong className="font-mono">{affiliateCode}</strong> applied —
            thank you for supporting a Ugandan creator.
          </div>
        )}

        {/* Editorial Split Hero */}
        <section className="border-b border-hairline bg-surface">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:px-8">
            <div className="lg:col-span-7">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-stone">
                Independent digital press · Kampala, Uganda
              </p>
              <h1 className="mt-4 font-serif text-5xl leading-[1.02] tracking-tight text-ink sm:text-6xl">
                Working manuals &amp; ledgers for{" "}
                <em className="italic">Ugandan</em> businesses.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-stone">
                No fluff, no foreign spreadsheets full of dollars you don&apos;t
                use. Pick an edition, pay directly via Airtel Money Uganda (
                {formatUgPhoneDisplay(BRAND.merchantNumber)}), and unlock your
                files with a permanent order code.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a
                  href="#catalog"
                  className="inline-flex items-center justify-center rounded-sm bg-ink px-6 py-3 text-sm font-semibold text-surface transition-colors hover:bg-stone"
                >
                  Browse 6 Editions
                </a>
                <button
                  type="button"
                  onClick={handleBundleStarter}
                  className="inline-flex items-center justify-center rounded-sm border border-hairline-strong bg-paper px-5 py-3 text-sm font-semibold text-ink transition-colors hover:border-ink"
                >
                  Bundle &amp; Save 15%
                </button>
              </div>

              <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-hairline pt-5 text-xs text-stone">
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
              </div>
            </div>

            {/* Right: Tactile Overlapping Edition Covers */}
            <div className="lg:col-span-5">
              <div className="relative mx-auto max-w-md paper-grid rounded-md border border-hairline p-5">
                {heroFeatured && (
                  <button
                    type="button"
                    onClick={() => setPreviewProduct(heroFeatured)}
                    className="block w-full text-left transition-transform duration-300 hover:-translate-y-0.5"
                  >
                    <ProductCover
                      sku={heroFeatured.sku}
                      title={heroFeatured.title}
                      category={heroFeatured.category}
                      coverStyle={heroFeatured.coverStyle}
                      fileLabel={heroFeatured.fileLabel}
                    />
                  </button>
                )}
                {heroSecondary && (
                  <div className="mt-4 flex items-center justify-between border-t border-hairline pt-4">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-stone">
                        Also popular · {heroSecondary.sku}
                      </span>
                      <p className="text-sm font-semibold text-ink">
                        {heroSecondary.title}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPreviewProduct(heroSecondary)}
                      className="shrink-0 font-mono text-xs font-medium text-ink underline hover:text-airtel"
                    >
                      Preview
                    </button>
                  </div>
                )}
              </div>
            </div>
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

            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((category) => {
                const active = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setSelectedCategory(category)}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? "border-ink bg-ink text-surface"
                        : "border-hairline bg-surface text-stone hover:border-ink hover:text-ink"
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-9 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product) => {
              const inBag = bagIds.includes(product.id);
              return (
                <article
                  key={product.id}
                  className="flex flex-col justify-between"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => setPreviewProduct(product)}
                      className="block w-full text-left transition-transform duration-200 hover:-translate-y-0.5"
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

                    <div className="mt-4 flex items-baseline justify-between gap-3">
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

                    <p className="mt-1.5 text-xs leading-relaxed text-stone">
                      {product.tagline}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center gap-2 border-t border-hairline pt-3.5">
                    <button
                      type="button"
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
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBuyNow(product)}
                      className="flex-1 rounded-sm bg-airtel px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-airtel-dark"
                    >
                      Buy Now
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* How Payment Works (Simple 3-column editorial rule strip) */}
        <section className="border-y border-hairline bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
              <div>
                <span className="font-mono text-[11px] text-stone">01</span>
                <h3 className="mt-1 font-serif text-2xl text-ink">
                  Select &amp; bundle
                </h3>
                <p className="mt-2 text-sm text-stone">
                  Pick a single edition or pair two or more for an automatic 15%
                  discount applied at checkout.
                </p>
              </div>
              <div>
                <span className="font-mono text-[11px] text-stone">02</span>
                <h3 className="mt-1 font-serif text-2xl text-ink">
                  Pay on Airtel Money
                </h3>
                <p className="mt-2 text-sm text-stone">
                  Send exact UGX directly to{" "}
                  <strong className="font-mono text-ink">
                    {formatUgPhoneDisplay(BRAND.merchantNumber)}
                  </strong>{" "}
                  using our 1-tap USSD dial code and submit your SMS ID.
                </p>
              </div>
              <div>
                <span className="font-mono text-[11px] text-stone">03</span>
                <h3 className="mt-1 font-serif text-2xl text-ink">
                  Download anytime
                </h3>
                <p className="mt-2 text-sm text-stone">
                  Once confirmed, your files unlock right on screen and stay
                  accessible anytime via{" "}
                  <Link href="/track" className="text-ink underline">
                    Track Order
                  </Link>
                  .
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Simple Partner Note */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-6 rounded-md border border-hairline-strong bg-surface p-7 sm:p-9 md:flex-row md:items-center">
            <div className="max-w-xl">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
                Creator Partner Program
              </p>
              <h2 className="mt-1 font-serif text-3xl text-ink">
                Share Soko Press &amp; earn 20% every Friday
              </h2>
              <p className="mt-2 text-sm text-stone">
                Get your personal link (<code className="font-mono text-xs text-ink">/?ref=YOURCODE</code>).
                Every confirmed Airtel Money order pays 20% straight back to your
                Airtel line.
              </p>
            </div>
            <a
              href={buildWhatsAppLink(
                "Hi Soko Press! I'd like to get a 20% creator partner code."
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-2 rounded-sm border border-ink bg-ink px-5 py-3 text-xs font-semibold text-surface transition-colors hover:bg-stone"
            >
              <MessageCircle className="h-4 w-4" />
              Request Partner Code
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t border-hairline bg-surface">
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
