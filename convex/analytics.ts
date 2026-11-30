import { v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import { getAuthUserId } from "@convex-dev/auth/server";
import type { MutationCtx } from "./_generated/server";

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS = 30;
const RETENTION_DAYS = 90;
const SESSION_LIMIT_PER_MINUTE = 30;
const SITE_LIMIT_PER_SECOND = 40;
const COLOMBO_OFFSET_MS = 330 * 60 * 1000;
const RETIRED_COLLECTION = "/collection";
const PAGE_NAMES: Record<string, string> = {
  "/": "Home",
  "/jewellery": "Jewellery",
  "/gemstones": "Gemstones",
  "/custom-order": "Custom inquiries",
  "/customer-care": "Customer care",
  "/contact": "Contact",
  "/about": "About Lustria",
};

const HANDOFFS = {
  "/inquiry/product": "product",
  "/inquiry/custom": "custom",
  "/inquiry/general": "general",
} as const;

function handoffKind(path: string) {
  return Object.hasOwn(HANDOFFS, path) ? HANDOFFS[path as keyof typeof HANDOFFS] : undefined;
}

function startOfDay(timestamp: number) {
  return Math.floor((timestamp + COLOMBO_OFFSET_MS) / DAY_MS) * DAY_MS - COLOMBO_OFFSET_MS;
}

async function changeSessionCount(ctx: MutationCtx, day: number, delta: 1 | -1) {
  const bucket = await ctx.db.query("analyticsDailySessions")
    .withIndex("by_day", q => q.eq("day", day)).unique();
  if (bucket) await ctx.db.patch(bucket._id, { sessions: bucket.sessions + delta });
  else if (delta === 1) await ctx.db.insert("analyticsDailySessions", { day, sessions: 1 });
}

async function aggregateEvent(ctx: MutationCtx, event: {
  path: string; timestamp: number; sessionId: string; productLabel?: string;
}) {
  const { path, timestamp, sessionId, productLabel } = event;
  if (!handoffKind(path) && path !== RETIRED_COLLECTION && !Object.hasOwn(PAGE_NAMES, path) && parseProductNumber(path) === null) return;
  const day = startOfDay(timestamp);
  const bucket = await ctx.db.query("analyticsDailyPages")
    .withIndex("by_day_path", q => q.eq("day", day).eq("path", path)).unique();
  const label = productLabel && timestamp >= (bucket?.labelTimestamp ?? 0)
    ? { productLabel, labelTimestamp: timestamp } : {};
  if (bucket) await ctx.db.patch(bucket._id, { views: bucket.views + 1, ...label });
  else await ctx.db.insert("analyticsDailyPages", { day, path, views: 1, ...label });

  if (handoffKind(path)) return;
  // Count each session in the bucket for its latest visit. Summing the
  // buckets in the reporting window counts sessions that span several days once.
  const session = await ctx.db.query("analyticsSessions")
    .withIndex("by_session", q => q.eq("sessionId", sessionId)).unique();
  if (session && session.day >= day) return;
  if (session) {
    await changeSessionCount(ctx, session.day, -1);
    await ctx.db.patch(session._id, { day });
  } else {
    await ctx.db.insert("analyticsSessions", { sessionId, day });
  }
  await changeSessionCount(ctx, day, 1);
}

function productCode(productNo: number): string {
  return `LUS-${String(productNo).padStart(5, "0")}`;
}

function parseProductNumber(path: string): number | null {
  const match = /^\/product\/(LUS-\d{5,})$/.exec(path);
  if (!match) return null;
  const number = Number(match[1].slice(4));
  if (!Number.isSafeInteger(number) || number < 1) return null;
  // Accept old six-digit deep links as well as the new five-digit format.
  const oldCode = `LUS-${String(number).padStart(6, "0")}`;
  return match[1] === productCode(number) || match[1] === oldCode ? number : null;
}

// Only real public pages are recorded. Admin, missing products and all 404
// routes are ignored even if a client calls this mutation directly.
export const recordPageView = mutation({
  args: { path: v.string(), sessionId: v.string() },
  handler: async (ctx, { path, sessionId }) => {
    if (!/^[a-zA-Z0-9_-]{12,80}$/.test(sessionId)) return;
    const isStatic = Object.prototype.hasOwnProperty.call(PAGE_NAMES, path);
    let canonicalPath = path;
    let productLabel: string | undefined;
    const handoff = handoffKind(path);
    if (!isStatic && !handoff) {
      const number = parseProductNumber(path);
      if (number === null) return;
      let product = await ctx.db.query("products")
        .withIndex("by_productNo", q => q.eq("productNo", number))
        .unique();
      if (!product && number < 50) {
        const alias = await ctx.db.query("productCodeAliases")
          .withIndex("by_oldProductNo", q => q.eq("oldProductNo", number))
          .unique();
        product = alias ? await ctx.db.get(alias.productId) : null;
      }
      if (!product?.available || product.productNo === undefined) return;
      canonicalPath = `/product/${productCode(product.productNo)}`;
      productLabel = product.name;
    }

    const now = Date.now();
    if (!handoff) {
      const recent = await ctx.db.query("sitePageViews")
        .withIndex("by_session_path_time", q =>
          q.eq("sessionId", sessionId).eq("path", canonicalPath).gte("timestamp", now - 1500)
        ).first();
      if (recent) return;
    }
    const sessionEvents = await ctx.db.query("sitePageViews")
      .withIndex("by_session_time", q => q.eq("sessionId", sessionId).gte("timestamp", now - 60000))
      .take(SESSION_LIMIT_PER_MINUTE);
    if (sessionEvents.length >= SESSION_LIMIT_PER_MINUTE) return;
    const siteEvents = await ctx.db.query("sitePageViews")
      .withIndex("by_timestamp", q => q.gte("timestamp", now - 1000))
      .take(SITE_LIMIT_PER_SECOND);
    if (siteEvents.length >= SITE_LIMIT_PER_SECOND) return;
    const event = {
      path: canonicalPath,
      sessionId,
      timestamp: now,
      ...(productLabel !== undefined ? { productLabel } : {}),
    };
    await ctx.db.insert("sitePageViews", { ...event, aggregated: true });
    await aggregateEvent(ctx, event);
  },
});

export const backfillAnalytics = internalMutation({
  args: {},
  handler: async (ctx): Promise<void> => {
    const start = startOfDay(Date.now()) - (DAYS - 1) * DAY_MS;
    const pending = await ctx.db.query("sitePageViews")
      .withIndex("by_aggregated_timestamp", q => q.eq("aggregated", undefined).gte("timestamp", start))
      .take(100);
    for (const event of pending) {
      await aggregateEvent(ctx, event);
      await ctx.db.patch(event._id, { aggregated: true });
    }
    if (pending.length === 100) await ctx.scheduler.runAfter(0, internal.analytics.backfillAnalytics, {});
  },
});

export const purgeExpired = internalMutation({
  args: {},
  handler: async (ctx): Promise<void> => {
    const cutoff = Date.now() - RETENTION_DAYS * DAY_MS;
    const day = startOfDay(cutoff);
    const batches = await Promise.all([
      ctx.db.query("sitePageViews").withIndex("by_timestamp", q => q.lt("timestamp", cutoff)).take(500),
      ctx.db.query("analyticsSessions").withIndex("by_day", q => q.lt("day", day)).take(500),
      ctx.db.query("analyticsDailySessions").withIndex("by_day", q => q.lt("day", day)).take(500),
      ctx.db.query("analyticsDailyPages").withIndex("by_day_path", q => q.lt("day", day)).take(500),
    ]);
    await Promise.all(batches.flat().map(row => ctx.db.delete(row._id)));
    if (batches.some(batch => batch.length === 500)) {
      await ctx.scheduler.runAfter(0, internal.analytics.purgeExpired, {});
    }
  },
});

export const overview = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Sign in required.");
    const admin = await ctx.db.query("admins")
      .withIndex("by_userId", q => q.eq("userId", userId)).unique();
    if (!admin) throw new Error("Admin access required.");

    const todayStart = startOfDay(Date.now());
    const start = todayStart - (DAYS - 1) * DAY_MS;

    const products = await ctx.db.query("products").collect();
    const aliases = await ctx.db.query("productCodeAliases").collect();
    const productByNo = new Map<number, typeof products[number]>();
    const productById = new Map(products.map(product => [product._id, product]));
    for (const product of products) {
      if (product.productNo !== undefined) productByNo.set(product.productNo, product);
    }
    const aliasByNo = new Map(aliases.map(alias => [alias.oldProductNo, alias]));

    // Keep historical events even after a product is removed from the catalogue.
    const canonicalize = (path: string): string | null => {
      if (path === RETIRED_COLLECTION || Object.hasOwn(PAGE_NAMES, path)) return path;
      const number = parseProductNumber(path);
      if (number === null) return null;
      const alias = aliasByNo.get(number);
      const currentNumber = productByNo.get(number)?.productNo
        ?? (alias ? productById.get(alias.productId)?.productNo ?? alias.currentProductNo : undefined)
        ?? number;
      return `/product/${productCode(currentNumber)}`;
    };

    const [events, sessionCounts, pending] = await Promise.all([
      ctx.db.query("analyticsDailyPages").withIndex("by_day_path", q => q.gte("day", start)).order("desc").collect(),
      ctx.db.query("analyticsDailySessions").withIndex("by_day", q => q.gte("day", start)).collect(),
      ctx.db.query("sitePageViews")
        .withIndex("by_aggregated_timestamp", q => q.eq("aggregated", undefined).gte("timestamp", start)).first(),
    ]);
    const days = Array.from({ length: DAYS }, (_, index) => ({
      day: start + index * DAY_MS,
      views: 0,
    }));
    type Counts = { today: number; week: number; views: number };
    const byPage: Record<string, Counts> = {};
    const eventLabels = new Map<string, { name: string; timestamp: number }>();
    let todayViews = 0;
    let weekViews = 0;
    let totalViews = 0;
    const handoffs = { product: 0, custom: 0, general: 0 };

    for (const event of events) {
      const kind = handoffKind(event.path);
      if (kind) {
        handoffs[kind] += event.views;
        continue;
      }
      const path = canonicalize(event.path);
      if (path === null) continue;
      const timestamp = event.labelTimestamp ?? 0;
      if (event.productLabel && timestamp >= (eventLabels.get(path)?.timestamp ?? 0)) {
        eventLabels.set(path, { name: event.productLabel, timestamp });
      }
      totalViews += event.views;
      const index = (event.day - start) / DAY_MS;
      if (index >= 0 && index < DAYS) days[index].views += event.views;
      const counts = byPage[path] ??= { today: 0, week: 0, views: 0 };
      counts.views += event.views;
      if (event.day === todayStart) {
        todayViews += event.views;
        counts.today += event.views;
      }
      if (event.day >= todayStart - 6 * DAY_MS) {
        weekViews += event.views;
        counts.week += event.views;
      }
    }

    for (const path of Object.keys(PAGE_NAMES)) {
      byPage[path] ??= { today: 0, week: 0, views: 0 };
    }
    const names = new Map<string, string>();
    const availablePaths = new Set(Object.keys(PAGE_NAMES));
    for (const product of products) {
      if (product.productNo === undefined) continue;
      const path = `/product/${productCode(product.productNo)}`;
      names.set(path, product.name);
      if (product.available) availablePaths.add(path);
      byPage[path] ??= { today: 0, week: 0, views: 0 };
    }

    return {
      handoffs,
      totalViews,
      todayViews,
      weekViews,
      uniqueSessions: sessionCounts.reduce((sum, bucket) => sum + bucket.sessions, 0),
      backfillPending: pending !== null,
      daily: days.map(({ day, views }) => ({
        date: new Date(day + COLOMBO_OFFSET_MS).toISOString().slice(0, 10),
        views,
      })),
      pages: Object.entries(byPage).map(([path, counts]) => ({
        path,
        label: path === RETIRED_COLLECTION ? "Collection (retired)" : PAGE_NAMES[path] || names.get(path) || eventLabels.get(path)?.name || `Product ${path.slice(9)}`,
        available: availablePaths.has(path),
        ...counts,
        type: path.startsWith("/product/") ? "product" : "page",
      })).sort((a, b) => b.views - a.views || a.label.localeCompare(b.label)),
    };
  },
});
