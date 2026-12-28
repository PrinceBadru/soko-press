import { BRAND, buildAirtelUssdCode, formatUgPhoneDisplay } from "@/lib/brand";
import type {
  CheckStatusResult,
  InitiateCollectionInput,
  InitiateCollectionResult,
  PaymentProvider,
} from "./types";

/**
 * Live Direct Airtel Money Uganda mode (0% gateway fee).
 * Buyers send exact UGX straight to the merchant's real Airtel Money number
 * (0755481373) via *185# USSD dial or Airtel App, enter their SMS Transaction ID,
 * and the merchant unlocks the order in 1 click from /admin.
 * Works immediately with $0 upfront capital and zero aggregator KYB delays.
 */
export const directAirtelLiveProvider: PaymentProvider = {
  mode: "direct_airtel_live",

  // Zero aggregator markup when collecting directly on your Airtel line
  estimateFeeUgx(): number {
    return 0;
  },

  async initiateCollection(
    input: InitiateCollectionInput
  ): Promise<InitiateCollectionResult> {
    const ussd = buildAirtelUssdCode(input.amountUgx);
    return {
      status: "AWAITING_PAYMENT",
      providerTxId: null,
      message: `Send UGX ${Math.round(input.amountUgx).toLocaleString("en-UG")} to ${formatUgPhoneDisplay(BRAND.merchantNumber)} (${ussd}), then submit your Airtel SMS Transaction ID.`,
      gatewayFeeUgx: 0,
    };
  },

  async checkStatus(providerTxId: string): Promise<CheckStatusResult> {
    return {
      status: "VERIFYING",
      providerTxId: providerTxId || null,
      failureReason: null,
    };
  },
};
