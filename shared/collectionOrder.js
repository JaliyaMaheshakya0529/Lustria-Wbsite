export function uploadOrder(a, b) {
  const time = a.createdAt - b.createdAt || a._creationTime - b._creationTime
  if (time) return time
  return compareCodes(a, b)
}

function compareCodes(a, b) {
  const left = a.orderingCode ?? a._id
  const right = b.orderingCode ?? b._id
  return left < right ? -1 : left > right ? 1 : 0
}

export function compareCollectionPins(a, b) {
  return Number(Boolean(b.pinnedInCollection)) - Number(Boolean(a.pinnedInCollection))
}

// Sri Lanka calendar days, with midnight at 18:30 UTC.
const uploadDay = product => Math.floor(((product.createdAt ?? product._creationTime) + 330 * 60000) / 86400000)

function shuffleRank(product, position) {
  const key = product.orderingCode ?? product._id
  let hash = position + 0x811c9dc5
  for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 0x01000193)
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b)
  return (hash ^ (hash >>> 13)) >>> 0
}

/** @template {{ _id: string, createdAt?: number, _creationTime: number, category: string, orderingCode?: string, collectionSlot?: number }} T
 * @param {T[]} products
 * @returns {T[]}
 */
export function mixCollectionGroup(products) {
  const days = new Map()
  for (const product of [...products].sort((a, b) => uploadDay(a) - uploadDay(b) || compareCodes(a, b))) {
    const day = uploadDay(product)
    if (!days.has(day)) days.set(day, new Map())
    const categories = days.get(day)
    if (!categories.has(product.category)) categories.set(product.category, [])
    categories.get(product.category).push(product)
  }

  const mixed = []
  let previousCategory
  for (const categories of days.values()) {
    const queues = [...categories].map(([category, items]) => ({ category, items, next: 0 }))
    let remaining = queues.reduce((total, queue) => total + queue.items.length, 0)
    let position = 0
    while (queues.length) {
      const candidates = queues.map(queue => {
        // Count repeats that would be unavoidable after taking this piece.
        const futureRepeats = Math.max(0, ...queues.map(other => {
          const chosen = Number(other === queue)
          const count = other.items.length - other.next - chosen
          return 2 * count - remaining + chosen
        }))
        const repeat = Number(queue.category === previousCategory)
        return { queue, repeat, cost: repeat + futureRepeats, rank: shuffleRank(queue.items[queue.next], position) }
      })
      candidates.sort((a, b) => a.cost - b.cost || a.repeat - b.repeat || a.rank - b.rank)
      const queue = candidates[0].queue
      mixed.push(queue.items[queue.next++])
      previousCategory = queue.category
      if (queue.next === queue.items.length) queues.splice(queues.indexOf(queue), 1)
      remaining--
      position++
    }
  }

  const placed = mixed.filter(p => p.collectionSlot !== undefined)
    .sort((a, b) => a.collectionSlot - b.collectionSlot || compareCodes(a, b))
  const slots = new Map()
  let nextSlot = 0
  for (const [index, product] of placed.entries()) {
    // Reserve room for other placements when a group shrinks.
    const slot = Math.max(nextSlot, Math.min(product.collectionSlot, mixed.length - placed.length + index))
    slots.set(slot, product)
    nextSlot = slot + 1
  }
  const automatic = mixed.filter(p => p.collectionSlot === undefined)
  let nextAutomatic = 0
  return mixed.map((_, index) => slots.get(index) ?? automatic[nextAutomatic++])
}

/** @template {{ _id: string, createdAt?: number, _creationTime: number, category: string, available: boolean, pinnedInCollection?: boolean, orderingCode?: string, collectionSlot?: number }} T
 * @param {T[]} products
 * @returns {T[]}
 */
export function collectionOrder(products) {
  const published = products.filter(p => p.available && p.category !== 'Gemstones')
  return [
    ...mixCollectionGroup(published.filter(p => p.pinnedInCollection)),
    ...mixCollectionGroup(published.filter(p => !p.pinnedInCollection)),
  ]
}

export const DEFAULT_PIN_LABEL = "Pinned"
export const PIN_LABEL_LIMIT = 40
export const COLLECTION_PAGE_SIZE = 24
