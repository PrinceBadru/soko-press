"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Navbar } from "@/components/Navbar";

export default function TrackOrderPage() {
  const router = useRouter();
  const [reference, setReference] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = reference.trim().toUpperCase();
    if (!clean) return;
    router.push(`/order/${encodeURIComponent(clean)}`);
  };

  return (
    <div className="min-h-screen bg-paper">
      <Navbar paymentMode="direct_airtel_live" />
      <main className="mx-auto max-w-lg px-4 py-20 sm:px-6">
        <div className="rounded-md border border-hairline bg-surface p-8">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
            Re-download Vault
          </p>
          <h1 className="mt-1 font-serif text-4xl text-ink">Track an order</h1>
          <p className="mt-2 text-sm text-stone">
            Enter your order reference code (for example{" "}
            <span className="font-mono text-ink">SP-A1B2C3</span>) to check
            verification status or download your purchased editions again.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-3">
            <input
              type="text"
              placeholder="SP-XXXXXX"
              value={reference}
              onChange={(e) => setReference(e.target.value.toUpperCase())}
              className="h-12 w-full rounded-sm border border-hairline-strong bg-paper px-4 font-mono text-base uppercase tracking-widest text-ink placeholder:text-stone-muted focus:border-ink focus:outline-none"
              required
            />
            <button
              type="submit"
              className="flex h-11 w-full items-center justify-center gap-2 rounded-sm bg-ink text-sm font-semibold text-surface transition-colors hover:bg-stone"
            >
              <span>Open Order Vault</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
