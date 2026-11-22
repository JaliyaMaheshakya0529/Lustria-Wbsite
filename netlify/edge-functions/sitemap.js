import { productUrl } from '../../src/utils/productCodes.js'
export default async function sitemap(request) {
  const origin = new URL(request.url).origin
  const backend = Netlify.env.get('VITE_CONVEX_URL')
  try {
    const response = await fetch(new URL('/api/query',backend), {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({path:'products:list',args:{},format:'json'}),signal:AbortSignal.timeout(5000)})
    if (!response.ok) throw new Error()
    const {value} = await response.json()
    const paths = ['/', '/collection','/about','/custom-order','/customer-care', ...value.map(productUrl)]
    return new Response('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + paths.map(path => '<url><loc>'+origin+path+'</loc></url>').join('')+'</urlset>',{headers:{'Content-Type':'application/xml','Cache-Control':'public, max-age=300'}})
  } catch { return new Response('Catalogue temporarily unavailable',{status:503}) }
}
