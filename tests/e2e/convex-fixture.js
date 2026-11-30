const baseProduct = {
  gemstone: 'Sapphire', metal: 'Sterling Silver', description: 'Handcrafted jewellery.',
  imageId: 'fixture-image', imageUrl: '/logo.png', available: true, featured: false, revision: 0,
}

export async function mockCatalogue(context, { unavailable = () => false, withGemstones = false, legacy = false, queryError = () => null, analyticsPages = [] } = {}) {
  const products = [
    { ...baseProduct, _id: 'ring', productNo: 50, name: 'Silver Ring', category: 'Rings', price: 1000, featured: true },
    { ...baseProduct, _id: 'pendant', productNo: 51, name: 'Sapphire Pendant', category: 'Necklaces', price: 5000 },
    { ...baseProduct, _id: 'earrings', productNo: 52, name: 'Sapphire Earrings', category: 'Earrings', price: 9000 },
    { ...baseProduct, _id: 'hidden', productNo: 53, name: 'Hidden Ring', category: 'Rings', price: 7000, available: false },
  ]
  if (withGemstones) {
    products.push(
      { ...baseProduct, _id: 'sapphire', productNo: 54, name: 'Loose Blue Sapphire', category: 'Gemstones', price: 4500, weight: '1.2 ct' },
      { ...baseProduct, _id: 'garnet', productNo: 55, name: 'Loose Red Garnet', gemstone: 'Garnet', category: 'Gemstones', price: 2500 },
    )
  }
  const calls = []
  const tokens = () => {
    const iat = Math.floor(Date.now() / 1000)
    const payload = Buffer.from(JSON.stringify({ iat, exp: iat + 3600 })).toString('base64url')
    return { token: 'fixture.' + payload + '.signature', refreshToken: 'fixture-refresh' }
  }
  await context.route('https://catalogue.example.invalid/api/action', async route => {
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': 'content-type, convex-client',
      'access-control-allow-methods': 'POST, OPTIONS',
    }
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    return route.fulfill({ headers, json: { status: 'success', value: { tokens: tokens() }, logLines: [] } })
  })
  const getResult = (path, args) => {
    const visible = products.filter(product => product.available)
    switch (path) {
      case 'products:listFeatured': return visible.filter(product => product.featured)
      case 'products:getByNumber': return visible.find(product => product.productNo === args.productNo) ?? null
      case 'products:getByLegacyId': return null
      case 'products:collectionFacets': return visible.map(({ category, gemstone }) => ({ category, gemstone, count: 1 }))
      case 'products:collectionPriceBounds': {
        const prices = visible.filter(product => args.looseGemstones === undefined ||
          (product.category === 'Gemstones') === args.looseGemstones).map(product => product.price)
        return prices.length ? { min: Math.min(...prices), max: Math.max(...prices) } : null
      }
      case 'products:listCollection': {
        const page = visible.filter(product =>
          (!args.category || product.category === args.category) &&
          (!args.excludeGemstones || product.category !== 'Gemstones') &&
          (!args.gemstone || product.gemstone === args.gemstone) &&
          product.price >= (args.minPrice ?? 0) && product.price <= (args.maxPrice ?? Infinity) &&
          (!args.search || product.name.toLowerCase().includes(args.search.toLowerCase())))
        if (args.sort === 'price-low') page.sort((a, b) => a.price - b.price)
        if (args.sort === 'price-high') page.sort((a, b) => b.price - a.price)
        return { page: page.slice(0, args.paginationOpts.numItems), isDone: true, continueCursor: '' }
      }
      case 'products:adminStatus': return true
      case 'products:listAdmin': return products
      case 'analytics:overview': return { totalViews: 0, todayViews: 0, weekViews: 0, uniqueSessions: 0, daily: [], pages: analyticsPages, handoffs: { product: 0, custom: 0, general: 0 } }
      default: throw new Error('Unexpected fixture query ' + path)
    }
  }

  await context.routeWebSocket(url => url.hostname === 'catalogue.example.invalid', socket => {
    const queries = new Map()
    let timestamp = 0n
    let version = { querySet: 0, identity: 0, ts: 'AAAAAAAAAAA=' }
    const send = message => socket.send(JSON.stringify(message))
    const nextTimestamp = () => {
      const buffer = Buffer.alloc(8)
      buffer.writeBigUInt64LE(++timestamp)
      return buffer.toString('base64')
    }
    const transition = (modifications, changes = {}) => {
      const endVersion = { ...version, ts: nextTimestamp(), ...changes }
      send({ type: 'Transition', startVersion: version, endVersion, modifications })
      version = endVersion
    }
    const result = ({ queryId, udfPath, args }) => {
      let error = queryError(udfPath, args[0])
      if (legacy) {
        const extraField = ['looseGemstones', 'excludeGemstones'].find(key => Object.hasOwn(args[0], key))
        if (extraField) error = `ArgumentValidationError: Object contains extra field \`${extraField}\` that is not in the validator.`
      }
      return error
        ? { type: 'QueryFailed', queryId, errorMessage: error, errorData: null, logLines: [], journal: null }
        : { type: 'QueryUpdated', queryId, value: getResult(udfPath, args[0]), logLines: [], journal: null }
    }
    socket.onMessage(raw => {
      const message = JSON.parse(raw)
      if (message.type === 'ModifyQuerySet') {
        if (unavailable()) return
        const modifications = message.modifications.map(change => {
          if (change.type === 'Remove') {
            queries.delete(change.queryId)
            return { type: 'QueryRemoved', queryId: change.queryId }
          }
          queries.set(change.queryId, change)
          calls.push({ path: change.udfPath, args: change.args[0] })
          return result(change)
        })
        transition(modifications, { querySet: message.newVersion })
      } else if (message.type === 'Authenticate') {
        transition([], { identity: message.baseVersion + 1 })
      } else if (message.type === 'Action' && message.udfPath === 'auth:signIn') {
        send({
          type: 'ActionResponse', requestId: message.requestId, success: true, logLines: [],
          result: { tokens: tokens() },
        })
      } else if (message.type === 'Mutation') {
        const [args] = message.args
        calls.push({ path: message.udfPath, args })
        let value = null
        if (message.udfPath === 'products:assignLegacyNumbers') value = { assigned: 0, remaining: 0 }
        if (message.udfPath === 'products:update') {
          const product = products.find(item => item._id === args.id)
          Object.assign(product, args, { revision: product.revision + 1 })
        }
        send({ type: 'MutationResponse', requestId: message.requestId, success: true, result: value,
          logLines: [], ts: version.ts })
        if (message.udfPath === 'products:update') {
          transition([...queries.values()].map(result))
        }
      }
    })
  })
  return calls
}
