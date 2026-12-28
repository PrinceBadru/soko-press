import crypto from "node:crypto";
import type {
  CheckStatusResult,
  InitiateCollectionInput,
  InitiateCollectionResult,
  PaymentProvider,
} from "./types";

interface CachedToken {
  accessToken: string;
  expiresAtMs: number;
}

let cachedToken: CachedToken | null = null;

function getAirtelBaseUrl(): string {
  const env = (process.env.AIRTEL_ENV || "sandbox").toLowerCase();
  return env === "production"
    ? "https://openapi.airtel.africa"
    : "https://openapiuat.airtel.africa";
}

async function getAccessToken(): Promise<string> {
  const now = Date.now();
  if (cachedToken && cachedToken.expiresAtMs > now + 30_000) {
    return cachedToken.accessToken;
  }

  const clientId = process.env.AIRTEL_CLIENT_ID;
  const clientSecret = process.env.AIRTEL_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error(
      "Missing AIRTEL_CLIENT_ID or AIRTEL_CLIENT_SECRET for direct Airtel Money Uganda API."
    );
  }

  const response = await fetch(`${getAirtelBaseUrl()}/auth/oauth2/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "*/*",
    },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "client_credentials",
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Airtel OAuth2 failed (${response.status}): ${errText}`);
  }

  const data = (await response.json()) as {
    access_token?: string;
    expires_in?: number | string;
  };
  if (!data.access_token) {
    throw new Error("Airtel OAuth2 response did not include access_token");
  }

  const ttlSeconds = Number(data.expires_in ?? 3600);
  cachedToken = {
    accessToken: data.access_token,
    expiresAtMs: now + Math.max(60, ttlSeconds - 60) * 1000,
  };
  return data.access_token;
}

/**
 * Direct Airtel Money Uganda Open API (Collections USSD Push).
 * Docs: https://developers.airtel.africa
 */
export const airtelUgandaProvider: PaymentProvider = {
  mode: "airtel_direct",

  // Direct merchant tariff estimate (~1% collection fee baseline)
  estimateFeeUgx(amountUgx: number): number {
    return Math.round(amountUgx * 0.01);
  },

  async initiateCollection(
    input: InitiateCollectionInput
  ): Promise<InitiateCollectionResult> {
    const token = await getAccessToken();
    const txId = `${input.reference.replace(/[^A-Z0-9]/gi, "")}${crypto
      .randomBytes(3)
      .toString("hex")}`.slice(0, 28);

    const payload = {
      reference: input.description.slice(0, 48),
      subscriber: {
        country: "UG",
        currency: "UGX",
        msisdn: input.msisdn,
      },
      transaction: {
        amount: Math.round(input.amountUgx),
        country: "UG",
        currency: "UGX",
        id: txId,
      },
    };

    const response = await fetch(`${getAirtelBaseUrl()}/merchant/v1/payments/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "*/*",
        Authorization: `Bearer ${token}`,
        "X-Country": "UG",
        "X-Currency": "UGX",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });

    const data = (await response.json().catch(() => ({}))) as {
      data?: { transaction?: { id?: string; status?: string } };
      status?: { success?: boolean; message?: string; code?: string };
    };

    if (!response.ok || data.status?.success === false) {
      return {
        status: "FAILED",
        providerTxId: txId,
        message:
          data.status?.message ||
          `Airtel Money Uganda rejected the request (${response.status}).`,
        gatewayFeeUgx: this.estimateFeeUgx(input.amountUgx),
      };
    }

    return {
      status: "AWAITING_PIN",
      providerTxId: data.data?.transaction?.id || txId,
      message: `Airtel Money USSD Push sent to +256 ${input.msisdn}. Enter your PIN on your phone.`,
      gatewayFeeUgx: this.estimateFeeUgx(input.amountUgx),
    };
  },

  async checkStatus(providerTxId: string): Promise<CheckStatusResult> {
    try {
      const token = await getAccessToken();
      const response = await fetch(
        `${getAirtelBaseUrl()}/standard/v1/payments/${encodeURIComponent(providerTxId)}`,
        {
          method: "GET",
          headers: {
            Accept: "*/*",
            Authorization: `Bearer ${token}`,
            "X-Country": "UG",
            "X-Currency": "UGX",
          },
          cache: "no-store",
        }
      );

      if (!response.ok) {
        return { status: "AWAITING_PIN", providerTxId, failureReason: null };
      }

      const data = (await response.json()) as {
        data?: { transaction?: { status?: string; message?: string } };
      };
      const txStatus = (data.data?.transaction?.status || "").toUpperCase();

      if (txStatus === "TS") {
        return { status: "PAID", providerTxId, failureReason: null };
      }
      if (txStatus === "TF" || txStatus === "TE") {
        return {
          status: "FAILED",
          providerTxId,
          failureReason:
            data.data?.transaction?.message || "Payment was declined or timed out on Airtel Money.",
        };
      }
      return { status: "AWAITING_PIN", providerTxId, failureReason: null };
    } catch {
      return { status: "AWAITING_PIN", providerTxId, failureReason: null };
    }
  },
};
