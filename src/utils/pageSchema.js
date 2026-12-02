import { escapeHtml, pageMetadata, siteOrigin, siteName } from './metadata.js'
import { businessContact } from './businessContact.js'
import { productCode } from './productCodes.js'
import { gemstoneCategory } from './catalogue.js'

export function staticPageSchema(path, env) {
  const metadata = pageMetadata[path]
  if (!metadata || metadata.robots) return null
  const url = siteOrigin + path
  const orgId = siteOrigin + '/#organization'
  const websiteId = siteOrigin + '/#website'
  const { locality, telephone, email, mapUrl } = businessContact(env)
  const types = { '/collection': 'CollectionPage', '/gemstones': 'CollectionPage', '/about': 'AboutPage', '/contact': 'ContactPage' }
  const graph = [{ '@type': types[path] || 'WebPage', '@id': url + '#page', url, name: metadata.title,
    description: metadata.description, inLanguage: 'en-LK', isPartOf: { '@id': websiteId }, about: { '@id': orgId } }]
  if (path === '/') graph.push({ '@type': 'WebSite', '@id': websiteId, name: siteName, alternateName: 'Lustria', url, publisher: { '@id': orgId } })
  if (['/', '/about', '/contact'].includes(path)) graph.push({
    '@type': 'JewelryStore', '@id': orgId, name: siteName, url: siteOrigin + '/', logo: siteOrigin + '/logo.png',
    address: { '@type': 'PostalAddress', addressLocality: locality, addressCountry: 'LK' }, hasMap: mapUrl,
    ...(telephone && { telephone }), ...(email && { email }),
  })
  return { '@context': 'https://schema.org', '@graph': graph }
}

export function catalogueMetadata(path, canonical, env) {
  const metadata = { ...pageMetadata[path] }
  const url = new URL(canonical, siteOrigin)
  const page = url.searchParams.get('page')
  if (page) metadata.title += ' | Page ' + page
  const schema = staticPageSchema(path, env)
  Object.assign(schema['@graph'][0], { name: metadata.title, url: url.href, '@id': url.href + '#page' })
  return { metadata, schema }
}

export function productMarkup(product, metadata, url) {
  const isGemstone = product.category === gemstoneCategory
  const cataloguePath = isGemstone ? '/gemstones' : '/collection'
  const catalogueName = isGemstone ? 'Loose Gemstones' : 'Collection'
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
