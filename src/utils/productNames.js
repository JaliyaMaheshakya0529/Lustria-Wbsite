const uploadId = /^[a-f0-9]{8}(?:[-_ ]?[a-f0-9]{4}){3}[-_ ]?[a-f0-9]{12}$/i

export function isUploadId(name) {
  return uploadId.test(name.trim())
}

const pieceNames = {
  Rings: 'Ring',
  Earrings: 'Earrings',
  Necklaces: 'Necklace',
  Bracelets: 'Bracelet',
}

export function productDisplayName({ name, gemstone, category }) {
  if (!isUploadId(name)) return name

  const stone = gemstone?.trim()
  const specifiedStone = stone && stone.toLowerCase() !== 'other' ? stone : ''
  if (category === 'Gemstones') return specifiedStone || 'Loose Gemstone'
  return [specifiedStone, Object.hasOwn(pieceNames, category) ? pieceNames[category] : 'Jewellery']
    .filter(Boolean).join(' ')
}
