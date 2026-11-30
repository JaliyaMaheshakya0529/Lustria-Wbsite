export const gemstoneCategory = 'Gemstones'
export const jewelleryCategories = ['Rings', 'Earrings', 'Necklaces']
export const cataloguePaths = ['/collection', '/jewellery', '/gemstones']

export function jewelleryCategoryHref(category) {
  return `/jewellery?category=${encodeURIComponent(category)}`
}
