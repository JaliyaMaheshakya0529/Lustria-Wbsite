import { escapeHtml, notFoundMetadata, unavailableProductMetadata, productMetadata, renderMetadata, renderFallback, siteName, siteOrigin } from '../../src/utils/metadata.js'
import { parseProductCode, productCode, productUrl } from '../../src/utils/productCodes.js'
import { gemstoneCategory } from '../../src/utils/catalogue.js'

const withoutHeroPreloads = html => html.replace(/<link data-home-hero\b[^>]*>/g, '')

function productMarkup(product, metadata, url) {
  const isGemstone = product.category === gemstoneCategory
  const cataloguePath = isGemstone ? '/gemstones' : '/jewellery'
  const catalogueName = isGemstone ? 'Loose Gemstones' : 'Jewellery'
  const sku = productCode(product.productNo)
  const price = Number.isFinite(product.price) && product.price > 0
    ? new Intl.NumberFormat('en-LK', { maximumFractionDigits: 2, useGrouping: false }).format(product.price)
    : null
  const image = metadata.image
  const schema = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'Product', '@id': url + '#product', name: product.name, description: metadata.description, url,
      brand: { '@type': 'Brand', name: siteName },
      ...(image && { image }), ...(sku && { sku }),
      ...(product.category && { category: product.category }),
      ...(!isGemstone && product.metal && { material: product.metal }),
      ...(price && { offers: { '@type': 'Offer', url, priceCurrency: 'LKR', price } }),
    },
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: siteOrigin + '/' },
      { '@type': 'ListItem', position: 2, name: catalogueName, item: siteOrigin + cataloguePath },
      { '@type': 'ListItem', position: 3, name: product.name, item: url },
    ] },
  ] }
  const details = [
    image && `<img src="${escapeHtml(image)}" alt="${escapeHtml(product.name)}" width="320">`,
    price && `<p>Price: LKR ${escapeHtml(price)}</p>`,
    !isGemstone && '<p>Made to order</p>',
  ].filter(Boolean).join('')
  return { schema, details }
}

async function findProduct(pathname, deploymentUrl) {
  const match = /^\/product\/([^/]+)$/.exec(pathname.replace(/\/+$/, ''))
  if (!match) return null
  let id
  try {
    id = decodeURIComponent(match[1])
  } catch {
    return null
  }
  if (id.includes('/')) return null
  const productNo = parseProductCode(id)
  const response = await fetch(new URL('/api/query', deploymentUrl), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(2500),
    body: JSON.stringify(productNo === null
      ? { path: 'products:getByLegacyId', args: { legacyId: id }, format: 'json' }
      : { path: 'products:getByNumber', args: { productNo }, format: 'json' }),
  })
  if (!response.ok) throw new Error(`Convex returned HTTP ${response.status}`)
  const result = await response.json()
  if (result.status !== 'success') throw new Error('Convex product lookup failed')
  return result.value
}

async function temporaryFailure(request, context) {
  const shell = await context.next()
  const headers = new Headers(shell.headers)
  for (const header of ['content-length', 'content-encoding', 'etag']) headers.delete(header)
  headers.set('cache-control', 'no-store')
  headers.set('retry-after', '60')
  const body = request.method === 'HEAD' ? null : renderMetadata(withoutHeroPreloads(await shell.text()), unavailableProductMetadata)
  return new Response(body, { status: 503, headers })
}

export default async function productPage(request, context) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return context.next()
  const deploymentUrl = Netlify.env.get('VITE_CONVEX_URL')
  if (!deploymentUrl) return temporaryFailure(request, context)

  const url = new URL(request.url)
  let product
  try {
    product = await findProduct(url.pathname, deploymentUrl)
  } catch {
    // Let the storefront handle a temporary backend failure without caching a 404.
    return temporaryFailure(request, context)
  }

  const response = await context.next()
  const headers = new Headers(response.headers)
  for (const header of ['content-length', 'content-encoding', 'etag']) headers.delete(header)
  headers.set('cache-control', 'no-store')
  const path = product && productUrl(product)
  if (path) headers.set('link', `<${new URL(path, siteOrigin)}>; rel="canonical"`)
  let body = null
  if (request.method !== 'HEAD') {
    const metadata = product ? productMetadata(product) : notFoundMetadata
    const { schema, details } = product ? productMarkup(product, metadata, new URL(path, siteOrigin).href) : {}
    const html = renderFallback(withoutHeroPreloads(await response.text()), product?.name ?? 'Page not found', metadata.description ?? '', details)
    body = renderMetadata(html, metadata, path, schema)
  }
  return new Response(body, { status: product ? response.status : 404, headers })
}
