export const BRAND = {
  name: "Soko Press",
  tagline: "Working manuals & ledgers for Ugandan businesses",
  city: "Kampala",
  country: "Uganda",
  countryCode: "UG",
  currency: "UGX",
  networkName: "Airtel Money Uganda",
  merchantNumber: (
    process.env.NEXT_PUBLIC_AIRTEL_MERCHANT_NUMBER || "0755481373"
  ).replace(/\D/g, ""),
  merchantName:
    process.env.NEXT_PUBLIC_AIRTEL_MERCHANT_NAME || "Soko Press",
  whatsappNumber: (
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "256755481373"
  ).replace(/\D/g, ""),
  supportEmail: "orders@sokopress.ug",
  domain: "sokopress.ug",
  withdrawalExciseRate: 0.005, // 0.5% Uganda mobile money withdrawal excise duty
  bundleDiscountRate: 0.15, // 15% off when buying 2+ editions together
} as const;

export function formatUgPhoneDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10 && digits.startsWith("0")) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  }
  if (digits.length === 12 && digits.startsWith("256")) {
    const local = `0${digits.slice(3)}`;
    return `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}`;
  }
  return raw;
}

export function formatUgx(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `UGX ${safe.toLocaleString("en-UG")}`;
}

export function buildWhatsAppLink(message: string): string {
  const cleanNumber = BRAND.whatsappNumber.replace(/\D/g, "");
  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(message)}`;
}

/**
 * Generates a direct mobile USSD dial link for Airtel Money Uganda P2P Send Money:
 * *185*1*1*<number>*<amount>#
 */
export function buildAirtelUssdCode(amountUgx: number): string {
  const num = BRAND.merchantNumber || "0755481373";
  const amount = Math.max(500, Math.round(amountUgx));
  return `*185*1*1*${num}*${amount}#`;
}

export function buildAirtelTelHref(amountUgx: number): string {
  const code = buildAirtelUssdCode(amountUgx);
  return `tel:${code.replace(/#/g, "%23")}`;
}
