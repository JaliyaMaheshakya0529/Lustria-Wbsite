import { renderFallback, renderMetadata, escapeHtml, siteOrigin } from '../../src/utils/metadata.js'
import { catalogueMetadata } from '../../src/utils/pageSchema.js'
import { cataloguePagePath, redirectRetiredCatalogue } from '../../src/utils/catalogue.js'
import { productUrl } from '../../src/utils/productCodes.js'
import { queryConvex } from '../lib/queryConvex.js'

export default async function cataloguePage(request, context) {
  if (!['GET', 'HEAD'].includes(request.method)) return context.next()
  const url = new URL(request.url)
  if (redirectRetiredCatalogue(url)) return Response.redirect(url, 301)
  const path = url.pathname.replace(/\/+$/, '')
  // Let the interactive catalogue handle searches, filters and sorting.
  if (['category', 'q', 'min', 'max', 'gem', 'sort'].some(key => url.searchParams.has(key))) return context.next()
  const canonical = cataloguePagePath(path, url.searchParams)
  const page = Number(new URL(canonical, siteOrigin).searchParams.get('page') || 1)
  const shell = await context.next()
  if (!shell.ok) return shell
  let products, nextPage
  try {
    const backend = Netlify.env.get('VITE_CONVEX_URL')
    if (path === '/collection') {
      const result = await queryConvex(backend, 'products:collectionPage', { page, sort: 'collection' }, 2500)
      if (page !== result.page) return Response.redirect(new URL(cataloguePagePath(path, new URLSearchParams({ page: result.page })), url), 301)
      products = result.items
      nextPage = page < result.pages
    } else {
      const result = await queryConvex(backend, 'products:listCollection', { category: 'Gemstones', sort: 'featured', paginationOpts: { numItems: 24, cursor: null } }, 2500)
      products = result.page
    }
    if (!Array.isArray(products)) throw new Error('Catalogue is unavailable')
  } catch {
    if (page === 1) return shell
    return new Response(request.method === 'HEAD' ? null : 'Catalogue temporarily unavailable', { status: 503, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } })
  }
  const { metadata, schema } = catalogueMetadata(path, canonical, {})
  const links = products.map(item => '<li><a href="' + escapeHtml(productUrl(item)) + '">' + escapeHtml(item.name) + '</a></li>')
  const previous = page === 2 ? path : path + '?page=' + (page - 1)
  const navigation = [page > 1 && '<a href="' + previous + '">Previous page</a>', nextPage && '<a href="' + path + '?page=' + (page + 1) + '">Next page</a>'].filter(Boolean).join(' ')
  const details = '<ul>' + links.join('') + '</ul>' + navigation
  const headers = new Headers(shell.headers)
  for (const key of ['content-length', 'content-encoding', 'etag']) headers.delete(key)
  headers.set('cache-control', 'public, max-age=0, must-revalidate')
  const heading = path === '/gemstones' ? 'Loose Natural Gemstones' : 'Silver Jewellery Collection'
  const body = request.method === 'HEAD' ? null : renderMetadata(renderFallback(await shell.text(), heading, metadata.description, details), metadata, canonical, schema)
  return new Response(body, { headers })
}
