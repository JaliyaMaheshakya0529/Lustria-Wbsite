import { productMarkup } from '../../src/utils/pageSchema.js'
import { notFoundMetadata, unavailableProductMetadata, productMetadata, renderMetadata, renderFallback, siteOrigin } from '../../src/utils/metadata.js'
import { parseProductCode, productUrl } from '../../src/utils/productCodes.js'
import { productDisplayName } from '../../src/utils/productNames.js'
import { queryConvex } from '../lib/queryConvex.js'

const withoutHeroPreloads = html => html.replace(/<link data-home-hero\b[^>]*>/g, '')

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
  return productNo === null
    ? queryConvex(deploymentUrl, 'products:getByLegacyId', { legacyId: id }, 2500)
    : queryConvex(deploymentUrl, 'products:getByNumber', { productNo }, 2500)
}

async function temporaryFailure(request, context) {
  const shell = await context.next()
  const headers = new Headers(shell.headers)
  for (const header of ['content-length', 'content-encoding', 'etag']) headers.delete(header)
  headers.set('cache-control', 'no-store')
  headers.set('retry-after', '60')
  const body = request.method === 'HEAD' ? null : renderMetadata(renderFallback(withoutHeroPreloads(await shell.text()), 'Product temporarily unavailable', 'Please try again shortly.'), unavailableProductMetadata)
  return new Response(body, { status: 503, headers })
}

export default async function productPage(request, context) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return context.next()
  const deploymentUrl = Netlify.env.get('VITE_CONVEX_URL')
  if (!deploymentUrl) return temporaryFailure(request, context)

  const url = new URL(request.url)
  let product
  try {
    const record = await findProduct(url.pathname, deploymentUrl)
    product = record && { ...record, name: productDisplayName(record) }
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
