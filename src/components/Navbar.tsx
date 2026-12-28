"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { BRAND, formatUgPhoneDisplay } from "@/lib/brand";
import type { PaymentProviderMode } from "@/lib/schemas";

interface NavbarProps {
  paymentMode: PaymentProviderMode;
  bagCount?: number;
  onOpenBag?: () => void;
}

export function Navbar({
  paymentMode,
  bagCount = 0,
  onOpenBag,
}: NavbarProps) {
  const merchantDisplay = formatUgPhoneDisplay(BRAND.merchantNumber);
  const topNotice =
    paymentMode === "direct_airtel_live"
      ? `Airtel Money ${merchantDisplay} · 15% off automatically when you bundle 2+ editions`
      : paymentMode === "sandbox"
        ? `Local test mode · Switch PAYMENT_PROVIDER=direct_airtel_live for live ${merchantDisplay}`
        : `Instant Airtel Money checkout · 15% off automatically when you bundle 2+ editions`;

  return (
    <header className="sticky top-0 z-40">
      <div className="bg-ink px-4 py-2 text-center font-mono text-[11px] tracking-wide text-paper">
        {topNotice}
      </div>
      <div className="border-b border-hairline bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="flex items-baseline gap-2 text-ink transition-opacity hover:opacity-80"
          >
            <span className="font-serif text-2xl tracking-tight sm:text-[26px]">
              Soko Press
            </span>
            <span className="hidden font-mono text-[10px] uppercase tracking-[0.16em] text-stone sm:inline">
              Kampala
            </span>
          </Link>

          <nav className="flex items-center gap-5 text-sm font-medium text-stone sm:gap-7">
            <Link
              href="/#catalog"
              className="hidden transition-colors hover:text-ink sm:inline"
            >
              Editions
            </Link>
            <Link
              href="/track"
              className="transition-colors hover:text-ink"
            >
              Track Order
            </Link>
            <Link
              href="/admin"
              className="transition-colors hover:text-ink"
            >
              Merchant
            </Link>

            {onOpenBag ? (
              <button
                type="button"
                onClick={onOpenBag}
                className="inline-flex items-center gap-2 rounded-full border border-ink bg-ink px-4 py-2 text-xs font-semibold text-surface transition-colors hover:bg-stone"
                aria-label="Open shopping bag"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>Bag</span>
                <span className="font-mono tabular-nums">({bagCount})</span>
              </button>
            ) : (
              <Link
                href="/#catalog"
                className="inline-flex items-center gap-2 rounded-full border border-hairline-strong bg-paper px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-ink"
              >
                Browse
              </Link>
            )}
          </nav>
        </div>
      </div>
    </header>
  );
}
