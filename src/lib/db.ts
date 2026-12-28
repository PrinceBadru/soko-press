import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { BRAND } from "./brand";
import type {
  AdminOverview,
  Affiliate,
  CoverStyle,
  CreateAffiliateInput,
  CreateProductInput,
  Order,
  OrderItem,
  OrderPublicView,
  PaymentProviderMode,
  PaymentStatus,
  Product,
  ProductCategory,
} from "./schemas";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "store.sqlite");
export const DOWNLOADS_DIR = path.join(process.cwd(), "storage", "downloads");

type SqlParam = null | number | string;
type SqlRow = Record<string, unknown>;

interface TursoArg {
  type: "null" | "integer" | "float" | "text";
  value?: string;
}

interface TursoValue {
  type: "null" | "integer" | "float" | "text" | "blob";
  value?: string | null;
}

interface TursoPipelineResponse {
  results: Array<{
    type: "ok" | "error";
    error?: { message: string };
    response?: {
      type: "execute" | "close";
      result?: {
        cols: Array<{ name: string }>;
        rows: TursoValue[][];
        affected_row_count: number;
      };
    };
  }>;
}

function getTursoConfig(): { httpUrl: string; authToken: string } | null {
  const rawUrl = (process.env.TURSO_DATABASE_URL || "").trim();
  const token = (process.env.TURSO_AUTH_TOKEN || "").trim();
  if (!rawUrl || !token) return null;
  const httpUrl = rawUrl
    .replace(/^libsql:\/\//i, "https://")
    .replace(/\/+$/, "");
  return { httpUrl, authToken: token };
}

export function getDbDriver(): "turso" | "local_sqlite" {
  return getTursoConfig() ? "turso" : "local_sqlite";
}

function toTursoArg(v: SqlParam): TursoArg {
  if (v === null || v === undefined) return { type: "null" };
  if (typeof v === "number") {
    return Number.isInteger(v)
      ? { type: "integer", value: String(v) }
      : { type: "float", value: String(v) };
  }
  return { type: "text", value: String(v) };
}

function fromTursoVal(cell: TursoValue): unknown {
  if (!cell || cell.type === "null") return null;
  if (cell.type === "integer" || cell.type === "float") {
    return Number(cell.value ?? 0);
  }
  return cell.value ?? "";
}

async function tursoExecute(
  sql: string,
  params: SqlParam[] = []
): Promise<{ rows: SqlRow[]; changes: number }> {
  const cfg = getTursoConfig();
  if (!cfg) throw new Error("Turso config missing");

  const res = await fetch(`${cfg.httpUrl}/v2/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.authToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      requests: [
        {
          type: "execute",
          stmt: {
            sql,
            args: params.map(toTursoArg),
          },
        },
        { type: "close" },
      ],
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Turso HTTP ${res.status}: ${text}`);
  }

  const data = (await res.json()) as TursoPipelineResponse;
  const first = data.results?.[0];
  if (!first || first.type === "error") {
    throw new Error(first?.error?.message || "Turso query failed");
  }

  const result = first.response?.result;
  if (!result) return { rows: [], changes: 0 };
  const rows: SqlRow[] = result.rows.map((rowArr) => {
    const obj: SqlRow = {};
    result.cols.forEach((col, i) => {
      obj[col.name] = fromTursoVal(rowArr[i]);
    });
    return obj;
  });

  return { rows, changes: Number(result.affected_row_count ?? 0) };
}

declare global {
  // eslint-disable-next-line no-var
  var __sokoPressLocalDb: DatabaseSync | undefined;
  // eslint-disable-next-line no-var
  var __sokoPressInitPromise: Promise<void> | undefined;
}

function getLocalDb(): DatabaseSync {
  if (global.__sokoPressLocalDb && global.__sokoPressLocalDb.isOpen) {
    return global.__sokoPressLocalDb;
  }
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  global.__sokoPressLocalDb = db;
  return db;
}

async function queryAll(sql: string, params: SqlParam[] = []): Promise<SqlRow[]> {
  await ensureInitialized();
  if (getTursoConfig()) {
    const res = await tursoExecute(sql, params);
    return res.rows;
  }
  const db = getLocalDb();
  return db.prepare(sql).all(...params) as SqlRow[];
}

async function queryOne(
  sql: string,
  params: SqlParam[] = []
): Promise<SqlRow | null> {
  const rows = await queryAll(sql, params);
  return rows[0] ?? null;
}

async function execute(sql: string, params: SqlParam[] = []): Promise<number> {
  await ensureInitialized();
  if (getTursoConfig()) {
    const res = await tursoExecute(sql, params);
    return res.changes;
  }
  const db = getLocalDb();
  const info = db.prepare(sql).run(...params);
  return Number(info.changes ?? 0);
}

async function rawExecute(sql: string, params: SqlParam[] = []): Promise<number> {
  if (getTursoConfig()) {
    const res = await tursoExecute(sql, params);
    return res.changes;
  }
  const db = getLocalDb();
  const info = db.prepare(sql).run(...params);
  return Number(info.changes ?? 0);
}

async function rawQueryOne(
  sql: string,
  params: SqlParam[] = []
): Promise<SqlRow | null> {
  if (getTursoConfig()) {
    const res = await tursoExecute(sql, params);
    return res.rows[0] ?? null;
  }
  const db = getLocalDb();
  const row = db.prepare(sql).get(...params);
  return (row as SqlRow) ?? null;
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    sku TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    tagline TEXT NOT NULL,
    description TEXT NOT NULL,
    category TEXT NOT NULL,
    price_ugx INTEGER NOT NULL,
    compare_at_ugx INTEGER,
    file_name TEXT NOT NULL,
    file_label TEXT NOT NULL,
    pages_or_size TEXT NOT NULL,
    cover_style TEXT NOT NULL DEFAULT 'manual',
    inside_preview_json TEXT NOT NULL,
    is_featured INTEGER NOT NULL DEFAULT 0,
    is_bump_offer INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    sales_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS affiliates (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    creator_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    commission_percent REAL NOT NULL DEFAULT 20,
    total_orders INTEGER NOT NULL DEFAULT 0,
    total_earned_ugx INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    reference TEXT UNIQUE NOT NULL,
    items_json TEXT NOT NULL,
    customer_name TEXT NOT NULL DEFAULT '',
    customer_phone TEXT NOT NULL,
    msisdn TEXT NOT NULL,
    subtotal_ugx INTEGER NOT NULL,
    discount_ugx INTEGER NOT NULL DEFAULT 0,
    amount_ugx INTEGER NOT NULL,
    gateway_fee_ugx INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL,
    provider TEXT NOT NULL,
    provider_tx_id TEXT,
    submitted_tx_id TEXT,
    failure_reason TEXT,
    download_token TEXT UNIQUE NOT NULL,
    download_count INTEGER NOT NULL DEFAULT 0,
    max_downloads INTEGER NOT NULL DEFAULT 5,
    affiliate_code TEXT,
    affiliate_commission_ugx INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    paid_at TEXT
  )`,
];

const SEED_PRODUCTS: Array<{
  id: string;
  sku: string;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  category: ProductCategory;
  priceUgx: number;
  compareAtUgx: number | null;
  fileName: string;
  fileLabel: string;
  pagesOrSize: string;
  coverStyle: CoverStyle;
  insidePreview: string[];
  isFeatured: number;
  isBumpOffer: number;
  salesCount: number;
}> = [
  {
    id: "prod_sp01_ledger",
    sku: "SP-01",
    slug: "shopkeepers-mobile-money-ledger",
    title: "The Shopkeeper's Mobile Money Ledger",
    tagline:
      "One clean daily sheet for stock cost, boda delivery, ads, excise duty, and real net profit.",
    description:
      "Built for Kampala online sellers and retail shops who take payments on Airtel Money. Stop guessing whether a busy week actually left cash in your pocket—every formula auto-calculates gross revenue, product cost, Uganda's 0.5% withdrawal excise duty, and true net profit.",
    category: "Finance & Stock",
    priceUgx: 25000,
    compareAtUgx: 40000,
    fileName: "sp01-shopkeeper-mobile-money-ledger.csv",
    fileLabel: "Spreadsheet (.csv)",
    pagesOrSize: "Google Sheets & Excel",
    coverStyle: "ledger",
    insidePreview: [
      "Daily order log with Airtel Money phone & reference tracking",
      "Auto-calculated net profit after stock, boda & ad spend",
      "Built-in 0.5% Uganda mobile money withdrawal excise reserve",
      "Weekly summary rows & margin health rules",
    ],
    isFeatured: 1,
    isBumpOffer: 0,
    salesCount: 84,
  },
  {
    id: "prod_sp02_whatsapp",
    sku: "SP-02",
    slug: "whatsapp-catalog-closing-manual",
    title: "WhatsApp Catalog & Closing Manual",
    tagline:
      "Copy-paste replies, catalog pricing rules, and follow-ups that turn DMs into paid orders.",
    description:
      "Most sales in Uganda are won or lost inside a 3-minute WhatsApp chat. This field manual walks through exact profile setup, upfront pricing layout, frictionless Airtel Money instructions, objection handling ('last price', 'pay before delivery'), and payday broadcasts.",
    category: "Sales & Growth",
    priceUgx: 30000,
    compareAtUgx: 50000,
    fileName: "sp02-whatsapp-catalog-closing-manual.txt",
    fileLabel: "Field Manual (.txt)",
    pagesOrSize: "3-part closing system",
    coverStyle: "manual",
    insidePreview: [
      "4-label WhatsApp Business pipeline setup",
      "3-step Airtel Money payment message (zero screenshot guessing)",
      "Word-for-word answers to 'last price' & trust objections",
      "End-of-month payday (26th–5th) follow-up script",
    ],
    isFeatured: 1,
    isBumpOffer: 0,
    salesCount: 67,
  },
  {
    id: "prod_sp03_mediakit",
    sku: "SP-03",
    slug: "kampala-creator-media-kit-rate-card",
    title: "Kampala Creator Media Kit & Rate Card",
    tagline:
      "Stop filming brand promos for free—structured UGX rates, terms, and pitch templates.",
    description:
      "A clean 4-section media kit built for Ugandan TikTok, Instagram, and YouTube creators pitching local shops, clinics, restaurants, and fintechs. Includes realistic UGX baseline rates, paid-usage add-ons, deposit protection terms, and a direct brand pitch DM.",
    category: "Creators",
    priceUgx: 20000,
    compareAtUgx: 35000,
    fileName: "sp03-kampala-creator-media-kit.txt",
    fileLabel: "Template Kit (.txt)",
    pagesOrSize: "4 sections + DM pitch",
    coverStyle: "ratecard",
    insidePreview: [
      "Audience & city snapshot layout (Kampala / Wakiso / Entebbe)",
      "Baseline UGX pricing for Reels, Stories & 3-video bundles",
      "50/50 Airtel Money deposit & usage-rights terms",
      "Ready-to-send brand pitch DM & email script",
    ],
    isFeatured: 0,
    isBumpOffer: 0,
    salesCount: 41,
  },
  {
    id: "prod_sp04_openers",
    sku: "SP-04",
    slug: "60-phone-video-openers-local-sellers",
    title: "60 Phone-Filmed Video Openers",
    tagline:
      "Natural first-2-second scripts for TikTok and Reels—no ring studio or fancy mic required.",
    description:
      "Grouped into four tested angles for East African buyers: show-and-test demos, hidden-cost mistakes, payday stories, and crisp calls to action. Open on your phone while filming and pick an opener in 10 seconds.",
    category: "Sales & Growth",
    priceUgx: 15000,
    compareAtUgx: 25000,
    fileName: "sp04-60-phone-video-openers.txt",
    fileLabel: "Script Deck (.txt)",
    pagesOrSize: "60 openers · 4 angles",
    coverStyle: "deck",
    insidePreview: [
      "15 show-and-test product demo openers",
      "15 mistake & hidden-cost scroll stoppers",
      "15 payday story & behind-the-scenes hooks",
      "15 direct checkout & comment-keyword CTAs",
    ],
    isFeatured: 0,
    isBumpOffer: 1,
    salesCount: 92,
  },
  {
    id: "prod_sp05_importer",
    sku: "SP-05",
    slug: "importers-landed-cost-sheet-ugx",
    title: "Importer's Landed Cost & Markup Sheet",
    tagline:
      "Know the exact UGX cost of every unit imported from China or Dubai before setting retail price.",
    description:
      "Stops the classic importing trap of forgetting cargo, clearing, FX buffer, and local boda fees. Plug in supplier USD price and batch quantity to see exact unit landed cost, target 2× retail markup, gross margin %, and full batch profit.",
    category: "Finance & Stock",
    priceUgx: 35000,
    compareAtUgx: 55000,
    fileName: "sp05-importers-landed-cost-sheet-ugx.csv",
    fileLabel: "Calculator (.csv)",
    pagesOrSize: "USD → UGX formulas",
    coverStyle: "manifest",
    insidePreview: [
      "Automatic USD-to-UGX conversion with FX buffer tip",
      "Cargo, clearing taxes & local transport cost allocation",
      "Unit landed cost & 50%+ gross margin check",
      "Total batch revenue & projected net profit rows",
    ],
    isFeatured: 1,
    isBumpOffer: 0,
    salesCount: 53,
  },
  {
    id: "prod_sp06_records",
    sku: "SP-06",
    slug: "ursb-tin-small-business-records-kit",
    title: "URSB, TIN & Small Business Records Kit",
    tagline:
      "Get your side hustle's folders, policies, and contractor terms organized cleanly from day one.",
    description:
      "A practical operational folio for solo founders in Uganda ready to run cleanly: URSB and TIN setup checklist, monthly Google Drive bookkeeping folder structure, paste-ready customer refund/delivery policy, and simple creator payment agreement terms.",
    category: "Compliance",
    priceUgx: 18000,
    compareAtUgx: 30000,
    fileName: "sp06-ursb-tin-small-business-records.txt",
    fileLabel: "Operations Kit (.txt)",
    pagesOrSize: "4 checklists & policies",
    coverStyle: "folio",
    insidePreview: [
      "URSB registration & TIN setup checklist",
      "15-minute monthly Airtel Money reconciliation routine",
      "Paste-ready customer delivery & re-download policy",
      "Simple creator/freelancer Airtel payout agreement points",
    ],
    isFeatured: 0,
    isBumpOffer: 0,
    salesCount: 28,
  },
];

async function initOnce(): Promise<void> {
  for (const stmt of SCHEMA_STATEMENTS) {
    await rawExecute(stmt);
  }

  const countRow = await rawQueryOne("SELECT COUNT(*) AS count FROM products");
  if (Number(countRow?.count ?? 0) === 0) {
    const now = new Date().toISOString();
    for (const p of SEED_PRODUCTS) {
      await rawExecute(
        `INSERT INTO products (
          id, sku, slug, title, tagline, description, category, price_ugx, compare_at_ugx,
          file_name, file_label, pages_or_size, cover_style, inside_preview_json,
          is_featured, is_bump_offer, active, sales_count, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        [
          p.id,
          p.sku,
          p.slug,
          p.title,
          p.tagline,
          p.description,
          p.category,
          p.priceUgx,
          p.compareAtUgx,
          p.fileName,
          p.fileLabel,
          p.pagesOrSize,
          p.coverStyle,
          JSON.stringify(p.insidePreview),
          p.isFeatured,
          p.isBumpOffer,
          p.salesCount,
          now,
        ]
      );
    }
  }

  const affRow = await rawQueryOne("SELECT COUNT(*) AS count FROM affiliates");
  if (Number(affRow?.count ?? 0) === 0) {
    const now = new Date().toISOString();
    await rawExecute(
      `INSERT INTO affiliates (
        id, code, creator_name, phone, commission_percent,
        total_orders, total_earned_ugx, active, created_at
      ) VALUES (?, ?, ?, ?, ?, 0, 0, 1, ?)`,
      ["aff_kla_1", "KAMPALA20", "Grace Namukasa (TikTok)", "0752100200", 20, now]
    );
    await rawExecute(
      `INSERT INTO affiliates (
        id, code, creator_name, phone, commission_percent,
        total_orders, total_earned_ugx, active, created_at
      ) VALUES (?, ?, ?, ?, ?, 0, 0, 1, ?)`,
      ["aff_ug_2", "SOKOPARTNER", "Ivan Ssempala (Reels)", "0701300400", 20, now]
    );
  }
}

async function ensureInitialized(): Promise<void> {
  if (!global.__sokoPressInitPromise) {
    global.__sokoPressInitPromise = initOnce().catch((err) => {
      global.__sokoPressInitPromise = undefined;
      throw err;
    });
  }
  await global.__sokoPressInitPromise;
}

function mapProduct(row: SqlRow): Product {
  let insidePreview: string[] = [];
  try {
    const parsed = JSON.parse(String(row.inside_preview_json ?? "[]"));
    if (Array.isArray(parsed)) insidePreview = parsed.map(String);
  } catch {
    insidePreview = [];
  }

  return {
    id: String(row.id),
    sku: String(row.sku ?? "SP-00"),
    slug: String(row.slug),
    title: String(row.title),
    tagline: String(row.tagline),
    description: String(row.description),
    category: String(row.category) as ProductCategory,
    priceUgx: Number(row.price_ugx),
    compareAtUgx: row.compare_at_ugx === null ? null : Number(row.compare_at_ugx),
    fileName: String(row.file_name),
    fileLabel: String(row.file_label),
    pagesOrSize: String(row.pages_or_size ?? "Instant download"),
    coverStyle: (String(row.cover_style || "manual") as CoverStyle),
    insidePreview,
    isFeatured: Number(row.is_featured) === 1,
    isBumpOffer: Number(row.is_bump_offer) === 1,
    active: Number(row.active) === 1,
    salesCount: Number(row.sales_count ?? 0),
    createdAt: String(row.created_at),
  };
}

function mapOrder(row: SqlRow): Order {
  let items: OrderItem[] = [];
  try {
    const parsed = JSON.parse(String(row.items_json ?? "[]"));
    if (Array.isArray(parsed)) items = parsed as OrderItem[];
  } catch {
    items = [];
  }

  return {
    id: String(row.id),
    reference: String(row.reference),
    items,
    customerName: String(row.customer_name ?? ""),
    customerPhone: String(row.customer_phone),
    msisdn: String(row.msisdn),
    subtotalUgx: Number(row.subtotal_ugx ?? row.amount_ugx),
    discountUgx: Number(row.discount_ugx ?? 0),
    amountUgx: Number(row.amount_ugx),
    gatewayFeeUgx: Number(row.gateway_fee_ugx ?? 0),
    status: String(row.status) as PaymentStatus,
    provider: String(row.provider) as PaymentProviderMode,
    providerTxId: row.provider_tx_id === null ? null : String(row.provider_tx_id),
    submittedTxId:
      row.submitted_tx_id === null ? null : String(row.submitted_tx_id),
    failureReason: row.failure_reason === null ? null : String(row.failure_reason),
    downloadToken: String(row.download_token),
    downloadCount: Number(row.download_count ?? 0),
    maxDownloads: Number(row.max_downloads ?? 5),
    affiliateCode: row.affiliate_code === null ? null : String(row.affiliate_code),
    affiliateCommissionUgx: Number(row.affiliate_commission_ugx ?? 0),
    createdAt: String(row.created_at),
    paidAt: row.paid_at === null ? null : String(row.paid_at),
  };
}

function mapAffiliate(row: SqlRow): Affiliate {
  return {
    id: String(row.id),
    code: String(row.code),
    creatorName: String(row.creator_name),
    phone: String(row.phone),
    commissionPercent: Number(row.commission_percent),
    totalOrders: Number(row.total_orders ?? 0),
    totalEarnedUgx: Number(row.total_earned_ugx ?? 0),
    active: Number(row.active) === 1,
    createdAt: String(row.created_at),
  };
}

export async function listProducts(includeInactive = false): Promise<Product[]> {
  const sql = includeInactive
    ? "SELECT * FROM products ORDER BY sku ASC, created_at DESC"
    : "SELECT * FROM products WHERE active = 1 ORDER BY sku ASC, created_at DESC";
  const rows = await queryAll(sql);
  return rows.map(mapProduct);
}

export async function getProductById(id: string): Promise<Product | null> {
  const row = await queryOne("SELECT * FROM products WHERE id = ?", [id]);
  return row ? mapProduct(row) : null;
}

export async function getProductsByIds(ids: string[]): Promise<Product[]> {
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
  if (uniqueIds.length === 0) return [];
  const placeholders = uniqueIds.map(() => "?").join(", ");
  const rows = await queryAll(
    `SELECT * FROM products WHERE active = 1 AND id IN (${placeholders})`,
    uniqueIds
  );
  return rows.map(mapProduct);
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export async function createProduct(input: CreateProductInput): Promise<Product> {
  const id = `prod_${crypto.randomBytes(6).toString("hex")}`;
  const sku =
    input.sku?.toUpperCase() ||
    `SP-${String(Math.floor(10 + Math.random() * 89))}`;
  const slug = `${slugify(input.title)}-${crypto.randomBytes(2).toString("hex")}`;
  const now = new Date().toISOString();

  await execute(
    `INSERT INTO products (
      id, sku, slug, title, tagline, description, category, price_ugx, compare_at_ugx,
      file_name, file_label, pages_or_size, cover_style, inside_preview_json,
      is_featured, is_bump_offer, active, sales_count, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?)`,
    [
      id,
      sku,
      slug,
      input.title,
      input.tagline,
      input.description,
      input.category,
      input.priceUgx,
      input.compareAtUgx ?? null,
      input.fileName,
      input.fileLabel,
      input.pagesOrSize,
      input.coverStyle,
      JSON.stringify(input.insidePreview),
      input.isFeatured ? 1 : 0,
      input.isBumpOffer ? 1 : 0,
      now,
    ]
  );

  const created = await getProductById(id);
  if (!created) throw new Error("Failed to load newly created product");
  return created;
}

export async function toggleProductActive(
  productId: string,
  active: boolean
): Promise<Product | null> {
  await execute("UPDATE products SET active = ? WHERE id = ?", [
    active ? 1 : 0,
    productId,
  ]);
  return getProductById(productId);
}

export async function getAffiliateByCode(code: string): Promise<Affiliate | null> {
  if (!code.trim()) return null;
  const row = await queryOne(
    "SELECT * FROM affiliates WHERE UPPER(code) = UPPER(?) AND active = 1",
    [code.trim()]
  );
  return row ? mapAffiliate(row) : null;
}

export async function listAffiliates(): Promise<Affiliate[]> {
  const rows = await queryAll(
    "SELECT * FROM affiliates ORDER BY total_earned_ugx DESC, created_at DESC"
  );
  return rows.map(mapAffiliate);
}

export async function createAffiliate(
  input: CreateAffiliateInput
): Promise<Affiliate> {
  const id = `aff_${crypto.randomBytes(5).toString("hex")}`;
  const now = new Date().toISOString();
  const code = input.code.toUpperCase();

  await execute(
    `INSERT INTO affiliates (
      id, code, creator_name, phone, commission_percent,
      total_orders, total_earned_ugx, active, created_at
    ) VALUES (?, ?, ?, ?, ?, 0, 0, 1, ?)`,
    [id, code, input.creatorName, input.phone, input.commissionPercent, now]
  );

  const row = await queryOne("SELECT * FROM affiliates WHERE id = ?", [id]);
  if (!row) throw new Error("Failed to create affiliate");
  return mapAffiliate(row);
}

export async function createOrder(params: {
  items: OrderItem[];
  customerName: string;
  customerPhone: string;
  msisdn: string;
  subtotalUgx: number;
  discountUgx: number;
  amountUgx: number;
  gatewayFeeUgx: number;
  provider: PaymentProviderMode;
  status: PaymentStatus;
  providerTxId: string | null;
  affiliateCode: string | null;
  affiliateCommissionUgx: number;
}): Promise<Order> {
  const id = `ord_${crypto.randomBytes(8).toString("hex")}`;
  const reference = `SP-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const downloadToken = crypto.randomBytes(24).toString("base64url");
  const now = new Date().toISOString();

  await execute(
    `INSERT INTO orders (
      id, reference, items_json, customer_name, customer_phone, msisdn,
      subtotal_ugx, discount_ugx, amount_ugx, gateway_fee_ugx,
      status, provider, provider_tx_id, submitted_tx_id, failure_reason,
      download_token, download_count, max_downloads, affiliate_code,
      affiliate_commission_ugx, created_at, paid_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, 0, 5, ?, ?, ?, NULL)`,
    [
      id,
      reference,
      JSON.stringify(params.items),
      params.customerName,
      params.customerPhone,
      params.msisdn,
      params.subtotalUgx,
      params.discountUgx,
      params.amountUgx,
      params.gatewayFeeUgx,
      params.status,
      params.provider,
      params.providerTxId,
      downloadToken,
      params.affiliateCode,
      params.affiliateCommissionUgx,
      now,
    ]
  );

  const created = await getOrderByReference(reference);
  if (!created) throw new Error("Failed to load created order");
  return created;
}

export async function getOrderByReference(reference: string): Promise<Order | null> {
  const row = await queryOne(
    "SELECT * FROM orders WHERE UPPER(reference) = UPPER(?)",
    [reference.trim()]
  );
  return row ? mapOrder(row) : null;
}

export async function getOrderByProviderTxId(
  providerTxId: string
): Promise<Order | null> {
  const row = await queryOne("SELECT * FROM orders WHERE provider_tx_id = ?", [
    providerTxId,
  ]);
  return row ? mapOrder(row) : null;
}

export async function getOrderByDownloadToken(
  token: string
): Promise<Order | null> {
  const row = await queryOne("SELECT * FROM orders WHERE download_token = ?", [
    token,
  ]);
  return row ? mapOrder(row) : null;
}

export async function updateOrderProviderState(
  reference: string,
  status: PaymentStatus,
  providerTxId: string | null,
  failureReason: string | null = null
): Promise<Order | null> {
  await execute(
    "UPDATE orders SET status = ?, provider_tx_id = COALESCE(?, provider_tx_id), failure_reason = ? WHERE UPPER(reference) = UPPER(?)",
    [status, providerTxId, failureReason, reference]
  );
  return getOrderByReference(reference);
}

export async function submitOrderTxProof(
  reference: string,
  airtelTxId: string
): Promise<Order | null> {
  const existing = await getOrderByReference(reference);
  if (!existing) return null;
  if (existing.status === "PAID") return existing;

  await execute(
    "UPDATE orders SET submitted_tx_id = ?, status = 'VERIFYING', failure_reason = NULL WHERE UPPER(reference) = UPPER(?) AND status != 'PAID'",
    [airtelTxId.trim(), existing.reference]
  );
  return getOrderByReference(existing.reference);
}

/**
 * Idempotently marks an order PAID, increments sales counters,
 * and credits affiliate commission once.
 */
export async function markOrderPaid(
  reference: string,
  providerTxId?: string | null
): Promise<Order | null> {
  const existing = await getOrderByReference(reference);
  if (!existing) return null;
  if (existing.status === "PAID") return existing;

  const paidAt = new Date().toISOString();
  const changes = await execute(
    "UPDATE orders SET status = 'PAID', paid_at = ?, provider_tx_id = COALESCE(?, provider_tx_id), failure_reason = NULL WHERE reference = ? AND status != 'PAID'",
    [paidAt, providerTxId ?? null, existing.reference]
  );

  if (changes > 0) {
    for (const item of existing.items) {
      await execute(
        "UPDATE products SET sales_count = sales_count + 1 WHERE id = ?",
        [item.productId]
      );
    }
    if (existing.affiliateCode && existing.affiliateCommissionUgx > 0) {
      await execute(
        "UPDATE affiliates SET total_orders = total_orders + 1, total_earned_ugx = total_earned_ugx + ? WHERE UPPER(code) = UPPER(?)",
        [existing.affiliateCommissionUgx, existing.affiliateCode]
      );
    }
  }

  return getOrderByReference(existing.reference);
}

export async function markOrderFailed(
  reference: string,
  reason: string
): Promise<Order | null> {
  const existing = await getOrderByReference(reference);
  if (!existing) return null;
  if (existing.status === "PAID") return existing;

  await execute(
    "UPDATE orders SET status = 'FAILED', failure_reason = ? WHERE reference = ? AND status != 'PAID'",
    [reason, existing.reference]
  );
  return getOrderByReference(existing.reference);
}

export async function incrementDownloadCount(orderId: string): Promise<number> {
  await execute(
    "UPDATE orders SET download_count = download_count + 1 WHERE id = ?",
    [orderId]
  );
  const row = await queryOne(
    "SELECT download_count FROM orders WHERE id = ?",
    [orderId]
  );
  return Number(row?.download_count ?? 0);
}

export async function listOrders(limit = 100): Promise<Order[]> {
  const rows = await queryAll(
    "SELECT * FROM orders ORDER BY created_at DESC LIMIT ?",
    [limit]
  );
  return rows.map(mapOrder);
}

export function toOrderPublicView(order: Order): OrderPublicView {
  const downloads =
    order.status === "PAID"
      ? order.items.map((item, index) => ({
          index,
          sku: item.sku,
          title: item.title,
          fileName: item.fileName,
          url: `/api/downloads/${order.downloadToken}?index=${index}`,
        }))
      : null;

  return {
    id: order.id,
    reference: order.reference,
    items: order.items,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    subtotalUgx: order.subtotalUgx,
    discountUgx: order.discountUgx,
    amountUgx: order.amountUgx,
    status: order.status,
    provider: order.provider,
    providerTxId: order.providerTxId,
    submittedTxId: order.submittedTxId,
    failureReason: order.failureReason,
    downloadCount: order.downloadCount,
    maxDownloads: order.maxDownloads,
    affiliateCode: order.affiliateCode,
    createdAt: order.createdAt,
    paidAt: order.paidAt,
    downloads,
  };
}

export async function getAdminOverview(
  paymentMode: PaymentProviderMode,
  baseUrl: string
): Promise<AdminOverview> {
  const [orders, products, affiliates] = await Promise.all([
    listOrders(100),
    listProducts(true),
    listAffiliates(),
  ]);

  const paidOrders = orders.filter((o) => o.status === "PAID");
  const verifyingOrders = orders.filter(
    (o) => o.status === "VERIFYING" || o.status === "AWAITING_PAYMENT"
  );
  const grossRevenueUgx = paidOrders.reduce((sum, o) => sum + o.amountUgx, 0);
  const gatewayFeesUgx = paidOrders.reduce((sum, o) => sum + o.gatewayFeeUgx, 0);
  const withdrawalExciseUgx = Math.round(
    grossRevenueUgx * BRAND.withdrawalExciseRate
  );
  const affiliateOwedUgx = paidOrders.reduce(
    (sum, o) => sum + o.affiliateCommissionUgx,
    0
  );
  const netProfitUgx = Math.max(
    0,
    grossRevenueUgx - gatewayFeesUgx - withdrawalExciseUgx - affiliateOwedUgx
  );
  const bundleCount = paidOrders.filter((o) => o.items.length >= 2).length;
  const bundleAttachRate =
    paidOrders.length > 0
      ? Math.round((bundleCount / paidOrders.length) * 100)
      : 0;

  return {
    paymentMode,
    dbDriver: getDbDriver(),
    merchantNumber: BRAND.merchantNumber,
    kpis: {
      grossRevenueUgx,
      gatewayFeesUgx,
      withdrawalExciseUgx,
      affiliateOwedUgx,
      netProfitUgx,
      paidOrders: paidOrders.length,
      verifyingOrders: verifyingOrders.length,
      totalOrders: orders.length,
      bundleAttachRate,
    },
    orders,
    products,
    affiliates,
    webhookUrls: {
      airtel: `${baseUrl}/api/payments/webhook/airtel`,
      flutterwave: `${baseUrl}/api/payments/webhook/flutterwave`,
    },
  };
}
