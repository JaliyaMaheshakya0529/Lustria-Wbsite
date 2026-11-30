import { productUrl } from '../../src/utils/productCodes.js'
import { pageMetadata, siteOrigin as origin } from '../../src/utils/metadata.js'
export default async function sitemap() {
  const backend = Netlify.env.get('VITE_CONVEX_URL')
  try {
    const response = await fetch(new URL('/api/query',backend), {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({path:'products:sitemapEntries',args:{},format:'json'}),signal:AbortSignal.timeout(5000)})
    if (!response.ok) throw new Error()
    const {value} = await response.json()
    const pages = Object.keys(pageMetadata).filter(path => !pageMetadata[path].robots)
    const paths = [...pages, ...value.map(productUrl)]
    return new Response('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + paths.map(path => '<url><loc>'+origin+path+'</loc></url>').join('')+'</urlset>',{headers:{'Content-Type':'application/xml','Cache-Control':'public, max-age=300'}})
  } catch { return new Response('Catalogue temporarily unavailable',{status:503}) }
}
