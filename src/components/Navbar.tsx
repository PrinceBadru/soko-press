"use client";

import Link from "next/link";
import { AnimatePresence, motion, useScroll, useSpring } from "framer-motion";
import { Moon, ShoppingBag, Sun } from "lucide-react";
import { BRAND, formatUgPhoneDisplay } from "@/lib/brand";
import type { PaymentProviderMode } from "@/lib/schemas";
import { useTheme } from "./ThemeProvider";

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
  const { theme, mounted, toggleTheme } = useTheme();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 280,
    damping: 32,
    restDelta: 0.001,
  });

  const merchantDisplay = formatUgPhoneDisplay(BRAND.merchantNumber);
  const topNotice =
    paymentMode === "direct_airtel_live"
      ? `Airtel Money ${merchantDisplay} · 15% off automatically when you bundle 2+ editions`
      : paymentMode === "sandbox"
        ? `Local test mode · Switch PAYMENT_PROVIDER=direct_airtel_live for live ${merchantDisplay}`
        : `Instant Airtel Money checkout · 15% off automatically when you bundle 2+ editions`;

  return (
    <header className="sticky top-0 z-40">
      <div className="bg-ink px-4 py-2 text-center font-mono text-[11px] tracking-wide text-paper transition-colors">
        {topNotice}
      </div>
      <div className="relative border-b border-hairline bg-surface/90 backdrop-blur-md transition-colors">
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

          <nav className="flex items-center gap-3 text-sm font-medium text-stone sm:gap-6">
            <Link
              href="/#catalog"
              className="hidden transition-colors hover:text-ink sm:inline"
            >
              Editions
            </Link>
            <Link href="/track" className="hidden transition-colors hover:text-ink md:inline">
              Track Order
            </Link>
            <Link href="/admin" className="transition-colors hover:text-ink">
              Merchant
            </Link>

            {/* Animated Dark / Light Theme Switcher */}
            <button
              type="button"
              onClick={toggleTheme}
              className="relative flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-paper text-ink transition-colors hover:border-ink"
              aria-label={
                mounted && theme === "dark"
                  ? "Switch to light mode"
                  : "Switch to dark mode"
              }
              title={
                mounted && theme === "dark"
                  ? "Switch to light mode"
                  : "Switch to dark mode"
              }
            >
              <AnimatePresence mode="wait" initial={false}>
                {mounted && theme === "dark" ? (
                  <motion.span
                    key="sun"
                    initial={{ rotate: -60, scale: 0.6, opacity: 0 }}
                    animate={{ rotate: 0, scale: 1, opacity: 1 }}
                    exit={{ rotate: 60, scale: 0.6, opacity: 0 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    className="flex items-center justify-center"
                  >
                    <Sun className="h-4 w-4" />
                  </motion.span>
                ) : (
                  <motion.span
                    key="moon"
                    initial={{ rotate: 60, scale: 0.6, opacity: 0 }}
                    animate={{ rotate: 0, scale: 1, opacity: 1 }}
                    exit={{ rotate: -60, scale: 0.6, opacity: 0 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    className="flex items-center justify-center"
                  >
                    <Moon className="h-4 w-4" />
                  </motion.span>
                )}
              </AnimatePresence>
            </button>

            {onOpenBag ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={onOpenBag}
                className="inline-flex items-center gap-2 rounded-full border border-ink bg-ink px-4 py-2 text-xs font-semibold text-paper transition-colors hover:opacity-90"
                aria-label="Open shopping bag"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>Bag</span>
                <motion.span
                  key={bagCount}
                  initial={{ scale: 1.4, opacity: 0.6 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  className="font-mono tabular-nums"
                >
                  ({bagCount})
                </motion.span>
              </motion.button>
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

        {/* GPU scroll progress bar */}
        <motion.div
          style={{ scaleX }}
          className="absolute bottom-0 left-0 right-0 h-[2px] origin-left bg-airtel"
        />
      </div>
    </header>
  );
}
