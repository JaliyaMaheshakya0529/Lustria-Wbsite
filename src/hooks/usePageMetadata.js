import { useEffect } from 'react'
import { siteOrigin } from '../utils/metadata'

export default function usePageMetadata(metadata, path = window.location.pathname) {
  const { title, description = '', robots = 'index,follow', type = 'website', image } = metadata ?? {}
  useEffect(() => {
    if (!title) return
    const url = new URL(path.replace(/\/+$/, '') || '/', siteOrigin).href
    document.title = title
    document.querySelector('meta[name="description"]')?.setAttribute('content', description)
    document.querySelector('meta[name="robots"]')?.setAttribute('content', robots)
    let canonical = document.querySelector('link[rel="canonical"]')
    if (robots.includes('noindex')) canonical?.remove()
    else {
      if (!canonical) {
        canonical = document.createElement('link')
        canonical.rel = 'canonical'
        document.head.append(canonical)
      }
      canonical.href = url
    }
    for (const [key, value] of Object.entries({ title, description, type, url, image: image || siteOrigin + '/logo.png' })) {
      let tag = document.querySelector(`meta[property="og:${key}"]`)
      if (!tag) {
        tag = document.createElement('meta')
        tag.setAttribute('property', 'og:' + key)
        document.head.append(tag)
      }
      tag.content = value
    }
    const data = document.querySelector('script[type="application/ld+json"]')
    if (data && new URL(JSON.parse(data.textContent).url).href !== url) data.remove()
  }, [title, description, robots, type, image, path])
}
