import { ProductPageSkeleton } from '../components/Skeleton'
import LoadingImage from '../components/LoadingImage'
import { useEffect } from 'react'
import { useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import SiteAnalyticsTracker from '../components/SiteAnalyticsTracker'
import { useInquiryTracking } from '../hooks/useInquiryTracking'
import NotFound from './NotFound'
import { productCode, parseProductCode } from '../utils/productCodes'
import { whatsappLink } from '../utils/inquiries'
import { productMetadata } from '../utils/metadata'
import usePageMetadata from '../hooks/usePageMetadata'
import '../styles/ProductCode.css'

export default function ProductDetails({ productId, onNavigate }) {
  const track = useInquiryTracking()
  const numericCode = parseProductCode(productId)
  const byCode = useQuery(
    api.products.getByNumber,
    numericCode !== null ? { productNo: numericCode } : 'skip'
  )
  const byLegacyId = useQuery(
    api.products.getByLegacyId,
    numericCode === null && typeof productId === 'string'
      ? { legacyId: productId }
      : 'skip'
  )
  const product = numericCode !== null ? byCode : byLegacyId
  const isLoading = product === undefined
  const code = productCode(product?.productNo)
  usePageMetadata(product ? productMetadata(product) : null, code ? `/product/${code}` : undefined)

  useEffect(() => {
    if (!product) return
    if (code && productId !== code) {
      // Keep previously shared internal-ID links working, then switch to the permanent URL.
      window.history.replaceState({}, '', `/product/${code}`)
    }
  }, [product, code, productId])

  const goBack = () => onNavigate(window.history.state?.collection || '/collection')

  if (isLoading) {
    return <ProductPageSkeleton />
  }
  if (!product) {
    // Invalid and deleted product URLs use the SAME site's 404 design,
    // and never mount a page-view tracker.
    return <NotFound onNavigate={onNavigate} />
  }

  const price = `LKR ${Number(product.price).toLocaleString('en-LK', { maximumFractionDigits: 2 })}`
  const canonicalPath = code ? `/product/${code}` : null
  const productLink = canonicalPath ? `${window.location.origin}${canonicalPath}` : window.location.href
  const inquiry = [
    'Hello Lustria, I would like to inquire about this jewellery piece:',
    `Product: ${product.name}`,
    ...(code ? [`Product ID: ${code}`] : []),
    `Price: ${price}`,
    `Link: ${productLink}`,
    'Could you please share more details?'
  ].join('\n')
  const whatsappHref = whatsappLink(inquiry)

  return (
    <section className="lpd-page">
      {/* Only valid product pages are tracked. Invalid product URLs are excluded. */}
      {canonicalPath && <SiteAnalyticsTracker path={canonicalPath} />}
      <div className="lpd-container">
        <nav className="lpd-breadcrumb" aria-label="Breadcrumb">
          <button type="button" onClick={() => onNavigate('/')}>Home</button>
          <span>/</span>
          <button type="button" onClick={goBack}>Collection</button>
          <span>/</span>
          <span aria-current="page">{product.name}</span>
        </nav>

        <div className="lpd-layout">
          <div className="lpd-image-wrap skeleton-media">
            {product.imageUrl ? (
              <LoadingImage key={product.imageUrl} className="lpd-image" fetchPriority="high" src={product.imageUrl} alt={product.name} fallback={<div className="lpd-no-image">Image unavailable</div>} />
            ) : <div className="lpd-no-image">Image unavailable</div>}
          </div>
          <div className="lpd-content">
            <span className="lpd-eyebrow">LUSTRIA · {product.category}</span>
            <h1>{product.name}</h1>
            {code && <p className="lpd-product-code">Product ID: {code}</p>}
            <p className="lpd-price">{price}</p>
            <span className="lpd-availability">Made to order</span>
            {product.description && <p className="lpd-description">{product.description}</p>}
            <div className="lpd-specs">
              <h2>Product Details</h2>
              <dl>
                {code && <div><dt>Product ID</dt><dd>{code}</dd></div>}
                <div><dt>Category</dt><dd>{product.category}</dd></div>
                {product.gemstone && <div><dt>Gemstone</dt><dd>{product.gemstone}</dd></div>}
                {product.metal && <div><dt>Metal</dt><dd>{product.metal}</dd></div>}
              </dl>
            </div>
            {whatsappHref && (
              <a className="lpd-whatsapp" href={whatsappHref} onClick={() => track("product")} target="_blank" rel="noopener noreferrer">
                <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
                  <path d="M21.25 11.8a9.25 9.25 0 0 1-13.7 8.1L2.75 21.25l1.36-4.68A9.25 9.25 0 1 1 21.25 11.8Z" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" />
                  <path d="M8.7 7.15c.26-.15.59-.04.71.23l1.04 2.24a.58.58 0 0 1-.1.64l-.85.85a8.35 8.35 0 0 0 3.47 3.45l.83-.91a.57.57 0 0 1 .66-.13l2.24 1.05c.26.12.37.42.27.68-.35.9-1.14 1.66-2.2 1.66-2.95 0-7.69-4.53-7.69-7.55 0-.96.66-1.75 1.62-2.21Z" fill="currentColor" />
                </svg>
                Inquire via WhatsApp
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
