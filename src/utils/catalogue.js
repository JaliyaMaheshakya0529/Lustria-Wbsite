export const gemstoneCategory = 'Gemstones'
export const jewelleryCategories = ['Rings', 'Earrings', 'Necklaces']
export const cataloguePaths = ['/jewellery', '/gemstones']

export function redirectRetiredCatalogue(url) {
  if (url.pathname.replace(/\/+$/, '') !== '/collection') return false
  const gemstones = url.searchParams.get('category') === gemstoneCategory
  url.pathname = gemstones ? '/gemstones' : '/jewellery'
  if (gemstones) url.searchParams.delete('category')
  return true
}

export function jewelleryCategoryHref(category) {
  return `/jewellery?category=${encodeURIComponent(category)}`
}
