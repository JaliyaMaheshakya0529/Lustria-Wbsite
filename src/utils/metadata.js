export const siteOrigin = 'https://lustriagems.com'

export const pageMetadata = {
  '/': {
    title: 'Lustria Gem & Jewellery | Custom Sterling Silver Jewellery in Sri Lanka',
    description: 'Explore made-to-order sterling silver jewellery with natural gemstones from Lustria in Ja-Ela, Sri Lanka.',
  },
  '/collection': {
    title: 'Lustria Gem & Jewellery | Collection',
    description: 'Explore Lustria rings, earrings, necklaces and natural gemstones. Filter by jewellery type or gemstone.',
  },
  '/jewellery': {
    title: 'Sterling Silver Jewellery | Lustria',
    description: 'Browse handcrafted sterling silver rings, earrings and necklaces set with natural gemstones from Lustria.',
  },
  '/gemstones': {
    title: 'Loose Natural Gemstones | Lustria',
    description: 'Explore loose natural gemstones from Lustria. Browse by stone type and inquire about a gemstone for your next piece.',
  },
  '/about': {
    title: 'Lustria Gem & Jewellery | About Us',
    description: 'Meet Lustria and discover our handcrafted sterling silver jewellery and natural gemstones.',
  },
  '/custom-order': { title: 'Custom Jewellery Inquiry | Lustria', description: 'See how Lustria makes custom sterling silver jewellery and share your design idea.' },
  '/customer-care': { title: 'Customer Care | Lustria', description: 'Learn about made-to-order jewellery, sterling silver care and privacy at Lustria.' },
  '/admin': { title: 'Lustria Admin', robots: 'noindex' },
}

export const notFoundMetadata = { title: 'Page Not Found | Lustria', robots: 'noindex' }

export function productMetadata(product) {
  const description = product.description?.trim().replace(/\s+/g, ' ')
    || `Explore ${product.name}, handcrafted jewellery from Lustria.`
  return { title: `${product.name} | Lustria`, description: description.slice(0, 160), image: product.imageUrl, type: 'product' }
}

export const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char])

export function renderMetadata(html, { title, description = '', robots = 'index,follow', image, type = 'website' }, path, schema) {
  const url = path && new URL(path, siteOrigin).href
  const tags = [
    ['og:title', title], ['og:description', description], ['og:type', type], ['og:url', url],
    ['og:image', image || (url && siteOrigin + '/logo.png')],
  ].filter(([,value]) => value).map(([key,value]) => `<meta property="${key}" content="${escapeHtml(value)}">`).join('')
  const canonical = url ? `<link rel="canonical" href="${escapeHtml(url)}">` : ''
  const data = schema ? `<script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>` : ''
  return html.replace(/<!--metadata-->[\s\S]*?<!--endmetadata-->/g, '')
    .replace('</head>', () => `<!--metadata-->${tags}${canonical}${data}<!--endmetadata--></head>`)
    .replace(/<title>.*?<\/title>/s, () => `<title>${escapeHtml(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, (_, prefix, suffix) => prefix + escapeHtml(description) + suffix)
    .replace(/(<meta name="robots" content=")[^"]*(")/, (_, prefix, suffix) => prefix + escapeHtml(robots) + suffix)
}

export function renderFallback(html, heading, description) {
  const links = '<nav><a href="/">Lustria</a> · <a href="/jewellery">Jewellery</a> · <a href="/gemstones">Gemstones</a> · <a href="/custom-order">Custom Jewellery</a> · <a href="/about">About</a> · <a href="/customer-care">Customer care</a></nav>'
  return html.replace(/<div id="root">[\s\S]*?<\/div>/, () =>
    `<div id="root"><noscript><main><h1>${escapeHtml(heading)}</h1><p>${escapeHtml(description)}</p>${links}</main></noscript></div>`)
}
