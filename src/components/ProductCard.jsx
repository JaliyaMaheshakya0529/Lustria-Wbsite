import { DEFAULT_PIN_LABEL } from '../../shared/collectionOrder'
import CollectionPinBadge from './CollectionPinBadge'
import LoadingImage from './LoadingImage'
import { storefrontEvent } from '../utils/storefrontAnalytics'
import { followLink } from '../utils/navigation'
import { productUrl } from '../utils/productCodes'
import { gemstoneCategory } from '../utils/catalogue'
import ShortlistButton from './ShortlistButton'
import '../styles/SignatureCreations.css'

export default function ProductCard({ product, onNavigate, reveal = false, showPin = false, pinLabel = DEFAULT_PIN_LABEL }) {
  const href = productUrl(product)

  function handleClick(event) {
    storefrontEvent(
      'select_item',
      'ViewContent',
      { items: [{ item_id: product._id, item_name: product.name }] },
      { content_ids: [product._id], content_type: 'product' },
    )
    if (onNavigate) followLink(event, () => onNavigate(href))
  }

  return (
    <div className={`shortlist-card${reveal ? ' reveal-on-scroll' : ''}`}>
      <a className="signature-card" href={href} onClick={handleClick}>
        <div className="signature-image-box skeleton-media">
          {product.imageUrl && <LoadingImage key={product.imageUrl} src={product.imageUrl} alt="" loading="lazy" />}
          {showPin && product.pinnedInCollection && <CollectionPinBadge label={pinLabel} />}
        </div>
        <div className="signature-info">
          <span className="signature-metal">{product.category === gemstoneCategory ? product.gemstone : product.metal}</span>
          <h3 className="signature-title">{product.name}</h3>
          <span className="signature-price">LKR {product.price.toLocaleString('en-LK')}</span>
        </div>
      </a>
      <ShortlistButton product={product} iconOnly />
    </div>
  )
}
