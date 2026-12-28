import { z } from "zod";

export const ProductCategorySchema = z.enum([
  "Finance & Stock",
  "Sales & Growth",
  "Creators",
  "Compliance",
]);

export type ProductCategory = z.infer<typeof ProductCategorySchema>;

export const CoverStyleSchema = z.enum([
  "ledger",
  "manual",
  "ratecard",
  "deck",
  "manifest",
  "folio",
]);

export type CoverStyle = z.infer<typeof CoverStyleSchema>;

export const PaymentStatusSchema = z.enum([
  "PENDING",
  "AWAITING_PAYMENT",
  "VERIFYING",
  "AWAITING_PIN",
  "PAID",
  "FAILED",
]);

export type PaymentStatus = z.infer<typeof PaymentStatusSchema>;

export const PaymentProviderModeSchema = z.enum([
  "direct_airtel_live",
  "airtel_direct",
  "flutterwave",
  "sandbox",
]);

export type PaymentProviderMode = z.infer<typeof PaymentProviderModeSchema>;

export interface NormalizedUgandaPhone {
  /** 9-digit MSISDN required by Airtel Open API (e.g. "755481373") */
  msisdn: string;
  /** Local format (e.g. "0755481373") */
  local: string;
  /** International E.164 format (e.g. "+256755481373") */
  e164: string;
  /** Display format (e.g. "0755 481 373") */
  display: string;
  network: "AIRTEL" | "MTN";
}

const AIRTEL_PREFIXES = new Set(["70", "74", "75"]);
const MTN_PREFIXES = new Set(["76", "77", "78"]);

/**
 * Normalizes and validates a Uganda Airtel Money phone number.
 * Accepts: 0755481373, 755481373, 256755481373, +256 755 481 373, 070..., 074...
 */
export function normalizeUgandaAirtelPhone(
  raw: string,
  options?: { allowMtn?: boolean }
): { ok: true; phone: NormalizedUgandaPhone } | { ok: false; error: string } {
  const digits = raw.replace(/\D/g, "");
  let msisdn = digits;

  if (digits.startsWith("256") && digits.length === 12) {
    msisdn = digits.slice(3);
  } else if (digits.startsWith("0") && digits.length === 10) {
    msisdn = digits.slice(1);
  } else if (digits.length === 9) {
    msisdn = digits;
  } else {
    return {
      ok: false,
      error: "Enter a valid 10-digit Uganda Airtel number (e.g. 0755 481 373).",
    };
  }

  const prefix = msisdn.slice(0, 2);
  if (AIRTEL_PREFIXES.has(prefix)) {
    return {
      ok: true,
      phone: {
        msisdn,
        local: `0${msisdn}`,
        e164: `+256${msisdn}`,
        display: `0${msisdn.slice(0, 3)} ${msisdn.slice(3, 6)} ${msisdn.slice(6)}`,
        network: "AIRTEL",
      },
    };
  }

  if (options?.allowMtn && MTN_PREFIXES.has(prefix)) {
    return {
      ok: true,
      phone: {
        msisdn,
        local: `0${msisdn}`,
        e164: `+256${msisdn}`,
        display: `0${msisdn.slice(0, 3)} ${msisdn.slice(3, 6)} ${msisdn.slice(6)}`,
        network: "MTN",
      },
    };
  }

  if (MTN_PREFIXES.has(prefix)) {
    return {
      ok: false,
      error:
        "This checkout accepts Airtel Money Uganda (070, 074, or 075). Use an Airtel number or reach us on WhatsApp.",
    };
  }

  return {
    ok: false,
    error: "Use an Airtel Uganda prefix starting with 070, 074, or 075.",
  };
}

export const ProductSchema = z.object({
  id: z.string(),
  sku: z.string(),
  slug: z.string(),
  title: z.string().min(3),
  tagline: z.string().min(5),
  description: z.string().min(10),
  category: ProductCategorySchema,
  priceUgx: z.number().int().positive(),
  compareAtUgx: z.number().int().positive().nullable(),
  fileName: z.string().min(1),
  fileLabel: z.string().min(1),
  pagesOrSize: z.string().min(1),
  coverStyle: CoverStyleSchema,
  insidePreview: z.array(z.string()).min(1),
  isFeatured: z.boolean(),
  isBumpOffer: z.boolean(),
  active: z.boolean(),
  salesCount: z.number().int().nonnegative(),
  createdAt: z.string(),
});

export type Product = z.infer<typeof ProductSchema>;

export const CreateProductSchema = z.object({
  sku: z.string().trim().min(2).max(16).optional(),
  title: z.string().trim().min(3).max(120),
  tagline: z.string().trim().min(5).max(140),
  description: z.string().trim().min(10).max(800),
  category: ProductCategorySchema,
  priceUgx: z.coerce.number().int().min(1000).max(10_000_000),
  compareAtUgx: z.coerce.number().int().min(1000).max(20_000_000).nullable().optional(),
  fileName: z.string().trim().min(3).default("sp02-whatsapp-catalog-closing-manual.txt"),
  fileLabel: z.string().trim().min(2).default("Edition (.txt)"),
  pagesOrSize: z.string().trim().min(2).default("4 sections · Instant"),
  coverStyle: CoverStyleSchema.default("manual"),
  insidePreview: z.array(z.string().trim().min(2)).min(1).max(8).default([
    "Built for Ugandan business workflows",
    "Ready to copy, fill in, and use today",
    "Lifetime re-download via order code",
  ]),
  isFeatured: z.boolean().default(false),
  isBumpOffer: z.boolean().default(false),
});

export type CreateProductInput = z.infer<typeof CreateProductSchema>;

export const ToggleProductSchema = z.object({
  action: z.literal("toggle"),
  productId: z.string().min(1),
  active: z.boolean(),
});

export const OrderItemSchema = z.object({
  productId: z.string(),
  sku: z.string(),
  title: z.string(),
  fileName: z.string(),
  priceUgx: z.number().int().positive(),
});

export type OrderItem = z.infer<typeof OrderItemSchema>;

export const CheckoutRequestSchema = z
  .object({
    productIds: z.array(z.string().min(1)).optional(),
    productId: z.string().min(1).optional(),
    phone: z.string().min(9, "Enter your Airtel Money phone number"),
    customerName: z.string().trim().max(80).optional().default(""),
    affiliateCode: z.string().trim().max(32).optional().default(""),
  })
  .refine(
    (data) =>
      (Array.isArray(data.productIds) && data.productIds.length > 0) ||
      Boolean(data.productId),
    { message: "Add at least one edition to your bag." }
  );

export type CheckoutRequest = z.infer<typeof CheckoutRequestSchema>;

export const SubmitTxProofSchema = z.object({
  airtelTxId: z
    .string()
    .trim()
    .min(5, "Enter the Airtel Money Transaction ID from your SMS.")
    .max(64),
});

export type SubmitTxProofInput = z.infer<typeof SubmitTxProofSchema>;

export const AdminVerifyOrderSchema = z.object({
  reference: z.string().trim().min(4),
  action: z.enum(["approve", "decline"]),
  reason: z.string().trim().max(200).optional(),
});

export type AdminVerifyOrderInput = z.infer<typeof AdminVerifyOrderSchema>;

export const OrderSchema = z.object({
  id: z.string(),
  reference: z.string(),
  items: z.array(OrderItemSchema),
  customerName: z.string(),
  customerPhone: z.string(),
  msisdn: z.string(),
  subtotalUgx: z.number().int().nonnegative(),
  discountUgx: z.number().int().nonnegative(),
  amountUgx: z.number().int().positive(),
  gatewayFeeUgx: z.number().int().nonnegative(),
  status: PaymentStatusSchema,
  provider: PaymentProviderModeSchema,
  providerTxId: z.string().nullable(),
  submittedTxId: z.string().nullable(),
  failureReason: z.string().nullable(),
  downloadToken: z.string(),
  downloadCount: z.number().int().nonnegative(),
  maxDownloads: z.number().int().positive(),
  affiliateCode: z.string().nullable(),
  affiliateCommissionUgx: z.number().int().nonnegative(),
  createdAt: z.string(),
  paidAt: z.string().nullable(),
});

export type Order = z.infer<typeof OrderSchema>;

export const SandboxConfirmSchema = z.object({
  reference: z.string().min(4),
  action: z.enum(["approve", "decline"]),
  pin: z.string().regex(/^\d{4}$/, "Enter any 4-digit PIN").optional(),
});

export const AffiliateSchema = z.object({
  id: z.string(),
  code: z.string(),
  creatorName: z.string(),
  phone: z.string(),
  commissionPercent: z.number().min(1).max(60),
  totalOrders: z.number().int().nonnegative(),
  totalEarnedUgx: z.number().int().nonnegative(),
  active: z.boolean(),
  createdAt: z.string(),
});

export type Affiliate = z.infer<typeof AffiliateSchema>;

export const CreateAffiliateSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{3,24}$/, "Use 3-24 uppercase letters, numbers, _ or -"),
  creatorName: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(9).max(20),
  commissionPercent: z.coerce.number().min(5).max(50).default(20),
});

export type CreateAffiliateInput = z.infer<typeof CreateAffiliateSchema>;

export interface OrderDownloadItem {
  index: number;
  sku: string;
  title: string;
  fileName: string;
  url: string;
}

export interface OrderPublicView {
  id: string;
  reference: string;
  items: OrderItem[];
  customerName: string;
  customerPhone: string;
  subtotalUgx: number;
  discountUgx: number;
  amountUgx: number;
  status: PaymentStatus;
  provider: PaymentProviderMode;
  providerTxId: string | null;
  submittedTxId: string | null;
  failureReason: string | null;
  downloadCount: number;
  maxDownloads: number;
  affiliateCode: string | null;
  createdAt: string;
  paidAt: string | null;
  downloads: OrderDownloadItem[] | null;
}

export interface AdminOverview {
  paymentMode: PaymentProviderMode;
  dbDriver: "turso" | "local_sqlite";
  merchantNumber: string;
  kpis: {
    grossRevenueUgx: number;
    gatewayFeesUgx: number;
    withdrawalExciseUgx: number;
    affiliateOwedUgx: number;
    netProfitUgx: number;
    paidOrders: number;
    verifyingOrders: number;
    totalOrders: number;
    bundleAttachRate: number;
  };
  orders: Order[];
  products: Product[];
  affiliates: Affiliate[];
  webhookUrls: {
    airtel: string;
    flutterwave: string;
  };
}
