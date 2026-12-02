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

export function cataloguePagePath(path, params) {
  const page = Number(params.get('page'))
  const filtered = ['category', 'q', 'min', 'max', 'gem', 'sort'].some(key => params.has(key))
  return path === '/collection' && !filtered && Number.isSafeInteger(page) && page > 1
    ? path + '?page=' + page : path
}
