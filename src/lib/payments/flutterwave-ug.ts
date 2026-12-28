import type {
  CheckStatusResult,
  InitiateCollectionInput,
  InitiateCollectionResult,
  PaymentProvider,
} from "./types";

export function verifyFlutterwaveWebhook(signatureHeader: string | null): boolean {
  const secretHash = process.env.FLW_WEBHOOK_HASH;
  if (!secretHash || !signatureHeader) return false;
  return signatureHeader === secretHash;
}

/**
 * Flutterwave Uganda Mobile Money (Airtel Money rail).
 * Fastest live approval in Uganda with optional card/MTN fallback.
 */
export const flutterwaveUgProvider: PaymentProvider = {
  mode: "flutterwave",

  // Typical Uganda mobile money aggregator estimate (~2.5% - 2.9%)
  estimateFeeUgx(amountUgx: number): number {
    return Math.round(amountUgx * 0.025);
  },

  async initiateCollection(
    input: InitiateCollectionInput
  ): Promise<InitiateCollectionResult> {
    const secretKey = process.env.FLW_SECRET_KEY;
    if (!secretKey) {
      throw new Error("Missing FLW_SECRET_KEY for Flutterwave Uganda mobile money.");
    }

    const emailSafe = `${input.msisdn}@customers.klavault.ug`;
    const response = await fetch(
      "https://api.flutterwave.com/v3/charges?type=mobile_money_uganda",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${secretKey}`,
        },
        body: JSON.stringify({
          tx_ref: input.reference,
          amount: Math.round(input.amountUgx),
          currency: "UGX",
          network: "AIRTEL",
          email: emailSafe,
          phone_number: input.localPhone,
          fullname: input.customerName || "KLA Vault Buyer",
          order_id: input.reference,
        }),
        cache: "no-store",
      }
    );

    const data = (await response.json().catch(() => ({}))) as {
      status?: string;
      message?: string;
      data?: { id?: number | string; flw_ref?: string; tx_ref?: string };
    };

    if (!response.ok || data.status !== "success") {
      return {
        status: "FAILED",
        providerTxId: null,
        message:
          data.message ||
          `Flutterwave rejected the Airtel Money charge (${response.status}).`,
        gatewayFeeUgx: this.estimateFeeUgx(input.amountUgx),
      };
    }

    return {
      status: "AWAITING_PIN",
      providerTxId: String(data.data?.id ?? data.data?.flw_ref ?? input.reference),
      message: `Airtel Money prompt sent via Flutterwave to ${input.localPhone}. Enter your PIN to approve.`,
      gatewayFeeUgx: this.estimateFeeUgx(input.amountUgx),
    };
  },

  async checkStatus(providerTxId: string): Promise<CheckStatusResult> {
    const secretKey = process.env.FLW_SECRET_KEY;
    if (!secretKey) {
      return { status: "AWAITING_PIN", providerTxId, failureReason: null };
    }

    try {
      const response = await fetch(
        `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(providerTxId)}/verify`,
        {
          method: "GET",
          headers: { Authorization: `Bearer ${secretKey}` },
          cache: "no-store",
        }
      );

      if (!response.ok) {
        return { status: "AWAITING_PIN", providerTxId, failureReason: null };
      }

      const data = (await response.json()) as {
        data?: { status?: string; processor_response?: string };
      };
      const st = (data.data?.status || "").toLowerCase();

      if (st === "successful") {
        return { status: "PAID", providerTxId, failureReason: null };
      }
      if (st === "failed" || st === "cancelled") {
        return {
          status: "FAILED",
          providerTxId,
          failureReason:
            data.data?.processor_response || "Transaction was cancelled or failed.",
        };
      }
      return { status: "AWAITING_PIN", providerTxId, failureReason: null };
    } catch {
      return { status: "AWAITING_PIN", providerTxId, failureReason: null };
    }
  },
};
