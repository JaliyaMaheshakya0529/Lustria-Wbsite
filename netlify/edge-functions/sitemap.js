import { productUrl } from '../../src/utils/productCodes.js'
import { escapeHtml, pageMetadata, siteOrigin } from '../../src/utils/metadata.js'

export default async function sitemap(request) {
  const isHead = request.method === 'HEAD'
  try {
    const backend = Netlify.env.get('VITE_CONVEX_URL')
    const response = await fetch(new URL('/api/query', backend), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: 'products:sitemapEntries', args: {}, format: 'json' }),
      signal: AbortSignal.timeout(5000),
    })
    if (!response.ok) throw new Error('Product sitemap lookup failed')
    const { status, value } = await response.json()
    if (status !== 'success' || !Array.isArray(value)) throw new Error('Invalid product sitemap response')

    const paths = new Set(Object.keys(pageMetadata).filter(path => !pageMetadata[path].robots?.includes('noindex')))
    for (const entry of value) {
      const path = productUrl(entry)
      if (path !== '/product/') paths.add(path)
    }
    const urls = [...paths].map(path => `  <url><loc>${escapeHtml(new URL(path, siteOrigin).href)}</loc></url>`)
    const xml = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...urls, '</urlset>'].join('\n')
    return new Response(isHead ? null : xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=300' } })
  } catch {
    return new Response(isHead ? null : 'Catalogue temporarily unavailable', { status: 503, headers: { 'Cache-Control': 'no-store', 'Retry-After': '60' } })
  }
}
