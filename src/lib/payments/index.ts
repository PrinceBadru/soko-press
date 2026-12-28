import type { PaymentProviderMode } from "@/lib/schemas";
import { airtelUgandaProvider } from "./airtel-uganda";
import { directAirtelLiveProvider } from "./direct-airtel-live";
import { flutterwaveUgProvider } from "./flutterwave-ug";
import { sandboxProvider } from "./sandbox";
import type { PaymentProvider } from "./types";

export function getPaymentMode(): PaymentProviderMode {
  const raw = (process.env.PAYMENT_PROVIDER || "direct_airtel_live")
    .trim()
    .toLowerCase();
  if (raw === "airtel_direct") return "airtel_direct";
  if (raw === "flutterwave") return "flutterwave";
  if (raw === "sandbox") return "sandbox";
  return "direct_airtel_live";
}

export function getPaymentProvider(): PaymentProvider {
  const mode = getPaymentMode();
  if (mode === "airtel_direct") return airtelUgandaProvider;
  if (mode === "flutterwave") return flutterwaveUgProvider;
  if (mode === "sandbox") return sandboxProvider;
  return directAirtelLiveProvider;
}
