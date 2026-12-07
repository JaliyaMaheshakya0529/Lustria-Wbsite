import { imageTypes, maxImageBytes } from "../shared/productImages.js";

import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { query, mutation, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { getAuthUserId } from "@convex-dev/auth/server";
import type { QueryCtx, MutationCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";

// ============================================
// LUSTRIA PRODUCT MANAGEMENT
// Convex backend
// ============================================

import { collectionOrder, mixCollectionGroup, compareCollectionPins, DEFAULT_PIN_LABEL, PIN_LABEL_LIMIT, COLLECTION_PAGE_SIZE } from "../shared/collectionOrder.js";
import { rankCollectionSearch } from "../shared/collectionSearch.js";
import { gemstoneCategory } from "../src/utils/catalogue.js";

function silverCopy(text: string) {
  return text.replace(/(?:solid\s+)?925\s+(?:sterling\s+)?silver/gi, "Pure Stirling silver");
}
function displayMetal(metal: string) {
  return /^(?:pure )?sterling silver$/i.test(metal) ? "Pure Stirling silver" : silverCopy(metal);
}
function productCopy(product: Doc<"products">) {
  return { metal: displayMetal(product.metal), description: silverCopy(product.description), name: silverCopy(product.name) };
}

type DatabaseCtx = QueryCtx | MutationCtx;

// Public product numbering begins at LUS-00050. Existing numbers below 50
// are moved once during the authorized admin migration, with legacy aliases.
const FIRST_PRODUCT_NO = 50;
const MAX_FEATURED = 4;
const IMAGE_RETRY_WINDOW = 24 * 60 * 60 * 1000;

async function withPublicImage(ctx: QueryCtx, product: Doc<"products">) {
  const { collectionSlot: _collectionSlot, orderingCode: _orderingCode, revision: _revision, creationRequestId: _requestId, ...publicFields } = product;
  return { ...publicFields, ...productCopy(product), imageUrl: await ctx.storage.getUrl(product.imageId) };
}

// ============================================
// ADMIN AUTHORIZATION
// ============================================

async function checkAdmin(ctx: DatabaseCtx) {
  const userId = await getAuthUserId(ctx);

  if (!userId) {
    throw new Error("You must sign in first.");
  }

  const admin = await ctx.db
    .query("admins")
    .withIndex("by_userId", (q) =>
      q.eq("userId", userId)
    )
    .unique();

  if (!admin) {
    throw new Error(
      "Access denied. You are not an approved administrator."
    );
  }

  return userId;
}

// ============================================
// GET CURRENT USER ID
// ============================================

export const currentUserId = query({
  args: {},

  handler: async (ctx) => {
    return await getAuthUserId(ctx);
  },
});

// ============================================
// CHECK ADMIN STATUS
// ============================================

export const adminStatus = query({
  args: {},

  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);

    if (!userId) {
      return false;
    }

    const admin = await ctx.db
      .query("admins")
      .withIndex("by_userId", (q) =>
        q.eq("userId", userId)
      )
      .unique();

    return admin !== null;
  },
});

// Permanent product numbers must only be allocated on the server.
// Convex mutations are atomic/serializable: concurrent batch creates cannot
// commit the same counter value. Deleted product numbers are never recycled.
async function allocateProductNo(ctx: MutationCtx): Promise<number> {
  // The counter is a single Convex document. Reading and incrementing it in
  // a mutation is transactional, including concurrent batch uploads.
  const counter = await ctx.db.query("productCounters")
    .withIndex("by_key", (q) => q.eq("key", "products"))
    .unique();

  // Self-heal if a counter was created before legacy numbers were migrated,
  // or a previous deployment advanced productNo ahead of the counter.
  // The indexed descending query is efficient; no full table scan is needed.
  const highestNumbered = await ctx.db.query("products")
    .withIndex("by_productNo")
    .order("desc")
    .first();
  const highest = highestNumbered?.productNo ?? 0;
  const next = Math.max(FIRST_PRODUCT_NO, counter?.nextNumber ?? FIRST_PRODUCT_NO, highest + 1);
  if (!Number.isSafeInteger(next) || next >= Number.MAX_SAFE_INTEGER) {
    throw new Error("Product number range exhausted. Contact the administrator.");
  }

  if (counter) {
    await ctx.db.patch(counter._id, { nextNumber: next + 1 });
  } else {
    await ctx.db.insert("productCounters", {
      key: "products",
      nextNumber: next + 1,
    });
  }
  return next;
}

// Reuses the existing products table and image URL behavior.
export const getByNumber = query({
  args: { productNo: v.number() },
  handler: async (ctx, { productNo }) => {
    if (!Number.isSafeInteger(productNo) || productNo < 1) return null;
    let item = await ctx.db.query("products")
      .withIndex("by_productNo", q => q.eq("productNo", productNo)).unique();
    // Old LUS-000001 etc. links remain valid after the one-time migration.
    if (!item && productNo < FIRST_PRODUCT_NO) {
      const alias = await ctx.db.query("productCodeAliases")
        .withIndex("by_oldProductNo", q => q.eq("oldProductNo", productNo))
        .unique();
      item = alias ? await ctx.db.get(alias.productId) : null;
    }
    if (!item || !item.available) return null;
    return withPublicImage(ctx, item);
  },
});

// Direct lookup for previously shared URLs containing the internal Convex ID.
// Once the item has a number, ProductDetails replaces that old URL with the
// permanent human-readable URL, without creating a second product.
export const getByLegacyId = query({
  args: { legacyId: v.string() },
  handler: async (ctx, { legacyId }) => {
    const id = ctx.db.normalizeId("products", legacyId);
    if (!id) return null;
    const item = await ctx.db.get(id);
    if (!item || !item.available) return null;
    return withPublicImage(ctx, item);
  },
});

function gemstoneMatchKey(value: string) {
  const name = value.trim().toLowerCase().replace(/\s+/g, " ");
  const colour = /^(blue|pink|yellow|white|green|red|purple|orange|black|brown) /.exec(name);
  return {
    name: name === "other" ? "" : name,
    family: name === "other" ? "" : name.slice(colour?.[0].length ?? 0),
    colour: colour?.[1],
  };
}

export const listRelated = query({
  args: { id: v.id("products"), seed: v.number() },
  handler: async (ctx, { id, seed }) => {
    const source = await ctx.db.get(id);
    if (!source?.available) return [];

    const loose = source.category === gemstoneCategory;
    const sourceGemstone = gemstoneMatchKey(source.gemstone);
    const sourceMetal = displayMetal(source.metal).trim().toLowerCase();
    const candidates = await ctx.db.query("products")
      .withIndex("by_available_created", q => q.eq("available", true))
      .filter(q => loose
        ? q.eq(q.field("category"), gemstoneCategory)
        : q.neq(q.field("category"), gemstoneCategory))
      .collect();

    const matches = candidates.filter(product => product._id !== id).map(product => {
      const gemstone = gemstoneMatchKey(product.gemstone);
      const sameGemstone = Boolean(sourceGemstone.name && gemstone.name === sourceGemstone.name);
      const sameFamily = Boolean(sourceGemstone.family && gemstone.family === sourceGemstone.family);
      const sameColour = Boolean(sourceGemstone.colour && gemstone.colour === sourceGemstone.colour);
      const gemstoneScore = sameGemstone ? 6 : sameFamily ? 3 : sameColour ? 1 : 0;
      const categoryScore = product.category === source.category ? 4 : 0;
      const sameMetal = !loose && Boolean(sourceMetal) && displayMetal(product.metal).trim().toLowerCase() === sourceMetal;
      const priceDifference = Math.abs(product.price - source.price);

      return {
        product,
        score: gemstoneScore + categoryScore,
        sameMetal: Number(sameMetal),
        priceDifference,
        relevantAlternative: gemstoneScore > 0 || (sameMetal && priceDifference <= source.price * 0.35),
      };
    });
    matches.sort((a, b) => b.score - a.score || b.sameMetal - a.sameMetal
      || a.priceDifference - b.priceDifference || b.product.createdAt - a.product.createdAt
      || a.product._id.localeCompare(b.product._id));

    // Seed each visit so every refresh of this live query keeps the same order.
    let randomState = seed >>> 0;
    const nextRandom = () => {
      randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
      return randomState / 4294967296;
    };
    const selected: Doc<"products">[] = [];
    const categories = new Set<string>();
    const limit = Math.min(4, matches.length);
    while (selected.length < limit) {
      const otherTypes = !loose && selected.length > 0
        ? matches.filter(({ product, relevantAlternative }) => relevantAlternative && !categories.has(product.category))
        : [];
      const eligible = otherTypes.length ? otherTypes : matches;
      const best = eligible[0];
      const closest = eligible.filter(match => match.score === best.score && match.sameMetal === best.sameMetal).slice(0, 3);
      const choice = closest[Math.floor(nextRandom() * closest.length)];
      selected.push(choice.product);
      categories.add(choice.product.category);
      matches.splice(matches.indexOf(choice), 1);
    }

    const shuffled = selected.map(product => ({ product, order: nextRandom() })).sort((a, b) => a.order - b.order);
    return Promise.all(shuffled.map(({ product }) => withPublicImage(ctx, product)));
  },
});

// Backfill older products and, ONCE, move legacy numbers below 50 into the
// new sequence. Preserve aliases for old URLs and previously logged visits.
// It never changes an already assigned number >= 50.
export const assignLegacyNumbers = mutation({
  args: {},
  handler: async (ctx) => {
    await checkAdmin(ctx);
    const items = await ctx.db.query("products").collect();
    const seenNumbers = new Set<number>();
    for (const item of items) {
      if (item.productNo === undefined) continue;
      if (!Number.isSafeInteger(item.productNo) || item.productNo < 1 || seenNumbers.has(item.productNo)) {
        throw new Error("Invalid or duplicate existing product number. Resolve this before migration.");
      }
      seenNumbers.add(item.productNo);
    }
    const needsMigration = items.filter(p => p.productNo === undefined || p.productNo < FIRST_PRODUCT_NO)
      .sort((a, b) => {
        // Migrate already-numbered items before assigning brand-new numbers.
        const aPriority = a.productNo === undefined ? 1 : 0;
        const bPriority = b.productNo === undefined ? 1 : 0;
        return aPriority - bPriority || a.createdAt - b.createdAt || a._id.localeCompare(b._id);
      });
    const batch = needsMigration.slice(0, 50);
    for (const item of batch) {
      const newNo = await allocateProductNo(ctx);
      if (item.productNo !== undefined && item.productNo < FIRST_PRODUCT_NO) {
        const existingAlias = await ctx.db.query("productCodeAliases")
          .withIndex("by_oldProductNo", q => q.eq("oldProductNo", item.productNo!)).unique();
        if (existingAlias && existingAlias.productId !== item._id) {
          throw new Error("A legacy code alias is already assigned to another product.");
        }
        if (!existingAlias) await ctx.db.insert("productCodeAliases", {
          oldProductNo: item.productNo,
          productId: item._id,
          currentProductNo: newNo,
        });
        else await ctx.db.patch(existingAlias._id, { currentProductNo: newNo });
      }
      await ctx.db.patch(item._id, { productNo: newNo });
    }
    return { assigned: batch.length, remaining: needsMigration.length - batch.length };
  },
});

// ============================================
// PUBLIC PRODUCT LIST
// ============================================

export const list = query({
  args: {},

  handler: async (ctx) => {
    const products = await ctx.db.query("products")
      .withIndex("by_available_created", q => q.eq("available", true))
      .order("desc")
      .collect();

    return Promise.all(products.map(product => withPublicImage(ctx, product)));
  },
});

export const sitemapEntries = query({
  args: {},
  handler: async (ctx) => {
    const entries = [];
    for await (const { _id, productNo } of ctx.db.query("products")
      .withIndex("by_available_created", q => q.eq("available", true))) {
      entries.push({ _id, productNo });
    }
    return entries;
  },
});

export const listFeatured = query({
  args: {},
  handler: async (ctx) => {
    const products = await ctx.db.query("products")
      .withIndex("by_featured_available_created", q => q.eq("featured", true).eq("available", true))
      .order("desc")
      .take(MAX_FEATURED);
    return Promise.all(products.map(product => withPublicImage(ctx, product)));
  },
});

export const collectionFacets = query({
  args: {},
  handler: async (ctx) => {
    const counts = new Map<string, { category: string; gemstone: string; count: number }>();
    const available = ctx.db.query("products")
      .withIndex("by_available_created", q => q.eq("available", true));
    for await (const { category, gemstone } of available) {
      const key = JSON.stringify([category, gemstone]);
      const entry = counts.get(key);
      if (entry) entry.count++;
      else counts.set(key, { category, gemstone, count: 1 });
    }
    return [...counts.values()];
  },
});

export const collectionPriceBounds = query({
  args: { looseGemstones: v.optional(v.boolean()) },
  handler: async (ctx, { looseGemstones }) => {
    const prices = () => {
      const available = ctx.db.query("products")
        .withIndex("by_available_price", q => q.eq("available", true));
      if (looseGemstones === undefined) return available;
      return available.filter(q => looseGemstones
        ? q.eq(q.field("category"), "Gemstones")
        : q.neq(q.field("category"), "Gemstones"));
    };
    const [lowest, highest] = await Promise.all([
      prices().order("asc").first(),
      prices().order("desc").first(),
    ]);
    return lowest && highest ? { min: lowest.price, max: highest.price } : null;
  },
});

export const organization = query({
  args: {},
  handler: async ctx => {
    await checkAdmin(ctx);
    const saved = await ctx.db.query("collectionOrganization").unique();
    return { pinLabel: saved?.pinLabel ?? DEFAULT_PIN_LABEL };
  },
});

export const moveProduct = mutation({
  args: { id: v.id("products"), target: v.id("products") },
  handler: async (ctx, { id, target }) => {
    await checkAdmin(ctx);
    const [source, destination] = await Promise.all([ctx.db.get(id), ctx.db.get(target)]);
    if (!source?.available || !destination?.available || source.category === "Gemstones" || destination.category === "Gemstones") {
      throw new ConvexError("Choose published Collection pieces.");
    }
    if (compareCollectionPins(source, destination)) throw new ConvexError("Move pieces within their pinned or unpinned group.");
    if (id === target) return;
    const products = await ctx.db.query("products").withIndex("by_available_created", q => q.eq("available", true)).collect();
    const group = mixCollectionGroup(products.filter(p => p.category !== "Gemstones" && !compareCollectionPins(p, source)));
    const from = group.findIndex(p => p._id === id);
    const to = group.findIndex(p => p._id === target);
    group.splice(from, 1);
    group.splice(to, 0, source);
    await Promise.all(group.map((product, index) =>
      (product._id === id || (product.collectionSlot !== undefined && index >= Math.min(from, to) && index <= Math.max(from, to)))
        && product.collectionSlot !== index
        ? ctx.db.patch(product._id, { collectionSlot: index })
        : undefined));
  },
});

export const resetCollectionPosition = mutation({
  args: { id: v.id("products") },
  handler: async (ctx, { id }) => {
    await checkAdmin(ctx);
    const product = await ctx.db.get(id);
    if (!product) throw new ConvexError("PRODUCT_NOT_FOUND");
    if (product.collectionSlot !== undefined) await ctx.db.patch(id, { collectionSlot: undefined });
  },
});

export const setProductVisibility = mutation({
  args: { id: v.id("products"), available: v.boolean() },
  handler: async (ctx, { id, available }) => {
    await checkAdmin(ctx);
    const product = await ctx.db.get(id);
    if (!product) throw new ConvexError("PRODUCT_NOT_FOUND");
    if (product.available === available) return;
    await ctx.db.patch(id, { available, collectionSlot: undefined, revision: (product.revision ?? 0) + 1 });
  },
});

export const setPinLabel = mutation({
  args: { label: v.string() },
  handler: async (ctx, { label }) => {
    await checkAdmin(ctx);
    const pinLabel = label.trim() || DEFAULT_PIN_LABEL;
    if (pinLabel.length > PIN_LABEL_LIMIT) throw new ConvexError("The pin label is too long.");
    const saved = await ctx.db.query("collectionOrganization").unique();
    if (saved) await ctx.db.patch(saved._id, { pinLabel });
    else await ctx.db.insert("collectionOrganization", { order: [], pinLabel });
  },
});

export const setCollectionPin = mutation({
  args: { id: v.id("products"), pinned: v.boolean() },
  handler: async (ctx, { id, pinned }) => {
    await checkAdmin(ctx);
    const product = await ctx.db.get(id);
    if (!product || product.category === "Gemstones") throw new ConvexError("Choose a Collection piece.");
    if (Boolean(product.pinnedInCollection) !== pinned) {
      await ctx.db.patch(id, { pinnedInCollection: pinned || undefined, collectionSlot: undefined });
    }
  },
});

export const collectionPage = query({
  args: {
    page: v.number(), category: v.optional(v.string()), gemstone: v.optional(v.string()),
    search: v.optional(v.string()), minPrice: v.optional(v.number()), maxPrice: v.optional(v.number()),
    sort: v.union(v.literal("collection"), v.literal("price-low"), v.literal("price-high")),
  },
  handler: async (ctx, args) => {
    const saved = await ctx.db.query("collectionOrganization").unique();
    const available = await ctx.db.query("products").withIndex("by_available_created", q => q.eq("available", true))
      .filter(q => q.neq(q.field("category"), "Gemstones")).collect();
    const filtered = collectionOrder(available).filter(product =>
      (!args.category || product.category === args.category) && (!args.gemstone || product.gemstone === args.gemstone)
      && product.price >= (args.minPrice ?? 0) && product.price <= (args.maxPrice ?? Infinity));
    if (args.sort !== "collection") {
      const direction = args.sort === "price-low" ? 1 : -1;
      filtered.sort((a, b) => compareCollectionPins(a, b) || direction * (a.price - b.price));
    }
    const matches = rankCollectionSearch(filtered, args.search, productCopy);
    const pages = Math.max(1, Math.ceil(matches.length / COLLECTION_PAGE_SIZE));
    const page = Math.min(pages, Math.max(1, Number.isSafeInteger(args.page) ? args.page : 1));
    const start = (page - 1) * COLLECTION_PAGE_SIZE;
    return { page, pages, pinLabel: saved?.pinLabel ?? DEFAULT_PIN_LABEL, total: matches.length, items: await Promise.all(matches.slice(start, start + COLLECTION_PAGE_SIZE).map(p => withPublicImage(ctx, p))) };
  },
});

export const listCollection = query({
  args: {
    category: v.optional(v.string()),
    excludeGemstones: v.optional(v.boolean()),
    gemstone: v.optional(v.string()),
    search: v.optional(v.string()),
    minPrice: v.optional(v.number()),
    maxPrice: v.optional(v.number()),
    sort: v.union(v.literal("featured"), v.literal("price-low"), v.literal("price-high")),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, { category, excludeGemstones, gemstone, search, minPrice, maxPrice, sort, paginationOpts }) => {
    const table = ctx.db.query("products");
    let products = (sort === "featured"
      ? table.withIndex("by_available_featured_created", q => q.eq("available", true))
      : table.withIndex("by_available_price", q => {
        const range = q.eq("available", true);
        if (minPrice !== undefined && maxPrice !== undefined) {
          return range.gte("price", minPrice).lte("price", maxPrice);
        }
        if (minPrice !== undefined) return range.gte("price", minPrice);
        if (maxPrice !== undefined) return range.lte("price", maxPrice);
        return range;
      }))
      .order(sort === "price-low" ? "asc" : "desc");
    if (category !== undefined) products = products.filter(q => q.eq(q.field("category"), category));
    if (excludeGemstones) products = products.filter(q => q.neq(q.field("category"), "Gemstones"));
    if (gemstone !== undefined) products = products.filter(q => q.eq(q.field("gemstone"), gemstone));
    if (sort === "featured") {
      if (minPrice !== undefined) products = products.filter(q => q.gte(q.field("price"), minPrice));
      if (maxPrice !== undefined) products = products.filter(q => q.lte(q.field("price"), maxPrice));
    }
    const term = search?.trim().toLowerCase().slice(0, 100);
    const results = await products.paginate({
      ...paginationOpts,
      numItems: term ? 100 : Math.min(paginationOpts.numItems, 50),
      maximumRowsRead: 500,
    });
    const matches = term ? results.page.filter(product => {
      const code = product.productNo === undefined ? "" : `LUS-${String(product.productNo).padStart(5, "0")}`;
      return [product.name, product.gemstone, product.metal, code]
        .join(" ").toLowerCase().includes(term);
    }) : results.page;
    return {
      ...results,
      page: await Promise.all(matches.map(product => withPublicImage(ctx, product))),
    };
  },
});

// ============================================
// ADMIN PRODUCT LIST
// ============================================

export const listAdmin = query({
  args: {},

  handler: async (ctx) => {
    await checkAdmin(ctx);

    const products = await ctx.db
      .query("products")
      .collect();

    return await Promise.all(
      products.map(async (product) => ({
        ...product,
        ...productCopy(product),

        imageUrl: product.imageId
          ? await ctx.storage.getUrl(product.imageId)
          : null,
      }))
    );
  },
});

// ============================================
// GENERATE IMAGE UPLOAD URL
// ============================================

export const generateUploadUrl = mutation({
  args: {},

  handler: async (ctx) => {
    await checkAdmin(ctx);

    return await ctx.storage.generateUploadUrl();
  },
});

async function deleteUnusedImage(ctx: MutationCtx, imageId: Id<"_storage">) {
  const product = await ctx.db.query("products")
    .withIndex("by_image", q => q.eq("imageId", imageId)).first();
  if (!product && await ctx.storage.getUrl(imageId)) await ctx.storage.delete(imageId);
}

async function consumeStagedImage(ctx: MutationCtx, imageId: Id<"_storage">) {
  const staged = await ctx.db.query("stagedProductImages")
    .withIndex("by_image", q => q.eq("imageId", imageId)).unique();
  if (!staged) return;
  await ctx.scheduler.cancel(staged.cleanupId);
  await ctx.db.delete(staged._id);
}

function supportedImage(file: { size: number; contentType?: string }) {
  return file.size > 0 && file.size <= maxImageBytes &&
    imageTypes.includes(file.contentType ?? "");
}

async function validateImage(ctx: MutationCtx, imageId: Id<"_storage">) {
  const file = await ctx.db.system.get("_storage", imageId);
  if (!file) throw new ConvexError("IMAGE_MISSING");
  if (!supportedImage(file)) throw new ConvexError("Use a JPG, PNG or WebP image under 5 MB.");
}

export const stageImage = mutation({
  args: { imageId: v.id("_storage") },
  handler: async (ctx, { imageId }): Promise<boolean> => {
    await checkAdmin(ctx);
    const file = await ctx.db.system.get("_storage", imageId);
    if (!file) throw new ConvexError("IMAGE_MISSING");
    if (!supportedImage(file)) {
      await deleteUnusedImage(ctx, imageId);
      return false;
    }
    const staged = await ctx.db.query("stagedProductImages")
      .withIndex("by_image", q => q.eq("imageId", imageId)).unique();
    if (!staged) {
      const cleanupId = await ctx.scheduler.runAfter(IMAGE_RETRY_WINDOW, internal.products.expireStagedImage, { imageId });
      await ctx.db.insert("stagedProductImages", { imageId, cleanupId });
    }
    return true;
  },
});

export const expireStagedImage = internalMutation({
  args: { imageId: v.id("_storage") },
  handler: async (ctx, { imageId }) => {
    const staged = await ctx.db.query("stagedProductImages")
      .withIndex("by_image", q => q.eq("imageId", imageId)).unique();
    if (!staged) return;
    await deleteUnusedImage(ctx, imageId);
    await ctx.db.delete(staged._id);
  },
});

async function checkFeaturedSlot(ctx: MutationCtx, featured: boolean, alreadyFeatured = false) {
  if (!featured || alreadyFeatured) return;
  const featuredProducts = await ctx.db.query("products")
    .withIndex("by_featured_available_created", q => q.eq("featured", true))
    .take(MAX_FEATURED);
  if (featuredProducts.length >= MAX_FEATURED) {
    throw new ConvexError("Only four products can be featured. Unfeature one first.");
  }
}

// ============================================
// SHARED PRODUCT VALIDATION
// ============================================

const productFields = {
  name: v.string(),
  category: v.string(),
  gemstone: v.string(),
  metal: v.string(),
  description: v.string(),
  dimensions: v.optional(v.string()),
  weight: v.optional(v.string()),
  size: v.optional(v.string()),
  dispatch: v.optional(v.string()),
  treatment: v.optional(v.string()),
  report: v.optional(v.string()),
  resizing: v.optional(v.string()),
  customerQuote: v.optional(v.string()),
  quoteAttribution: v.optional(v.string()),
  price: v.number(),
  imageId: v.id("_storage"),
  available: v.boolean(),
  featured: v.boolean(),
};

const specificationFields = [
  "dimensions", "weight", "size", "dispatch", "treatment", "report",
  "resizing", "customerQuote", "quoteAttribution",
] as const;
type ProductSpecifications = Pick<Doc<"products">, (typeof specificationFields)[number]>;

function normalizeSpecifications(product: ProductSpecifications, previous?: ProductSpecifications): ProductSpecifications {
  const specs: ProductSpecifications = {};
  for (const field of specificationFields) {
    const raw = product[field];
    if (raw === undefined || raw === previous?.[field]) continue;
    const value = raw.trim();
    if (value.length > 120) throw new ConvexError("Keep each product specification under 120 characters.");
    specs[field] = value;
  }
  return specs;
}

function validateProduct(
  product: {
    name: string;
    price: number;
    category: string;
    gemstone: string;
    metal: string;
  }
) {
  if (!product.name.trim()) {
    throw new Error("Product name is required.");
  }

  if (
    !Number.isFinite(product.price) ||
    product.price < 0
  ) {
    throw new Error("Enter a valid product price.");
  }

  if (!product.category.trim()) {
    throw new Error("Product category is required.");
  }

  if (!product.gemstone.trim()) {
    throw new Error("Gemstone is required.");
  }

  if (!product.metal.trim()) {
    throw new Error("Metal is required.");
  }
}

// ============================================
// CREATE PRODUCT
// ============================================

export const create = mutation({
  args: { ...productFields, requestId: v.optional(v.string()) },

  handler: async (ctx, { requestId, ...args }) => {
    await checkAdmin(ctx);
    if (requestId) {
      if (!/^[a-f0-9-]{36}$/.test(requestId)) throw new ConvexError("Invalid product request.");
      const previous = await ctx.db.query("products")
        .withIndex("by_creationRequestId", q => q.eq("creationRequestId", requestId)).unique();
      if (previous) return previous._id;
    }

    validateProduct(args);
    const specifications = normalizeSpecifications(args);
    await checkFeaturedSlot(ctx, args.featured);

    await validateImage(ctx, args.imageId);

    const productNo = await allocateProductNo(ctx);
    let orderingCode: string;
    do {
      orderingCode = crypto.randomUUID();
    } while (await ctx.db.query("products").withIndex("by_orderingCode", q => q.eq("orderingCode", orderingCode)).first());
    const productId = await ctx.db.insert(
      "products",
      {
        productNo,
        orderingCode,
        name: args.name.trim(),
        category: args.category,
        gemstone: args.gemstone,
        metal: args.metal,
        description: args.description,
        ...specifications,
        price: args.price,
        imageId: args.imageId,
        available: args.available,
        featured: args.featured,
        createdAt: Date.now(),
        revision: 0,
        ...(requestId ? { creationRequestId: requestId } : {}),
      }
    );

    await consumeStagedImage(ctx, args.imageId);
    return productId;
  },
});

// ============================================
// UPDATE PRODUCT
// ============================================

export const update = mutation({
  args: {
    id: v.id("products"),
    expectedRevision: v.number(),
    ...productFields,
  },

  handler: async (ctx, { id, expectedRevision, ...args }) => {
    await checkAdmin(ctx);

    const existingProduct = await ctx.db.get(id);

    if (!existingProduct) {
      throw new ConvexError("PRODUCT_NOT_FOUND");
    }
    const revision = existingProduct.revision ?? 0;
    if (revision !== expectedRevision) throw new ConvexError("PRODUCT_CHANGED");

    validateProduct(args);
    const specifications = normalizeSpecifications(args, existingProduct);
    await checkFeaturedSlot(ctx, args.featured, existingProduct.featured);

    if (args.imageId !== existingProduct.imageId) await validateImage(ctx, args.imageId);

    await ctx.db.patch(id, {
      name: args.name.trim(),
      category: args.category,
      gemstone: args.gemstone,
      metal: args.metal,
      description: args.description,
      ...specifications,
      price: args.price,
      imageId: args.imageId,
      available: args.available,
      ...(existingProduct.available !== args.available || args.category === "Gemstones" ? { collectionSlot: undefined } : {}),
      featured: args.featured,
      revision: revision + 1,
    });

    await consumeStagedImage(ctx, args.imageId);
    if (existingProduct.imageId !== args.imageId) {
      await deleteUnusedImage(ctx, existingProduct.imageId);
    }
    return id;
  },
});

export const setFeatured = mutation({
  args: { id: v.id("products"), featured: v.boolean() },
  handler: async (ctx, { id, featured }) => {
    await checkAdmin(ctx);
    const product = await ctx.db.get(id);
    if (!product) throw new ConvexError("PRODUCT_NOT_FOUND");
    if (product.featured === featured) return;
    await checkFeaturedSlot(ctx, featured);
    await ctx.db.patch(id, { featured, revision: (product.revision ?? 0) + 1 });
  },
});

// ============================================
// DELETE PRODUCT
// ============================================

export const remove = mutation({
  args: {
    id: v.id("products"),
  },

  handler: async (ctx, args) => {
    await checkAdmin(ctx);

    const product = await ctx.db.get(args.id);

    if (!product) {
      return { success: true };
    }

    if (product.productNo !== undefined) {
      const aliases = await ctx.db.query("productCodeAliases")
        .withIndex("by_productId", q => q.eq("productId", args.id)).collect();
      for (const alias of aliases) {
        await ctx.db.patch(alias._id, { currentProductNo: product.productNo });
      }
    }
    await ctx.db.delete(args.id);
    await deleteUnusedImage(ctx, product.imageId);

    return {
      success: true,
    };
  },
});
