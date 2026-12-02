export const siteOrigin = 'https://lustriagems.com'
export const siteName = 'Lustria Gem & Jewellery'
const pageTitle = name => `${siteName} | ${name}`
export const homeDescription = 'Custom Pure Stirling silver jewellery made to order in Ja-Ela, Sri Lanka. Browse past designs or start with a reference photo, a favourite gemstone or an idea.'

export const pageMetadata = {
  '/': {
    title: pageTitle('Home'),
    description: homeDescription,
    image: '/bg-img.jpg',
    imageAlt: 'Pure Stirling silver jewellery set with coloured gemstones',
  },
  '/collection': {
    title: pageTitle('Collection'),
    description: 'Browse Pure Stirling silver rings, earrings and necklaces from Lustria. Order a design you love or ask about changing its gemstone, size or setting.',
  },
  '/gemstones': {
    title: pageTitle('Loose Gemstones'),
    description: 'Explore loose natural gemstones from Lustria. Browse by stone type and inquire about a gemstone for your next piece.',
  },
  '/about': {
    title: pageTitle('About Us'),
    description: 'Meet Lustria and discover our handcrafted Pure Stirling silver jewellery and natural gemstones.',
  },
  '/custom-order': { title: pageTitle('Custom Jewellery'), description: 'Start a custom Pure Stirling silver ring, necklace or pair of earrings with Lustria in Sri Lanka. Share an idea, gemstone or reference photo via WhatsApp.' },
  '/customer-care': { title: pageTitle('Customer Care'), description: 'Learn about made-to-order jewellery, Pure Stirling silver care and privacy at Lustria.' },
  '/contact': { title: pageTitle('Contact'), description: 'Call, WhatsApp or email Lustria Gem & Jewellery in Ja-Ela, Sri Lanka, about custom jewellery, natural gemstones or your order. Find us on Google Maps.' },
  '/admin': { title: pageTitle('Admin'), robots: 'noindex' },
}

export const notFoundMetadata = { title: pageTitle('Page Not Found'), robots: 'noindex' }
export const unavailableProductMetadata = { title: pageTitle('Product Unavailable'), robots: 'noindex' }

export function absoluteImageUrl(value) {
  if (!value) return undefined
  try {
    const url = new URL(value, siteOrigin)
    if (['https:', 'http:'].includes(url.protocol)) return url.href
  } catch { return undefined }
}

export function productMetadata(product) {
  const description = product.description?.trim().replace(/\s+/g, ' ')
    || (product.category === 'Gemstones'
      ? `Explore ${product.name}, a loose natural gemstone from Lustria in Sri Lanka. Inquire via WhatsApp for details.`
      : `Explore ${product.name} by Lustria in Sri Lanka. Order the design or ask about customising it via WhatsApp.`)
  const excerpt = description.length > 160 ? description.slice(0, 157).replace(/\s+\S*$/, '') + '…' : description
  return { title: pageTitle(product.name), description: excerpt, image: absoluteImageUrl(product.imageUrl), imageAlt: product.name, type: 'product' }
}

export function sharingTags({ title, description = '', image, imageAlt, type = 'website' }, url) {
  const resolvedImage = absoluteImageUrl(image)
  const socialImage = resolvedImage || (url && siteOrigin + '/logo.png')
  const alt = resolvedImage ? imageAlt : (socialImage && siteName)
  return [
    ['property', 'og:title', title], ['property', 'og:description', description],
    ['property', 'og:type', type], ['property', 'og:url', url], ['property', 'og:site_name', siteName],
    ['property', 'og:image', socialImage], ['property', 'og:image:alt', alt],
    ['name', 'twitter:card', resolvedImage ? 'summary_large_image' : 'summary'],
    ['name', 'twitter:title', title], ['name', 'twitter:description', description],
    ['name', 'twitter:image', socialImage], ['name', 'twitter:image:alt', alt],
  ]
}

export const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char])

export function renderMetadata(html, metadata, path, schema) {
  const { title, description = '', robots = 'index,follow' } = metadata
  const url = path && new URL(path, siteOrigin).href
  const tags = sharingTags(metadata, url).filter(([,, value]) => value)
    .map(([attribute, key, value]) => `<meta ${attribute}="${key}" content="${escapeHtml(value)}">`).join('')
  const canonical = url ? `<link rel="canonical" href="${escapeHtml(url)}">` : ''
  const data = schema ? `<script type="application/ld+json" data-page-schema="${escapeHtml(url)}">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>` : ''
  return html.replace(/<!--metadata-->[\s\S]*?<!--endmetadata-->/g, '')
    .replace('</head>', () => `<!--metadata-->${tags}${canonical}${data}<!--endmetadata--></head>`)
    .replace(/<title>.*?<\/title>/s, () => `<title>${escapeHtml(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, (_, prefix, suffix) => prefix + escapeHtml(description) + suffix)
    .replace(/(<meta name="robots" content=")[^"]*(")/, (_, prefix, suffix) => prefix + escapeHtml(robots) + suffix)
}

export function renderFallback(html, heading, description, details = '') {
  const links = '<nav><a href="/">Lustria</a> · <a href="/collection">Collection</a> · <a href="/gemstones">Gemstones</a> · <a href="/custom-order">Custom Jewellery</a> · <a href="/about">About</a> · <a href="/contact">Contact</a> · <a href="/customer-care">Customer care</a></nav>'
  return html.replace(/<div id="root">[\s\S]*?<\/div>/, () =>
    `<div id="root"><noscript><main><h1>${escapeHtml(heading)}</h1><p>${escapeHtml(description)}</p>${details}${links}</main></noscript></div>`)
}
