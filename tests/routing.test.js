import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import productPage from '../netlify/edge-functions/product-page.js'
import retiredCatalogue from '../netlify/edge-functions/retired-catalogue.js'
import sitemap from '../netlify/edge-functions/sitemap.js'
import { followLink } from '../src/utils/navigation.js'
import { parseProductCode, productUrl } from '../src/utils/productCodes.js'

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
const request = new Request('https://shop.example/product/LUS-000050')
const homeShell = html.replace('</head>', '<link data-home-hero rel="preload" as="image" href="/bg-img.jpg"></head>')
const context = { next: async () => new Response(homeShell, {
  headers: { 'Content-Type': 'text/html', 'ETag': 'asset-etag' },
}) }

test('product routes get metadata, canonical links and real 404 status', async (t) => {
  const originalNetlify = globalThis.Netlify
  globalThis.Netlify = { env: { get: () => 'https://convex.example' } }
  t.after(() => { globalThis.Netlify = originalNetlify })
  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url.href, 'https://convex.example/api/query')
    assert.deepEqual(JSON.parse(options.body).args, { productNo: 50 })
    return Response.json({
      status: 'success',
      value: { productNo: 50, name: 'Ring <Silver>', description: 'Mixed "stones" & silver',
        price: 12345.5, category: 'Rings', metal: 'Sterling Silver', imageUrl: '/ring.webp' },
    })
  })

  const result = await productPage(request, context)
  assert.equal(result.status, 200)
  assert.equal(result.headers.get('etag'), null)
  assert.equal(result.headers.get('link'), '<https://lustriagems.com/product/LUS-00050>; rel="canonical"')
  const body = await result.text()
  assert.match(body, /<title>Lustria Gem &amp; Jewellery \| Ring &lt;Silver&gt;<\/title>/)
  assert.match(body, /content="Mixed &quot;stones&quot; &amp; silver"/)
  assert.match(body, /name="twitter:image" content="https:\/\/lustriagems\.com\/ring\.webp"/)
  assert.match(body, /<p>Price: LKR 12345\.5<\/p>/)
  assert.doesNotMatch(body, /<link data-home-hero/)
  const [product, breadcrumbs] = JSON.parse(body.match(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/s)[1])['@graph']
  assert.equal(product.sku, 'LUS-00050')
  assert.deepEqual(product.offers, { '@type': 'Offer', url: 'https://lustriagems.com/product/LUS-00050', priceCurrency: 'LKR', price: '12345.5' })
  assert.equal(breadcrumbs.itemListElement[1].item, 'https://lustriagems.com/collection')

  fetch.mock.mockImplementation(async () => Response.json({ status: 'success', value: null }))
  const missing = await productPage(request, context)
  assert.equal(missing.status, 404)
  const missingHtml = await missing.text()
  assert.match(missingHtml, /name="robots" content="noindex"/)
  assert.match(missingHtml, /<title>Lustria Gem &amp; Jewellery \| Page Not Found<\/title>/)
  assert.doesNotMatch(missingHtml, /rel="canonical"|type="application\/ld\+json"/)

  fetch.mock.mockImplementation(async () => new Response(null, { status: 503 }))
  const unavailable = await productPage(request, context)
  assert.equal(unavailable.status, 503)
  assert.match(await unavailable.text(), /<title>Lustria Gem &amp; Jewellery \| Product Unavailable<\/title>/)
})

test('XML sitemap lists canonical public pages and retries temporary backend failures', async (t) => {
  const originalNetlify = globalThis.Netlify
  globalThis.Netlify = { env: { get: () => 'https://convex.example' } }
  t.after(() => { globalThis.Netlify = originalNetlify })
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ status: 'success', value: [
    { productNo: 50 }, { productNo: 50 }, { _id: 'old&item' }, {},
  ] }))
  const request = new Request('https://lustriagems.com/sitemap.xml')
  const response = await sitemap(request)
  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-type'), /^application\/xml/)
  const xml = await response.text()
  assert.match(xml, /<loc>https:\/\/lustriagems\.com\/custom-order<\/loc>/)
  assert.match(xml, /<loc>https:\/\/lustriagems\.com\/product\/old%26item<\/loc>/)
  assert.equal(xml.match(/\/product\/LUS-00050/g).length, 1)
  assert.doesNotMatch(xml, /\/admin|\/jewellery|\/product\/<\/loc>/)

  fetch.mock.mockImplementation(async () => Response.json({ status: 'error' }))
  const unavailable = await sitemap(request)
  assert.equal(unavailable.status, 503)
  assert.equal(unavailable.headers.get('retry-after'), '60')
})

test('legacy catalogue URLs redirect to the relevant catalogue and keep filters', () => {
  for (const [before, after] of [
    ['/jewellery', '/collection'],
    ['/jewellery/?category=Rings&max=6000', '/collection?category=Rings&max=6000'],
    ['/collection?category=Gemstones&gem=Sapphire', '/gemstones?gem=Sapphire'],
  ]) {
    const response = retiredCatalogue(new Request(`https://shop.example${before}`), context)
    assert.equal(response.status, 301)
    assert.equal(response.headers.get('location'), `https://shop.example${after}`)
  }
})

test('product codes and native open-in-new-tab behavior are supported', () => {
  assert.equal(productUrl({ productNo: 50 }), '/product/LUS-00050')
  assert.equal(productUrl({ _id: 'legacy-id' }), '/product/legacy-id')
  assert.equal(parseProductCode('LUS-000050'), 50)
  assert.equal(parseProductCode('LUS-000000'), null)

  let prevented = false
  let navigated = false
  const event = { button: 0, preventDefault() { prevented = true } }
  const navigate = () => { navigated = true }
  followLink({ ...event, ctrlKey: true }, navigate)
  assert.equal(prevented, false)
  assert.equal(navigated, false)
  followLink(event, navigate)
  assert.equal(prevented, true)
  assert.equal(navigated, true)
})

test('catalogue HTML exposes product and pagination links with a matching canonical and schema', async (t) => {
  const { default: cataloguePage } = await import('../netlify/edge-functions/catalogue-page.js')
  const originalNetlify = globalThis.Netlify
  globalThis.Netlify = { env: { get: () => 'https://convex.example' } }
  t.after(() => { globalThis.Netlify = originalNetlify })
  const fetch = t.mock.method(globalThis, 'fetch', async (_, options) => {
    const query = JSON.parse(options.body)
    assert.equal(query.path, 'products:collectionPage')
    assert.deepEqual(query.args, { page: 2, sort: 'collection' })
    return Response.json({ status: 'success', value: { items: [{ productNo: 50, name: 'Silver <Ring>' }], page: 2, pages: 3 } })
  })
  const request = new Request('https://shop.example/collection?page=2&utm_source=test')
  const result = await cataloguePage(request, context)
  assert.equal(result.status, 200)
  const body = await result.text()
  assert.match(body, /href="\/product\/LUS-00050">Silver &lt;Ring&gt;<\/a>/)
  assert.match(body, /href="\/collection\?page=3">Next page/)
  assert.match(body, /rel="canonical" href="https:\/\/lustriagems.com\/collection\?page=2"/)
  assert.match(body, /"@type":"CollectionPage"/)
  assert.doesNotMatch(body, /<noscript>|utm_source/)
  fetch.mock.mockImplementation(async () => new Response(null, { status: 503 }))
  assert.equal((await cataloguePage(request, context)).status, 503)
})
