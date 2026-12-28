import type { PaymentProviderMode, PaymentStatus } from "@/lib/schemas";

export interface InitiateCollectionInput {
  reference: string;
  msisdn: string; // 9-digit Uganda MSISDN (e.g. "755481373")
  localPhone: string; // e.g. "0755481373"
  amountUgx: number;
  description: string;
  customerName: string;
}

export interface InitiateCollectionResult {
  status: Extract<PaymentStatus, "AWAITING_PAYMENT" | "AWAITING_PIN" | "FAILED">;
  providerTxId: string | null;
  message: string;
  gatewayFeeUgx: number;
}

export interface CheckStatusResult {
  status: PaymentStatus;
  providerTxId: string | null;
  failureReason: string | null;
}

export interface PaymentProvider {
  readonly mode: PaymentProviderMode;
  estimateFeeUgx(amountUgx: number): number;
  initiateCollection(input: InitiateCollectionInput): Promise<InitiateCollectionResult>;
  checkStatus(providerTxId: string): Promise<CheckStatusResult>;
}
