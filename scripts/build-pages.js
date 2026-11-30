import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { loadEnv } from 'vite'
import { pageMetadata, notFoundMetadata, renderMetadata, renderFallback, siteOrigin, siteName, escapeHtml } from '../src/utils/metadata.js'
import { getWhatsappNumber } from '../src/utils/whatsappNumber.js'
import { businessContact } from '../src/utils/businessContact.js'
import { compactHeroImages, heroImageSizes, wideHeroImage, wideHeroMedia } from '../src/utils/heroImages.js'

const env = loadEnv('production', process.cwd())
const convexUrl = env.VITE_CONVEX_URL
if (!convexUrl || !URL.canParse(convexUrl)) {
  throw new Error('Set VITE_CONVEX_URL to the Convex deployment URL before building.')
}
const backend = new URL(convexUrl)
if (!['https:', 'http:'].includes(backend.protocol)) {
  throw new Error('VITE_CONVEX_URL must use HTTP or HTTPS.')
}
if (process.env.CONTEXT === 'production' && !getWhatsappNumber(env.VITE_WHATSAPP_NUMBER)) {
  throw new Error('Set VITE_WHATSAPP_NUMBER to the business number in international format before deploying.')
}
const index = await readFile('dist/index.html', 'utf8')
const heroPreloads = [
  ...compactHeroImages.map(({ media, srcSet }) =>
    `<link data-home-hero rel="preload" as="image" type="image/webp" media="${escapeHtml(media)}" imagesrcset="${srcSet}" imagesizes="${heroImageSizes}" fetchpriority="high">`),
  `<link data-home-hero rel="preload" as="image" href="${wideHeroImage}" media="${escapeHtml(wideHeroMedia)}" fetchpriority="high">`,
].join('\n')
const organizationId = siteOrigin + '/#organization'
const { telephone, email, locality, country, mapUrl } = businessContact(env)
const organization = { '@type': 'Organization', '@id': organizationId, name: siteName, url: siteOrigin + '/', logo: siteOrigin + '/logo.png',
  address: { '@type': 'PostalAddress', addressLocality: locality, addressCountry: 'LK' },
  ...(telephone && { telephone }), ...(email && { email }),
}
const homeSchema = { '@context': 'https://schema.org', '@graph': [
  { '@type': 'WebSite', '@id': siteOrigin + '/#website', name: siteName, alternateName: 'Lustria', url: siteOrigin + '/', publisher: { '@id': organizationId } },
  organization,
] }
const contactUrl = siteOrigin + '/contact'
const contactSchema = { '@context': 'https://schema.org', '@graph': [
  { '@type': 'ContactPage', '@id': contactUrl + '#page', url: contactUrl, name: pageMetadata['/contact'].title, about: { '@id': organizationId } },
  organization,
] }
const contactDetails = [
  telephone && `<p>Mobile <a href="tel:${escapeHtml(telephone)}">${escapeHtml(telephone)}</a></p>`,
  email && `<p>Email ${escapeHtml(email)}</p>`,
  `<p>${escapeHtml(locality)}, ${escapeHtml(country)} · <a href="${escapeHtml(mapUrl)}">Open in Google Maps</a></p>`,
].filter(Boolean).join('')
for (const [path, metadata] of Object.entries(pageMetadata)) {
  const dir = path === '/' ? 'dist' : 'dist' + path
  await mkdir(dir, { recursive: true })
  const heading = path === '/' ? siteName : metadata.title.slice(siteName.length + 3)
  const html = metadata.robots ? index : renderFallback(index, heading, metadata.description, path === '/contact' ? contactDetails : '')
  const page = path === '/' ? html.replace('</head>', `${heroPreloads}\n</head>`) : html
  const schema = path === '/' ? homeSchema : path === '/contact' ? contactSchema : null
  await writeFile(dir + '/index.html', renderMetadata(page, metadata, metadata.robots ? null : path, schema))
}
await writeFile('dist/404.html', renderMetadata(index, notFoundMetadata))
await writeFile('dist/robots.txt', (await readFile('public/robots.txt', 'utf8')).trimEnd() + '\nSitemap: ' + siteOrigin + '/sitemap.xml\n')

const websocket = new URL(backend)
websocket.protocol = backend.protocol === 'https:' ? 'wss:' : 'ws:'
const policy = [
  "default-src 'self'", "script-src 'self'", "object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'",
  "form-action 'self'", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com", `img-src 'self' data: blob: ${backend.origin}`,
  'frame-src https://www.google.com/maps',
  `connect-src 'self' ${backend.origin} ${websocket.origin}`,
].join('; ')
const headers = ['/*', '  Content-Security-Policy: ' + policy, '  X-Content-Type-Options: nosniff', '  X-Frame-Options: DENY', '  Referrer-Policy: strict-origin-when-cross-origin', '  Permissions-Policy: camera=(), microphone=(), geolocation=()']
if (process.env.CONTEXT && process.env.CONTEXT !== 'production') headers.push('  X-Robots-Tag: noindex')
headers.push('/assets/*', '  Cache-Control: public, max-age=31536000, immutable')
headers.push('/admin', '  X-Robots-Tag: noindex', '/admin/*', '  X-Robots-Tag: noindex')
await writeFile('dist/_headers', headers.join('\n') + '\n')
