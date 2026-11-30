import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { loadEnv } from 'vite'
import { pageMetadata, notFoundMetadata, renderMetadata, renderFallback, siteOrigin, escapeHtml } from '../src/utils/metadata.js'
import { getWhatsappNumber } from '../src/utils/whatsappNumber.js'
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
    `<link rel="preload" as="image" type="image/webp" media="${escapeHtml(media)}" imagesrcset="${srcSet}" imagesizes="${heroImageSizes}" fetchpriority="high">`),
  `<link rel="preload" as="image" href="${wideHeroImage}" media="${escapeHtml(wideHeroMedia)}" fetchpriority="high">`,
].join('\n')
const organization = { '@context': 'https://schema.org', '@type': 'Organization', name: 'Lustria Gem & Jewellery', url: siteOrigin, logo: siteOrigin + '/logo.png', address: { '@type': 'PostalAddress', addressLocality: 'Ja-Ela', addressCountry: 'LK' } }
for (const [path, metadata] of Object.entries(pageMetadata)) {
  const dir = path === '/' ? 'dist' : 'dist' + path
  await mkdir(dir, { recursive: true })
  const html = metadata.robots ? index : renderFallback(index, metadata.title.split(' | ')[0], metadata.description)
  const page = path === '/' ? html.replace('</head>', `${heroPreloads}\n</head>`) : html
  await writeFile(dir + '/index.html', renderMetadata(page, metadata, metadata.robots ? null : path, path === '/' ? organization : null))
}
await writeFile('dist/404.html', renderMetadata(index, notFoundMetadata))
await writeFile('dist/robots.txt', (await readFile('public/robots.txt', 'utf8')).trimEnd() + '\nSitemap: ' + siteOrigin + '/sitemap.xml\n')

const websocket = new URL(backend)
websocket.protocol = backend.protocol === 'https:' ? 'wss:' : 'ws:'
const policy = [
  "default-src 'self'", "script-src 'self'", "object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'",
  "form-action 'self'", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com", `img-src 'self' data: blob: ${backend.origin}`,
  `connect-src 'self' ${backend.origin} ${websocket.origin}`,
].join('; ')
const headers = ['/*', '  Content-Security-Policy: ' + policy, '  X-Content-Type-Options: nosniff', '  X-Frame-Options: DENY', '  Referrer-Policy: strict-origin-when-cross-origin', '  Permissions-Policy: camera=(), microphone=(), geolocation=()']
if (process.env.CONTEXT && process.env.CONTEXT !== 'production') headers.push('  X-Robots-Tag: noindex')
headers.push('/assets/*', '  Cache-Control: public, max-age=31536000, immutable')
await writeFile('dist/_headers', headers.join('\n') + '\n')
