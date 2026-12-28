"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, ShoppingBag, X } from "lucide-react";
import { formatUgx } from "@/lib/brand";
import type { Product } from "@/lib/schemas";
import { ProductCover } from "./ProductCover";

interface ProductModalProps {
  product: Product | null;
  inBag: boolean;
  onClose: () => void;
  onAddToBag: (product: Product) => void;
  onBuyNow: (product: Product) => void;
}

export function ProductModal({
  product,
  inBag,
  onClose,
  onAddToBag,
  onBuyNow,
}: ProductModalProps) {
  return (
    <AnimatePresence>
      {product && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={product.title}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-ink/50 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-md border border-hairline bg-surface shadow-2xl"
          >
            <button
              type="button"
              onClick={onClose}
              className="absolute right-4 top-4 z-20 rounded-full border border-hairline bg-surface p-2 text-stone transition-colors hover:border-ink hover:text-ink"
              aria-label="Close preview"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="grid grid-cols-1 md:grid-cols-12">
              <div className="border-b border-hairline bg-paper p-6 md:col-span-5 md:border-b-0 md:border-r">
                <ProductCover
                  sku={product.sku}
                  title={product.title}
                  category={product.category}
                  coverStyle={product.coverStyle}
                  fileLabel={product.fileLabel}
                />
                <dl className="mt-5 space-y-2.5 border-t border-hairline pt-4 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-stone">Edition SKU</dt>
                    <dd className="font-mono font-medium text-ink">{product.sku}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-stone">Format</dt>
                    <dd className="font-medium text-ink">{product.fileLabel}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-stone">Includes</dt>
                    <dd className="font-medium text-ink">{product.pagesOrSize}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-stone">Delivery</dt>
                    <dd className="font-medium text-verified">
                      Instant link (5 downloads)
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-7">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-stone">
                    {product.category}
                  </p>
                  <h2 className="mt-1.5 font-serif text-3xl leading-tight text-ink">
                    {product.title}
                  </h2>
                  <div className="mt-3 flex items-baseline gap-2.5">
                    <span className="font-mono text-xl font-semibold tabular-nums text-ink">
                      {formatUgx(product.priceUgx)}
                    </span>
                    {product.compareAtUgx && (
                      <span className="font-mono text-sm tabular-nums text-stone-muted line-through">
                        {formatUgx(product.compareAtUgx)}
                      </span>
                    )}
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-stone">
                    {product.description}
                  </p>

                  <div className="mt-6">
                    <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink">
                      What&apos;s inside this edition
                    </h3>
                    <ul className="mt-3 space-y-2">
                      {product.insidePreview.map((line) => (
                        <li
                          key={line}
                          className="flex items-start gap-2.5 text-sm text-ink/90"
                        >
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-verified" />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="mt-8 flex flex-col gap-2.5 border-t border-hairline pt-5 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => onAddToBag(product)}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-sm border border-ink bg-surface px-4 py-3 text-sm font-semibold text-ink transition-colors hover:bg-paper"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    {inBag ? "Already in Bag" : "Add to Bag"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onBuyNow(product)}
                    className="inline-flex flex-1 items-center justify-center rounded-sm bg-airtel px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-airtel-dark"
                  >
                    Buy with Airtel Money
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
