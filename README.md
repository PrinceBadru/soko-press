# Soko Press — Working Manuals & Ledgers for Ugandan Businesses

An authentic, zero-monthly-cost digital goods storefront wired to **Airtel Money Uganda (`0755 481 373`)**.

## Stack (Designed for \$0/Month Launch)
- **Next.js 15.5.31** (App Router, TypeScript, patched against CVE-2025-66478)
- **Hosting:** Vercel Hobby (**\$0/month**, pinned to Cape Town `cpt1` via `vercel.json`)
- **Database:** Dual-driver SQLite — uses **Turso libSQL** over HTTP (**\$0/month** persistent cloud storage) on Vercel, and falls back to Node v24 built-in `node:sqlite` (`data/store.sqlite`) locally.
- **Payments:**
  - `direct_airtel_live` *(default, 0% fees, \$0 capital)*: Buyers dial `*185*1*1*0755481373*<amount>#`, send UGX straight to your Airtel line, submit their SMS Transaction ID, and you tap **Approve & Unlock** inside `/admin`.
  - `flutterwave` / `airtel_direct` / `sandbox` adapters are already built in — switch `PAYMENT_PROVIDER` anytime once approved.

## Deploy Free to Production (2 Minutes)
1. Create a free database at [turso.tech](https://turso.tech) and copy `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`.
2. Deploy this repo to Vercel (free Hobby tier) and set these Environment Variables:
   - `PAYMENT_PROVIDER=direct_airtel_live`
   - `NEXT_PUBLIC_AIRTEL_MERCHANT_NUMBER=0755481373`
   - `NEXT_PUBLIC_AIRTEL_MERCHANT_NAME=Soko Press`
   - `NEXT_PUBLIC_WHATSAPP_NUMBER=256755481373`
   - `ADMIN_PIN=<your-private-pin>`
   - `TURSO_DATABASE_URL=<from-turso>`
   - `TURSO_AUTH_TOKEN=<from-turso>`
3. Your live store seeds all 6 Soko Press editions automatically on first visit!

## Local Development
```powershell
$env:NODE_OPTIONS="--use-system-ca"
.\node_modules\.bin\next.cmd dev -p 3001
```
- Storefront: `http://localhost:3001`
- Track Order: `http://localhost:3001/track`
- Merchant Desk: `http://localhost:3001/admin` (default local PIN: `2560`)
