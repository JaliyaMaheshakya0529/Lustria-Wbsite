import { useEffect } from 'react'
import { sharingTags, siteOrigin } from '../utils/metadata'

export default function usePageMetadata(metadata, path = window.location.pathname, schema = null) {
  const { title, description = '', robots = 'index,follow', type = 'website', image, imageAlt } = metadata ?? {}
  const json = schema && JSON.stringify(schema)
  useEffect(() => {
    if (!title) return
    const url = new URL(path.replace(/\/+$/, '') || '/', siteOrigin).href
    document.title = title
    document.querySelector('meta[name="description"]')?.setAttribute('content', description)
    document.querySelector('meta[name="robots"]')?.setAttribute('content', robots)
    let canonical = document.querySelector('link[rel="canonical"]')
    const indexable = !robots.includes('noindex')
    if (!indexable) canonical?.remove()
    else {
      if (!canonical) {
        canonical = document.createElement('link')
        canonical.rel = 'canonical'
        document.head.append(canonical)
      }
      canonical.href = url
    }
    for (const [attribute, key, value] of sharingTags({ title, description, type, image, imageAlt }, indexable ? url : null)) {
      let tag = document.querySelector(`meta[${attribute}="${key}"]`)
      if (!value) {
        tag?.remove()
        continue
      }
      if (!tag) {
        tag = document.createElement('meta')
        tag.setAttribute(attribute, key)
        document.head.append(tag)
      }
      tag.content = value
    }
    let data = document.querySelector('script[data-page-schema]')
    if (indexable && json) {
      if (!data) {
        data = document.createElement('script')
        data.type = 'application/ld+json'
        document.head.append(data)
      }
      data.dataset.pageSchema = url
      data.textContent = json
    } else if (data && (!indexable || data.dataset.pageSchema !== url)) data.remove()
  }, [title, description, robots, type, image, imageAlt, path, json])
}
