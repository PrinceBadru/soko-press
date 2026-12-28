import crypto from "node:crypto";
import type {
  CheckStatusResult,
  InitiateCollectionInput,
  InitiateCollectionResult,
  PaymentProvider,
} from "./types";

/**
 * Built-in local Airtel Money Uganda USSD Push simulator.
 * Lets you test the complete buyer checkout, PIN prompt, affiliate crediting,
 * and instant digital download flow immediately without API credentials.
 */
export const sandboxProvider: PaymentProvider = {
  mode: "sandbox",

  // Simulates ~2% standard mobile money collection fee for realistic net profit math
  estimateFeeUgx(amountUgx: number): number {
    return Math.round(amountUgx * 0.02);
  },

  async initiateCollection(
    input: InitiateCollectionInput
  ): Promise<InitiateCollectionResult> {
    const providerTxId = `AMUG-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    return {
      status: "AWAITING_PIN",
      providerTxId,
      message: `Simulated Airtel Money USSD Push sent to +256 ${input.msisdn}. Confirm with any 4-digit PIN in the prompt.`,
      gatewayFeeUgx: this.estimateFeeUgx(input.amountUgx),
    };
  },

  async checkStatus(providerTxId: string): Promise<CheckStatusResult> {
    return {
      status: "AWAITING_PIN",
      providerTxId,
      failureReason: null,
    };
  },
};
