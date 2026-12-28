import { Suspense } from "react";
import { StorefrontClient } from "@/components/StorefrontClient";
import { listProducts } from "@/lib/db";
import { getPaymentMode } from "@/lib/payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const products = await listProducts(false);
  const paymentMode = getPaymentMode();

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-paper font-mono text-xs text-stone">
          Loading Soko Press...
        </div>
      }
    >
      <StorefrontClient products={products} paymentMode={paymentMode} />
    </Suspense>
  );
}
