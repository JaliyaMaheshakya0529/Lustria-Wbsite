import LoadingImage from './LoadingImage'
import { storefrontEvent } from '../utils/storefrontAnalytics'
import { followLink } from '../utils/navigation'
import { productUrl } from '../utils/productCodes'
import { gemstoneCategory } from '../utils/catalogue'
import '../styles/SignatureCreations.css'

export default function ProductCard({ product, onNavigate, reveal = false, showPin = false }) {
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
    <a
      className={`signature-card${reveal ? ' reveal-on-scroll' : ''}`}
      href={href}
      onClick={handleClick}
    >
      <div className="signature-image-box skeleton-media">
        {product.imageUrl && <LoadingImage key={product.imageUrl} src={product.imageUrl} alt="" loading="lazy" />}
      </div>
      <div className="signature-info">
        {showPin && product.pinnedInCollection && <span className="collection-pin-badge">Pinned</span>}
        <span className="signature-metal">{product.category === gemstoneCategory ? product.gemstone : product.metal}</span>
        <h3 className="signature-title">{product.name}</h3>
        <span className="signature-price">LKR {product.price.toLocaleString('en-LK')}</span>
      </div>
    </a>
  )
}
