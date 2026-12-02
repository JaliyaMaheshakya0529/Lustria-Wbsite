import { productCode } from '../src/utils/productCodes.js'
import { jewelleryCategories } from '../src/utils/catalogue.js'

const words = value => value.toLowerCase().match(/lus-\d+|[\p{L}\p{N}]+/gu) ?? []

export function rankCollectionSearch(products, search, getDisplayCopy) {
  const queryWords = words(search?.trim().slice(0, 100) ?? '')
  const terms = [...new Set(queryWords)]
  if (!terms.length) return products
  const categories = jewelleryCategories.filter(category => {
    const plural = category.toLowerCase()
    return terms.includes(plural) || terms.includes(plural.slice(0, -1))
  })
  const phrase = ` ${queryWords.join(' ')} `
  const ranked = []

  for (const product of products) {
    if (categories.length && !categories.includes(product.category)) continue
    const copy = getDisplayCopy(product)
    const code = productCode(product.productNo)?.toLowerCase()
    const name = ` ${words(copy.name).join(' ')} `
    const fields = words([
      copy.name, product.name, product.category, product.gemstone,
      copy.metal, product.metal, code, code?.slice(4),
    ].join(' '))
    const exactWords = new Set(fields)
    const exact = terms.filter(term => exactWords.has(term)).length
    const matched = terms.filter(term => fields.some(word => word.startsWith(term))).length
    if (matched) {
      ranked.push({ product, matched, exact, phraseMatch: Number(name.includes(phrase)), codeMatch: Number(terms.includes(code)) })
    }
  }

  return ranked.sort((a, b) => b.codeMatch - a.codeMatch || b.matched - a.matched
    || b.exact - a.exact || b.phraseMatch - a.phraseMatch).map(result => result.product)
}
