import { parseProductCode, productCode } from './productCodes.js'

export const shortlistPath = '/shortlist'
export const shortlistLimit = 20
export const shortlistStorageKey = 'lustria-shortlist'

export function shortlistIds(values) {
  if (!Array.isArray(values)) return []
  return [...new Set(values.filter(value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(value)))]
    .slice(0, shortlistLimit)
}

export function readSavedShortlist() {
  try {
    return shortlistIds(JSON.parse(window.localStorage.getItem(shortlistStorageKey)))
  } catch {
    return null
  }
}

export function sharedShortlistIds(hash) {
  const items = new URLSearchParams(hash.slice(1)).get('items')
  if (items === null) return null
  return shortlistIds(items.split(',').map(id => productCode(parseProductCode(id)) || id))
}

export function shortlistShareUrl(products, origin) {
  const url = new URL(shortlistPath, origin)
  url.hash = 'items=' + products.map(product => productCode(product.productNo) || product._id).join(',')
  return url.href
}
