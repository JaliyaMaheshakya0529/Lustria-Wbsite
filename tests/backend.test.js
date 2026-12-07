import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { stripTypeScriptTypes } from 'node:module'
import { test } from 'node:test'
import { mixCollectionGroup } from '../shared/collectionOrder.js'

test('balanced Collection days vary the category sequence without adjacent repeats', () => {
  const stored = ['Rings', 'Earrings', 'Necklaces'].flatMap((category, group) =>
    Array.from({ length: 5 }, (_, index) => ({
      _id: String(group * 5 + index),
      category,
      _creationTime: group * 5 + index,
    })))
  const mixed = mixCollectionGroup(stored)
  assert.deepEqual(mixCollectionGroup([...stored].reverse()), mixed)
  assert.equal(new Set(mixed.map(item => item._id)).size, stored.length)
  assert.ok(mixed.every((item, index) => !index || item.category !== mixed[index - 1].category))
  assert.ok(mixed.slice(3).some((item, index) => item.category !== mixed[index].category))
})

async function loadHandlers(file) {
  const source = await readFile(new URL(`../convex/${file}.ts`, import.meta.url), 'utf8')
  const code = stripTypeScriptTypes(source).replace(/from "([^"]+)"/g, (_, specifier) => {
    const url = specifier.startsWith('.')
      ? new URL(specifier.endsWith('.js') ? specifier : specifier + '.js', new URL('../convex/', import.meta.url)).href
      : import.meta.resolve(specifier)
    return `from ${JSON.stringify(url)}`
  })
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)
}

const products = await loadHandlers('products')
const analytics = await loadHandlers('analytics')
const { adminPasswordProfile } = await loadHandlers('adminSignup')

test('signup and sign-in accept email without a setup code', () => {
  const email = 'Existing-Admin@example.invalid'
  for (const flow of ['signUp', 'signIn']) {
    assert.deepEqual(adminPasswordProfile({ flow, email }), { email })
    assert.throws(() => adminPasswordProfile({ flow, email: '' }), /Invalid credentials/)
  }
})

const indexFields = {
  by_productNo: ['productNo'],
  by_available_created: ['createdAt'],
  by_featured_available_created: ['createdAt'],
  by_available_featured_created: ['featured', 'createdAt'],
  by_available_price: ['price'],
  by_timestamp: ['timestamp'],
  by_day_path: ['day'],
}

function fixture() {
  const tables = {
    admins: [{ _id: 'admin-row', userId: 'admin' }],
    collectionOrganization: [], products: [], productCodeAliases: [], productCounters: [],
    sitePageViews: [], stagedProductImages: [], customOrders: [],
    analyticsDailyPages: [], analyticsSessions: [], analyticsDailySessions: [],
  }
  const files = new Map(['shared', 'replacement', 'abandoned'].map(id => [
    id, { size: 1000, contentType: 'image/jpeg' },
  ]))
  const scheduled = new Map()
  let nextId = 0
  const newId = () => `row-${++nextId}`
  const findRow = id => Object.values(tables).flat().find(row => row._id === id)
  const db = {
    query(table) {
      const filters = []
      let index, direction
      const select = () => {
        const rows = tables[table].filter(row => filters.every(filter => filter(row)))
        if (!direction) return rows
        return rows.sort((a, b) => {
          for (const field of indexFields[index]) {
            const value = (a[field] ?? 0) - (b[field] ?? 0)
            if (value) return direction === 'asc' ? value : -value
          }
          return 0
        })
      }
      const range = {
        eq(field, value) { filters.push(row => row[field] === value); return range },
        gte(field, value) { filters.push(row => row[field] >= value); return range },
        lte(field, value) { filters.push(row => row[field] <= value); return range },
        lt(field, value) { filters.push(row => row[field] < value); return range },
      }
      const query = {
        withIndex(name, criteria) { index = name; criteria?.(range); return query },
        order(value) { direction = value; return query },
        filter(criteria) {
          const filter = {
            field: name => name,
            eq: (field, value) => row => row[field] === value,
            neq: (field, value) => row => row[field] !== value,
            gte: (field, value) => row => row[field] >= value,
            lte: (field, value) => row => row[field] <= value,
          }
          filters.push(criteria(filter))
          return query
        },
        collect: async () => select(),
        unique: async () => {
          const result = select()
          assert.ok(result.length <= 1)
          return result[0] ?? null
        },
        first: async () => select()[0] ?? null,
        take: async limit => select().slice(0, limit),
        paginate: async ({ cursor, numItems }) => {
          const rows = select()
          const offset = Number(cursor ?? 0)
          const end = offset + numItems
          return { page: rows.slice(offset, end), isDone: end >= rows.length, continueCursor: String(end) }
        },
        async *[Symbol.asyncIterator]() { yield* select() },
      }
      return query
    },
    get: async id => structuredClone(findRow(id) ?? null),
    insert: async (table, document) => {
      const _id = newId()
      tables[table].push({ ...document, _id, _creationTime: nextId })
      return _id
    },
    patch: async (id, fields) => Object.assign(findRow(id), fields),
    delete: async id => {
      const table = Object.values(tables).find(rows => rows.some(row => row._id === id))
      table.splice(table.findIndex(row => row._id === id), 1)
    },
    system: { get: async (_table, id) => files.get(id) ?? null },
  }
  const admin = {
    db,
    auth: { getUserIdentity: async () => ({ subject: 'admin|session' }) },
    storage: {
      getUrl: async id => files.has(id) ? `https://example.invalid/${id}` : null,
      delete: async id => files.delete(id),
    },
    scheduler: {
      runAfter: async (delay, _fn, args) => {
        const id = newId()
        scheduled.set(id, { delay, args })
        return id
      },
      cancel: async id => scheduled.delete(id),
    },
  }
  const publicContext = { ...admin, auth: { getUserIdentity: async () => null } }
  return { admin, publicContext, tables, files, scheduled }
}

const ring = {
  name: 'Silver Ring', category: 'Rings', gemstone: 'Sapphire', metal: 'Sterling Silver',
  description: '', price: 6000, imageId: 'shared', available: true, featured: false,
}

test('related pieces mix strong matches across categories and vary the order by visit', async () => {
  const { publicContext, tables } = fixture()
  const source = { ...ring, _id: 'source', category: 'Necklaces', gemstone: 'Pink Sapphire', createdAt: 0 }
  const candidate = (id, fields) => ({ ...source, _id: id, ...fields })
  tables.products.push(
    source,
    candidate('colour', { gemstone: 'Pink Tourmaline', price: 6000 }),
    candidate('family', { gemstone: 'Blue Sapphire', price: 9000 }),
    candidate('exact-close', { gemstone: ' pink sapphire ', price: 6200 }),
    candidate('exact-far', { price: 6800, metal: '925 sterling silver' }),
    candidate('exact-other-metal', { metal: 'Gold' }),
    candidate('exact-other-category', { category: 'Rings' }),
    candidate('related-earrings', { category: 'Earrings', gemstone: 'Blue Sapphire' }),
    candidate('unrelated-bracelet', { category: 'Bracelets', gemstone: 'Garnet', metal: 'Gold' }),
    candidate('hidden-match', { available: false }),
    candidate('loose-match', { category: 'Gemstones' }),
    candidate('loose-family', { category: 'Gemstones', gemstone: 'Blue Sapphire' }),
    candidate('loose-colour', { category: 'Gemstones', gemstone: 'Pink Tourmaline' }),
    candidate('loose-price', { category: 'Gemstones', gemstone: 'Garnet' }),
  )

  const getRelated = (id, seed = 0) => products.listRelated._handler(publicContext, { id, seed })
  const related = await getRelated('source')
  const ids = related.map(product => product._id)
  assert.deepEqual(ids.toSorted(), ['exact-close', 'exact-far', 'exact-other-category', 'related-earrings'])
  assert.deepEqual((await getRelated('source')).map(product => product._id), ids)
  const visits = await Promise.all([5, 23, 81].map(seed => getRelated('source', seed)))
  assert.ok(visits.some(results => results.map(product => product._id).join() !== ids.join()))
  assert.equal(related[0].imageUrl, 'https://example.invalid/shared')
  assert.deepEqual((await getRelated('loose-match')).map(product => product._id).toSorted(),
    ['loose-colour', 'loose-family', 'loose-price'])
  assert.deepEqual(await getRelated('hidden-match'), [])
  assert.deepEqual(await getRelated('missing'), [])
})

test('private product data and analytics require an approved admin', async () => {
  const { admin, publicContext } = fixture()
  const unapproved = {
    ...admin,
    auth: { getUserIdentity: async () => ({ subject: 'unapproved|fixture-session' }) },
  }
  await assert.rejects(products.listAdmin._handler(publicContext, {}), /sign in/i)
  await assert.rejects(products.listAdmin._handler(unapproved, {}), /approved administrator/i)
  await assert.rejects(analytics.overview._handler(publicContext, {}), /sign in/i)
  await assert.rejects(analytics.overview._handler(unapproved, {}), /admin access/i)
  assert.deepEqual(await products.listAdmin._handler(admin, {}), [])
})

test('product specifications survive older edits and can be cleared explicitly', async () => {
  const { admin, publicContext, tables } = fixture()
  const id = await products.create._handler(admin, {
    ...ring,
    dimensions: ' 8 × 6 mm ',
    dispatch: '10 working days',
    treatment: ' Heated ',
    resizing: 'Ask before ordering',
    customerQuote: 'The ring fits beautifully.',
    quoteAttribution: 'Ring customer',
  })
  const legacyReport = 'An existing lab report entry '.repeat(6)
  tables.products.find(product => product._id === id).report = legacyReport
  await products.update._handler(admin, { ...ring, id, expectedRevision: 0 })
  assert.equal((await products.getByNumber._handler(publicContext, { productNo: 50 })).dimensions, '8 × 6 mm')
  await products.update._handler(admin, { ...ring, id, expectedRevision: 1, dimensions: '', report: legacyReport, resizing: '' })
  const published = await products.getByNumber._handler(publicContext, { productNo: 50 })
  assert.equal(published.dimensions, '')
  assert.equal(published.dispatch, '10 working days')
  assert.equal(published.treatment, 'Heated')
  assert.equal(published.report, legacyReport)
  assert.equal(published.resizing, '')
  assert.equal(published.customerQuote, 'The ring fits beautifully.')
  assert.equal(published.quoteAttribution, 'Ring customer')
})

test('featured writes preserve product fields, reject stale edits and enforce the cap', async () => {
  const { admin, publicContext, tables } = fixture()
  const id = await products.create._handler(admin, ring)
  await assert.rejects(products.setFeatured._handler(publicContext, { id, featured: true }), /sign in/)
  await products.update._handler(admin, { ...ring, id, expectedRevision: 0, price: 9000 })
  await products.setFeatured._handler(admin, { id, featured: true })
  assert.equal((await admin.db.get(id)).price, 9000)
  await assert.rejects(
    products.update._handler(admin, { ...ring, id, expectedRevision: 1 }),
    error => error.data === 'PRODUCT_CHANGED',
  )
  for (let i = 0; i < 3; i++) await products.create._handler(admin, { ...ring, featured: true })
  await assert.rejects(products.create._handler(admin, { ...ring, featured: true }), /Only four/)
  const nextId = await products.create._handler(admin, ring)
  await assert.rejects(products.setFeatured._handler(admin, { id: nextId, featured: true }), /Only four/)
  assert.equal(tables.products.filter(product => product.featured).length, 4)
})

test('create retries are idempotent and unused staged or replaced images are removed', async () => {
  const { admin, files, scheduled, tables } = fixture()
  assert.equal(await products.stageImage._handler(admin, { imageId: 'shared' }), true)
  assert.equal(await products.stageImage._handler(admin, { imageId: 'shared' }), true)
  assert.equal(scheduled.size, 1)

  const requestId = '3ea038d4-14f3-4a9b-b5c1-de29a22a9f11'
  const id = await products.create._handler(admin, { ...ring, requestId })
  assert.equal(await products.create._handler(admin, { ...ring, requestId }), id)
  assert.equal(tables.products.length, 1)
  assert.equal(scheduled.size, 0)

  const other = await products.create._handler(admin, ring)
  await products.stageImage._handler(admin, { imageId: 'replacement' })
  await products.update._handler(admin, { ...ring, imageId: 'replacement', id, expectedRevision: 0 })
  assert.equal(files.has('shared'), true)
  await products.remove._handler(admin, { id: other })
  assert.equal(files.has('shared'), false)
  await products.update._handler(admin, { ...ring, imageId: 'abandoned', id, expectedRevision: 1 })
  assert.equal(files.has('replacement'), false)
  await products.stageImage._handler(admin, { imageId: 'abandoned' })
  await products.expireStagedImage._handler(admin, { imageId: 'abandoned' })
  assert.equal(files.has('abandoned'), true)
  files.set('unused', { size: 1000, contentType: 'image/jpeg' })
  await products.stageImage._handler(admin, { imageId: 'unused' })
  await products.expireStagedImage._handler(admin, { imageId: 'unused' })
  assert.equal(files.has('unused'), false)
})

test('catalogue filters, sort and pagination keep hidden products out', async () => {
  const { admin, publicContext } = fixture()
  await products.create._handler(admin, ring)
  await products.create._handler(admin, { ...ring, name: 'Low', price: 100 })
  await products.create._handler(admin, { ...ring, available: false, featured: true, price: 10 })
  await products.create._handler(admin, { ...ring, name: 'Pendant', category: 'Necklaces', featured: true })
  const search = { category: 'Rings', gemstone: 'Sapphire', sort: 'price-low' }
  const first = await products.listCollection._handler(publicContext, {
    ...search, paginationOpts: { numItems: 1, cursor: null },
  })
  assert.equal(first.page[0].name, 'Low')
  assert.equal(first.isDone, false)
  const second = await products.listCollection._handler(publicContext, {
    ...search, paginationOpts: { numItems: 1, cursor: first.continueCursor },
  })
  assert.equal(second.page[0].name, ring.name)
  assert.equal(second.isDone, true)
  const featured = await products.listFeatured._handler(publicContext, {})
  assert.deepEqual(featured.map(product => product.name), ['Pendant'])
  assert.equal(featured[0].revision, undefined)
  const facets = await products.collectionFacets._handler(publicContext, {})
  assert.equal(facets.find(item => item.category === 'Rings').count, 2)
  assert.deepEqual(await products.collectionPriceBounds._handler(publicContext, {}), { min: 100, max: 6000 })
  for (const sort of ['featured', 'price-low', 'price-high']) {
    const filtered = await products.listCollection._handler(publicContext, {
      sort, minPrice: 6000, maxPrice: 6000, search: 'ILVER RI',
      paginationOpts: { numItems: 24, cursor: null },
    })
    assert.deepEqual(filtered.page.map(product => product.name), [ring.name])
  }
  const byCode = await products.listCollection._handler(publicContext, {
    sort: 'featured', search: 'lus-00050', paginationOpts: { numItems: 24, cursor: null },
  })
  assert.deepEqual(byCode.page.map(product => product.name), [ring.name])
})

test('catalogue scopes separate loose gemstones from jewellery and give each its own price range', async () => {
  const { admin, publicContext } = fixture()
  await products.create._handler(admin, ring)
  await products.create._handler(admin, { ...ring, name: 'Loose Sapphire', category: 'Gemstones', price: 8500 })
  await products.create._handler(admin, { ...ring, category: 'Gemstones', price: 100, available: false })
  const request = { sort: 'price-high', paginationOpts: { numItems: 24, cursor: null } }
  const jewellery = await products.listCollection._handler(publicContext, { ...request, excludeGemstones: true })
  const gemstones = await products.listCollection._handler(publicContext, { ...request, category: 'Gemstones' })
  const entireCollection = await products.listCollection._handler(publicContext, request)
  assert.deepEqual(jewellery.page.map(product => product.category), ['Rings'])
  assert.deepEqual(gemstones.page.map(product => product.category), ['Gemstones'])
  assert.deepEqual(entireCollection.page.map(product => product.category), ['Gemstones', 'Rings'])
  assert.deepEqual(await products.collectionPriceBounds._handler(publicContext, { looseGemstones: false }), { min: 6000, max: 6000 })
  assert.deepEqual(await products.collectionPriceBounds._handler(publicContext, { looseGemstones: true }), { min: 8500, max: 8500 })
})

test('legacy product traffic remains attributed after deletion and old events expire', async () => {
  const { admin, publicContext, tables } = fixture()
  const id = await admin.db.insert('products', { ...ring, productNo: 1, createdAt: 1 })
  const sessionId = 'fixtureSession00001'
  const timestamp = Date.now()
  await admin.db.insert('sitePageViews', { path: '/product/LUS-000001', sessionId, timestamp: timestamp - 3000 })
  await admin.db.insert('sitePageViews', { path: '/', sessionId, timestamp: timestamp - 91 * 86400000 })
  await products.assignLegacyNumbers._handler(admin, {})
  assert.equal((await products.getByNumber._handler(publicContext, { productNo: 1 })).productNo, 50)
  await analytics.recordPageView._handler(publicContext, { path: '/product/LUS-00050', sessionId })
  await analytics.recordPageView._handler(publicContext, { path: '/product/LUS-000001', sessionId })
  await products.remove._handler(admin, { id })
  assert.deepEqual(await products.remove._handler(admin, { id }), { success: true })
  await analytics.recordPageView._handler(publicContext, { path: '/product/LUS-00050', sessionId: 'fixtureSession00002' })
  assert.equal((await analytics.overview._handler(admin, {})).backfillPending, true)
  await analytics.backfillAnalytics._handler(admin, {})
  await analytics.backfillAnalytics._handler(admin, {})
  const report = await analytics.overview._handler(admin, {})
  assert.equal(report.backfillPending, false)
  assert.equal(report.totalViews, 2)
  assert.equal(report.uniqueSessions, 1)
  const productPage = report.pages.find(page => page.type === 'product')
  assert.equal(productPage.path, '/product/LUS-00050')
  assert.equal(productPage.label, ring.name)
  assert.equal(productPage.available, false)
  assert.equal(productPage.views, 2)
  await analytics.purgeExpired._handler(admin, {})
  assert.equal(tables.sitePageViews.length, 2)
})

test('analytics counts sessions across days once and reports all general handoffs', async () => {
  const { admin, publicContext } = fixture()
  const sessionId = 'fixtureSession00001'
  await admin.db.insert('sitePageViews', { path: '/', sessionId, timestamp: Date.now() - 86400000 })
  await analytics.recordPageView._handler(publicContext, { path: '/about', sessionId })
  await analytics.recordPageView._handler(publicContext, { path: '/inquiry/general', sessionId })
  await analytics.recordPageView._handler(publicContext, { path: '/inquiry/general', sessionId })
  await analytics.backfillAnalytics._handler(admin, {})
  const report = await analytics.overview._handler(admin, {})
  assert.equal(report.uniqueSessions, 1)
  assert.equal(report.totalViews, 2)
  assert.equal(report.todayViews, 1)
  assert.deepEqual(report.handoffs, { product: 0, custom: 0, general: 2 })
})

test('analytics applies a session limit and a sitewide intake limit', async () => {
  const { admin, publicContext, tables } = fixture()
  const timestamp = Date.now()
  const sessionId = 'fixtureSession00001'
  for (let i = 0; i < 30; i++) {
    await admin.db.insert('sitePageViews', { sessionId, path: '/', timestamp: timestamp - 5000 })
  }
  await analytics.recordPageView._handler(publicContext, { sessionId, path: '/about' })
  assert.equal(tables.sitePageViews.length, 30)
  for (let i = 0; i < 40; i++) {
    await admin.db.insert('sitePageViews', { sessionId: `fixtureTab000${i}`, path: '/', timestamp })
  }
  await analytics.recordPageView._handler(publicContext, { sessionId: 'fixtureNewTab0000', path: '/about' })
  assert.equal(tables.sitePageViews.length, 70)
})
test('final product writes enforce image rules and keep hidden entries out of the sitemap', async () => {
  const { admin, publicContext, files } = fixture()
  const id = await products.create._handler(admin, ring)
  await products.create._handler(admin, { ...ring, available: false })
  assert.deepEqual(await products.sitemapEntries._handler(publicContext, {}), [{ _id: id, productNo: 50 }])
  for (const file of [{ size: 10, contentType: 'text/plain' }, { size: 5242881, contentType: 'image/png' }]) {
    files.set('invalid', file)
    await assert.rejects(products.create._handler(admin, { ...ring, imageId: 'invalid' }), /5 MB/)
    await assert.rejects(products.update._handler(admin, { ...ring, id, expectedRevision: 0, imageId: 'invalid' }), /5 MB/)
  }
  assert.equal((await admin.db.get(id)).imageId, 'shared')
})

test('Collection search ranks individual word matches across pages', async () => {
  const { admin, publicContext } = fixture()
  const add = (name, gemstone, productNo, extra = {}) => admin.db.insert('products', {
    ...ring, name, gemstone, productNo, category: 'Rings', createdAt: productNo, ...extra,
  })
  for (let i = 0; i < 24; i++) await add('Garnet Ring', 'Garnet', 50 + i)
  await add('Sapphire Ring', 'Sapphire', 80)
  await add('Sapphire Pendant', 'Sapphire', 81, { category: 'Necklaces' })
  await add('Pearl Pendant', 'Pearl', 82, { category: 'Necklaces' })
  await add('Hidden Sapphire Ring', 'Sapphire', 83, { available: false })
  await add('Sapphire Earrings', 'Sapphire', 84, { category: 'Earrings' })

  const search = (text, page = 1, category) => products.collectionPage._handler(publicContext, {
    search: text, page, category, sort: 'collection',
  })
  const first = await search('rInG, sapphire sapphire')
  assert.equal(first.items[0].name, 'Sapphire Ring')
  assert.equal(first.total, 25)
  assert.ok(first.items.every(item => item.category === 'Rings'))
  assert.equal((await search('ring sapphire', 2)).items.length, 1)
  assert.equal((await search('sap ring', 1, 'Necklaces')).total, 0)
  assert.deepEqual((await search('sapphire earrings')).items.map(item => item.productNo), [84])
  assert.deepEqual((await search('sapphire')).items.map(item => item.productNo).sort(), [80, 81, 84])
  assert.equal((await search('sapphire LUS-00050')).items[0].productNo, 50)
  assert.equal((await search('opal')).total, 0)
})

test('Collection pages preserve upload positions and the saved manual arrangement independently', async () => {
  const { admin, publicContext, tables } = fixture()
  const ids = []
  for (let i = 0; i < 25; i++) ids.push(await products.create._handler(admin, { ...ring, metal: '925 Sterling Silver' }))
  // First piece precedes Colombo midnight. Later pieces share a day and have
  // codes in reverse upload order, including across the pagination boundary.
  tables.products.forEach((product, index) => {
    product.createdAt = Date.parse('2026-12-01T18:29:59Z') + index * 1000
    product.orderingCode = String(25 - index).padStart(2, '0')
  })
  ids.splice(1, 24, ...ids.slice(1).reverse())
  const page = (number) => products.collectionPage._handler(publicContext, { sort: 'collection', page: number })
  const readIds = async number => (await page(number)).items.map(item => item._id)
  assert.equal(new Set(tables.products.map(p => p.orderingCode)).size, ids.length)
  assert.deepEqual(await readIds(1), ids.slice(0, 24))
  assert.deepEqual(await readIds(2), ids.slice(24))
  assert.equal((await page(1)).items[0].metal, 'Pure Stirling silver')
  assert.ok(!('orderingCode' in (await page(1)).items[0]))
  await assert.rejects(products.moveProduct._handler(publicContext, { id: ids[24], target: ids[0] }), /sign in/)
  await products.moveProduct._handler(admin, { id: ids[24], target: ids[0] })
  const last = await products.create._handler(admin, ring)
  tables.products.find(p => p._id === last).createdAt = Date.parse('2026-12-02T18:30:00Z')
  assert.deepEqual(await readIds(1), [ids[24], ...ids.slice(0, 23)])
  assert.deepEqual(await readIds(2), [ids[23], last])
  await products.moveProduct._handler(admin, { id: ids[24], target: ids[5] })
  const arranged = [...ids.slice(0, 6), ids[24], ...ids.slice(6, 24), last]
  assert.deepEqual([...await readIds(1), ...await readIds(2)], arranged)
  await assert.rejects(products.setCollectionPin._handler(publicContext, { id: last, pinned: true }), /sign in/)
  await products.setCollectionPin._handler(admin, { id: last, pinned: true })
  assert.equal((await page(1)).pinLabel, "Pinned")
  await assert.rejects(products.setPinLabel._handler(publicContext, { label: "New" }), /sign in/)
  await products.setPinLabel._handler(admin, { label: "  Atelier pick  " })
  assert.equal((await page(2)).pinLabel, "Atelier pick")
  assert.equal((await products.organization._handler(admin, {})).pinLabel, "Atelier pick")
  await products.setPinLabel._handler(admin, { label: "" })
  assert.equal((await page(1)).pinLabel, "Pinned")
  assert.equal((await page(1)).items[0].pinnedInCollection, true)
  assert.deepEqual([...await readIds(1), ...await readIds(2)], [last, ...arranged.slice(0, -1)])
  await assert.rejects(products.moveProduct._handler(admin, { id: last, target: ids[5] }), /pinned or unpinned/)
  await products.setCollectionPin._handler(admin, { id: last, pinned: false })
  assert.deepEqual([...await readIds(1), ...await readIds(2)], arranged)
})

test('Collection mixes categories and keeps an individual placement until reset or hidden', async () => {
  const { admin, publicContext, tables } = fixture()
  for (const category of ['Rings', 'Rings', 'Rings', 'Necklaces', 'Necklaces', 'Earrings']) {
    await products.create._handler(admin, { ...ring, category })
  }
  tables.products.forEach((p, index) => {
    p.createdAt = Date.parse('2026-12-02T06:00:00Z') + index
    p.orderingCode = String(index)
  })
  const page = async category => (await products.collectionPage._handler(publicContext, { sort: 'collection', page: 1, category })).items
  const initial = await page()
  assert.ok(initial.every((product, index) => index === 0 || product.category !== initial[index - 1].category))
  await admin.db.insert('collectionOrganization', { order: initial.map(p => p._id).reverse(), pinLabel: 'Studio pick' })
  assert.deepEqual(await page(), initial)
  assert.equal((await products.collectionPage._handler(publicContext, { sort: 'collection', page: 1 })).pinLabel, 'Studio pick')
  const source = initial.at(-1)
  await products.moveProduct._handler(admin, { id: source._id, target: initial[0]._id })
  assert.deepEqual((await page()).map(p => p._id), [source, ...initial.slice(0, -1)].map(p => p._id))
  assert.equal(tables.products.filter(p => p.collectionSlot !== undefined).length, 1)
  assert.deepEqual((await page('Rings')).map(p => p._id), (await page()).filter(p => p.category === 'Rings').map(p => p._id))
  await products.resetCollectionPosition._handler(admin, { id: source._id })
  assert.deepEqual(await page(), initial)
  await products.moveProduct._handler(admin, { id: source._id, target: initial[0]._id })
  await assert.rejects(products.setProductVisibility._handler(publicContext, { id: source._id, available: false }), /sign in/)
  await products.setProductVisibility._handler(admin, { id: source._id, available: false })
  assert.ok(!(await page()).some(p => p._id === source._id))
  assert.equal(await products.getByNumber._handler(publicContext, { productNo: source.productNo }), null)
  await products.setProductVisibility._handler(admin, { id: source._id, available: true })
  assert.deepEqual((await page()).map(p => p._id), initial.map(p => p._id))
})

test('uploads retry an internal code collision without changing the customer item code', async t => {
  const { admin, tables } = fixture()
  const codes = ['00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002']
  const candidates = [codes[0], codes[0], codes[1]]
  t.mock.method(crypto, 'randomUUID', () => candidates.shift())
  await products.create._handler(admin, ring)
  await products.create._handler(admin, ring)
  assert.deepEqual(tables.products.map(p => p.orderingCode), codes)
  assert.deepEqual(tables.products.map(p => p.productNo), [50, 51])
})
