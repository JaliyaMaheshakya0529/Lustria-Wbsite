import { notFoundMetadata, productMetadata, renderMetadata, renderFallback, siteOrigin } from '../../src/utils/metadata.js'
import { parseProductCode, productUrl } from '../../src/utils/productCodes.js'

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
  return new Response(request.method === 'HEAD' ? null : await shell.text(), { status: 503, headers })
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
    const html = renderFallback((await response.text()).replace('<link rel="preload" as="image" href="/bg-img.jpg">', ''), product?.name ?? metadata.title, metadata.description ?? '')
    const schema = product && { '@context': 'https://schema.org', '@type': 'Product',
      name: product.name, description: metadata.description, image: product.imageUrl,
      sku: path.split('/').pop(), url: new URL(path, siteOrigin).href }
    body = renderMetadata(html, metadata, path, schema)
  }
  return new Response(body, { status: product ? response.status : 404, headers })
}
