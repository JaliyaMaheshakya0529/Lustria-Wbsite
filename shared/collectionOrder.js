export function uploadOrder(a, b) {
  const time = a.createdAt - b.createdAt || a._creationTime - b._creationTime
  if (time) return time
  const left = a.orderingCode ?? a._id
  const right = b.orderingCode ?? b._id
  return left < right ? -1 : left > right ? 1 : 0
}

export function compareCollectionPins(a, b) {
  return Number(Boolean(b.pinnedInCollection)) - Number(Boolean(a.pinnedInCollection))
}

export function arrangedOrder(savedIds = []) {
  const positions = new Map(savedIds.map((id, i) => [id, i]))
  return (a, b) => (positions.get(a._id) ?? Infinity) - (positions.get(b._id) ?? Infinity) || uploadOrder(a, b)
}

export function collectionOrder(savedIds) {
  const compare = arrangedOrder(savedIds)
  return (a, b) => compareCollectionPins(a, b) || compare(a, b)
}

export const COLLECTION_PAGE_SIZE = 24
