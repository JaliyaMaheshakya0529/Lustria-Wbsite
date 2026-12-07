import { useMemo, useRef, useState } from 'react'
import { useQueries } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { CatalogueLoading } from '../components/CatalogueData'
import LoadingImage from '../components/LoadingImage'
import { LoadingStatus } from '../components/Skeleton'
import ShortlistButton, { HeartIcon } from '../components/ShortlistButton'
import { useInquiryTracking } from '../hooks/useInquiryTracking'
import useShortlist from '../hooks/useShortlist'
import { whatsappLink } from '../utils/inquiries'
import { followLink } from '../utils/navigation'
import { parseProductCode, productCode, productUrl } from '../utils/productCodes'
import { productDisplayName } from '../utils/productNames'
import { sharedShortlistIds, shortlistPath, shortlistShareUrl } from '../utils/shortlist'

const priceFormatter = new Intl.NumberFormat('en-LK', { maximumFractionDigits: 2 })

function ShortlistActions({ products, shareUrl }) {
  const track = useInquiryTracking()
  const [copyStatus, setCopyStatus] = useState('')
  const [showLink, setShowLink] = useState(false)
  const message = [
    'Hello Lustria, I’d like to ask about these pieces:',
    ...products.map(product => productCode(product.productNo) || product.name.slice(0, 45)),
    shareUrl,
  ].join('\n')
  const inquiryUrl = whatsappLink(message)
  const listedTotal = products.reduce((total, product) => total + product.price, 0)

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setShowLink(false)
      setCopyStatus('Shortlist link copied.')
    } catch {
      setShowLink(true)
      setCopyStatus('Select and copy the shortlist link below.')
    }
  }

  return (
    <>
      <dl className="shortlist-total">
        <dt>Listed total</dt>
        <dd>LKR {priceFormatter.format(listedTotal)}</dd>
      </dl>
      <div className="shortlist-actions">
        {inquiryUrl && <a className="btn-primary" href={inquiryUrl} target="_blank" rel="noopener noreferrer"
          onClick={() => track('product')}>Ask on WhatsApp</a>}
        <button type="button" className="shortlist-copy" onClick={copyLink}>Copy shortlist link</button>
      </div>
      {copyStatus && <p className="shortlist-copy-status" role="status">{copyStatus}</p>}
      {showLink && <input className="shortlist-link-input" aria-label="Shortlist link" type="url" readOnly value={shareUrl}
        onFocus={event => event.currentTarget.select()} />}
    </>
  )
}

export default function Shortlist({ hash, onNavigate }) {
  const { ids, update } = useShortlist()
  const titleRef = useRef(null)
  const sharedIds = useMemo(() => sharedShortlistIds(hash), [hash])
  const shared = sharedIds !== null
  const references = sharedIds ?? ids
  const queries = useMemo(() => Object.fromEntries(references.map(id => {
    const productNo = shared ? parseProductCode(id) : null
    return ['piece-' + id, productNo === null
      ? { query: api.products.getByLegacyId, args: { legacyId: id } }
      : { query: api.products.getByNumber, args: { productNo } }]
  })), [references, shared])
  const results = useQueries(queries)
  const loading = references.some(id => results['piece-' + id] === undefined)
  const rows = new Map()
  for (const id of references) {
    const product = results['piece-' + id]
    if (product instanceof Error) throw product
    if (product) rows.set(product._id, { ...product, name: productDisplayName(product) })
  }
  const products = [...rows.values()]
  const unavailable = references.filter(id => results['piece-' + id] === null)
  const shareUrl = products.length ? shortlistShareUrl(products, window.location.origin) : null

  function remove(id, event) {
    const row = event.currentTarget.closest('li')
    const next = row?.nextElementSibling?.querySelector('button') ?? row?.previousElementSibling?.querySelector('button')
    if (next) next.focus()
    else titleRef.current?.focus()
    update(id, false)
  }

  return (
    <section className="shortlist-page" aria-labelledby="shortlist-title">
      <header className="shortlist-header">
        <h1 id="shortlist-title" ref={titleRef} tabIndex={-1}>{shared ? 'Shared shortlist' : 'Your shortlist'}</h1>
        {shared
          ? <a href={shortlistPath} onClick={event => followLink(event, () => onNavigate(shortlistPath))}>View your shortlist</a>
          : !loading && products.length > 0 && (
            <p className="shortlist-item-count">{products.length} {products.length === 1 ? 'piece' : 'pieces'}</p>
          )}
      </header>
      {loading ? (
        <CatalogueLoading>
          <LoadingStatus>Loading shortlist…</LoadingStatus>
          <p aria-hidden="true">Loading shortlist…</p>
        </CatalogueLoading>
      ) : references.length === 0 ? (
        <div className="shortlist-empty">
          <HeartIcon />
          <p>{shared ? 'This link has no pieces to show.' : 'Tap the heart on jewellery or gemstones to save them here.'}</p>
          <div className="shortlist-actions">
            <a className="btn-primary" href="/collection" onClick={event => followLink(event, () => onNavigate('/collection'))}>Browse collection</a>
            <a className="btn-outline" href="/gemstones" onClick={event => followLink(event, () => onNavigate('/gemstones'))}>Browse gemstones</a>
          </div>
        </div>
      ) : (
        <div className="shortlist-content">
          {shared && unavailable.length > 0 && <p className="shortlist-unavailable-message">{unavailable.length === 1 ? 'One piece in this shortlist is no longer available.' : `${unavailable.length} pieces in this shortlist are no longer available.`}</p>}
          {(products.length > 0 || !shared) && (
            <ul className="shortlist-items" aria-label="Shortlisted pieces">
              {products.map(product => (
                <li key={product._id} className="shortlist-item">
                  <a className="shortlist-item-link" href={productUrl(product)} onClick={event => followLink(event, () => onNavigate(productUrl(product)))}>
                    <span className="shortlist-item-image">
                      {product.imageUrl && <LoadingImage src={product.imageUrl} alt="" loading="lazy" />}
                    </span>
                    <span className="shortlist-item-info">
                      <strong>{product.name}</strong>
                      <span className="shortlist-item-price">LKR {priceFormatter.format(product.price)}</span>
                    </span>
                  </a>
                  {shared ? <ShortlistButton product={product} iconOnly /> : (
                    <button type="button" className="shortlist-remove" aria-label={`Remove ${product.name}`} title="Remove from shortlist"
                      onClick={event => remove(product._id, event)}><span aria-hidden="true">×</span></button>
                  )}
                </li>
              ))}
              {!shared && unavailable.map((id, index) => (
                <li key={id} className="shortlist-item shortlist-item-unavailable">
                  <span>Piece no longer available</span>
                  <button type="button" className="shortlist-remove" aria-label={`Remove unavailable piece ${index + 1}`} title="Remove from shortlist"
                    onClick={event => remove(id, event)}><span aria-hidden="true">×</span></button>
                </li>
              ))}
            </ul>
          )}
          {shareUrl && (
            <section className="shortlist-share" aria-label="Shortlist inquiry">
              <ShortlistActions key={shareUrl} products={products} shareUrl={shareUrl} />
            </section>
          )}
        </div>
      )}
    </section>
  )
}
