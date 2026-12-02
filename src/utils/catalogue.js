export const gemstoneCategory = 'Gemstones'
export const jewelleryCategories = ['Rings', 'Earrings', 'Necklaces']
export const cataloguePaths = ['/collection', '/gemstones']

export function redirectRetiredCatalogue(url) {
  const path = url.pathname.replace(/\/+$/, '')
  const gemstones = url.searchParams.get('category') === gemstoneCategory
  if (path !== '/jewellery' && !(path === '/collection' && gemstones)) return false
  url.pathname = gemstones ? '/gemstones' : '/collection'
  if (gemstones) url.searchParams.delete('category')
  return true
}

export function jewelleryCategoryHref(category) {
  return `/collection?category=${encodeURIComponent(category)}`
}
