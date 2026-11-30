import LoadingImage from './LoadingImage'
import { followLink } from '../utils/navigation'
import { productUrl } from '../utils/productCodes'
import { gemstoneCategory } from '../utils/catalogue'
import '../styles/SignatureCreations.css'

export default function ProductCard({ product, onNavigate, reveal = false }) {
  const href = productUrl(product)
  return (
    <a
      className={`signature-card${reveal ? ' reveal-on-scroll' : ''}`}
      href={href}
      onClick={onNavigate ? (event) => followLink(event, () => onNavigate(href)) : undefined}
    >
      <div className="signature-image-box skeleton-media">
        {product.imageUrl && <LoadingImage key={product.imageUrl} src={product.imageUrl} alt="" loading="lazy" />}
      </div>
      <div className="signature-info">
        <span className="signature-metal">{product.category === gemstoneCategory ? product.gemstone : product.metal}</span>
        <h3 className="signature-title">{product.name}</h3>
        <span className="signature-price">LKR {product.price.toLocaleString('en-LK')}</span>
      </div>
    </a>
  )
}
