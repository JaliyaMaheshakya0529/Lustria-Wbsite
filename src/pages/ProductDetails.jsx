import { ProductPageSkeleton } from '../components/Skeleton'
import LoadingImage from '../components/LoadingImage'
import { CatalogueBoundary, CatalogueLoading } from '../components/CatalogueData'
import { useEffect } from 'react'
import { useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import SiteAnalyticsTracker from '../components/SiteAnalyticsTracker'
import { useInquiryTracking } from '../hooks/useInquiryTracking'
import NotFound from './NotFound'
import { productCode, parseProductCode, productUrl } from '../utils/productCodes'
import { whatsappLink } from '../utils/inquiries'
import { productMarkup } from '../utils/pageSchema'
import { siteOrigin, productMetadata, unavailableProductMetadata } from '../utils/metadata'
import usePageMetadata from '../hooks/usePageMetadata'
import { followLink } from '../utils/navigation'
import RingSizing from '../components/RingSizing'
import ShortlistButton from '../components/ShortlistButton'
import RelatedProducts from '../components/RelatedProducts'
import { cataloguePaths, gemstoneCategory, redirectRetiredCatalogue } from '../utils/catalogue'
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
  const metadata = product && productMetadata(product)
  const path = product && productUrl(product)
  usePageMetadata(metadata, path, product && productMarkup(product, metadata, siteOrigin + path).schema)

  useEffect(() => {
    if (!product) return
    if (code && productId !== code) {
      // Keep previously shared internal-ID links working, then switch to the permanent URL.
      window.history.replaceState(window.history.state, '', `/product/${code}${window.location.search}${window.location.hash}`)
    }
  }, [product, code, productId])

  if (isLoading) {
    return <CatalogueLoading pageTitle="This piece is unavailable" metadata={unavailableProductMetadata}><ProductPageSkeleton /></CatalogueLoading>
  }
  if (!product) {
    // Invalid and deleted product URLs use the SAME site's 404 design,
    // and never mount a page-view tracker.
    return <NotFound onNavigate={onNavigate} />
  }

  const isGemstone = product.category === gemstoneCategory
  const defaultCatalogue = isGemstone ? '/gemstones' : '/collection'
  const from = URL.parse(window.history.state?.collection || defaultCatalogue, window.location.origin) || new URL(defaultCatalogue, window.location.origin)
  redirectRetiredCatalogue(from)
  const collectionPath = cataloguePaths.includes(from.pathname) ? from.pathname : defaultCatalogue
  const collectionHref = collectionPath === from.pathname ? collectionPath + from.search : collectionPath
  const collectionLabel = collectionPath === '/gemstones' ? 'Gemstones' : 'Collection'
  const price = `LKR ${Number(product.price).toLocaleString('en-LK', { maximumFractionDigits: 2 })}`
  const canonicalPath = code ? `/product/${code}` : null
  const productLink = canonicalPath ? `${window.location.origin}${canonicalPath}` : window.location.href
  const inquiry = [
    isGemstone ? 'Hello Lustria, I would like to inquire about this loose gemstone:' : 'Hello Lustria, I would like to inquire about this jewellery piece:',
    `Product: ${product.name}`,
    ...(code ? [`Product ID: ${code}`] : []),
    `Price: ${price}`,
    `Link: ${productLink}`,
    'Could you please share more details?'
  ].join('\n')
  const whatsappHref = whatsappLink(inquiry)
  const specs = [
    ['Category', product.category],
    ['Gemstone', product.gemstone],
    ['Metal', isGemstone ? null : product.metal],
    ['Dimensions', product.dimensions],
    ['Weight', product.weight],
    ['Size', product.size],
  ].filter(([, value]) => value?.trim())

  return (
    <section className="lpd-page">
      {/* Only valid product pages are tracked. Invalid product URLs are excluded. */}
      {canonicalPath && <SiteAnalyticsTracker path={canonicalPath} />}
      <div className="lpd-container">
        <nav className="lpd-breadcrumb" aria-label="Breadcrumb">
          <a href="/" onClick={event => followLink(event, () => onNavigate('/'))}>Home</a>
          <span aria-hidden="true">/</span>
          <a href={collectionHref} onClick={event => followLink(event, () => onNavigate(collectionHref))}>{collectionLabel}</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{product.name}</span>
        </nav>

        <div className="lpd-layout">
          <div className="lpd-image-wrap skeleton-media reveal-on-scroll">
            {product.imageUrl ? (
              <LoadingImage key={product.imageUrl} className="lpd-image" fetchPriority="high" src={product.imageUrl} alt={product.name} fallback={<div className="lpd-no-image">Image unavailable</div>} />
            ) : <div className="lpd-no-image">Image unavailable</div>}
          </div>
          <div className="lpd-content reveal-on-scroll">
            <span className="lpd-eyebrow">LUSTRIA · {product.category}</span>
            <h1>{product.name}</h1>
            {code && <p className="lpd-product-code">Product ID: {code}</p>}
            <p className="lpd-price">{price}</p>
            {!isGemstone && <span className="lpd-availability">Made to order</span>}
            {product.description && <p className="lpd-description">{product.description}</p>}
            {whatsappHref && (
              <a className="btn-primary lpd-whatsapp" href={whatsappHref} onClick={() => track("product")} target="_blank" rel="noopener noreferrer">
                <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
                  <path d="M21.25 11.8a9.25 9.25 0 0 1-13.7 8.1L2.75 21.25l1.36-4.68A9.25 9.25 0 1 1 21.25 11.8Z" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" />
                  <path d="M8.7 7.15c.26-.15.59-.04.71.23l1.04 2.24a.58.58 0 0 1-.1.64l-.85.85a8.35 8.35 0 0 0 3.47 3.45l.83-.91a.57.57 0 0 1 .66-.13l2.24 1.05c.26.12.37.42.27.68-.35.9-1.14 1.66-2.2 1.66-2.95 0-7.69-4.53-7.69-7.55 0-.96.66-1.75 1.62-2.21Z" fill="currentColor" />
                </svg>
                Inquire via WhatsApp
              </a>
            )}
            <ShortlistButton product={product} />
            <div className="lpd-help">
              {product.dispatch?.trim() && <p><strong>Dispatch estimate</strong> {product.dispatch}</p>}
              {whatsappHref && <p>{isGemstone
                ? 'Ask us to confirm stone details, availability, delivery costs and any return options before ordering.'
                : 'Ask us to confirm fit, production time, delivery costs and any return options before ordering.'}</p>}
              <a href="/customer-care" onClick={event => followLink(event, () => onNavigate('/customer-care'))}>Delivery and customer care</a>
            </div>
            {specs.length > 0 && (
              <div className="lpd-specs">
                <h2>{isGemstone ? 'Gemstone Details' : 'Product Details'}</h2>
                <dl>{specs.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
              </div>
            )}
            {product.category === 'Rings' && <RingSizing />}
          </div>
        </div>
        <CatalogueBoundary key={product._id} fallback={null}>
          <RelatedProducts productId={product._id} onNavigate={onNavigate} />
        </CatalogueBoundary>
      </div>
    </section>
  )
}
