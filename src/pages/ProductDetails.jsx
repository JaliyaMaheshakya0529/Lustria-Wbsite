import { ProductPageSkeleton } from '../components/Skeleton'
import LoadingImage from '../components/LoadingImage'
import { CatalogueBoundary, CatalogueLoading } from '../components/CatalogueData'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import SiteAnalyticsTracker from '../components/SiteAnalyticsTracker'
import { useInquiryTracking } from '../hooks/useInquiryTracking'
import NotFound from './NotFound'
import { productCode, parseProductCode, productUrl } from '../utils/productCodes'
import { productDisplayName } from '../utils/productNames'
import { whatsappLink } from '../utils/inquiries'
import { productMarkup } from '../utils/pageSchema'
import { siteOrigin, productMetadata, unavailableProductMetadata } from '../utils/metadata'
import usePageMetadata from '../hooks/usePageMetadata'
import { followLink } from '../utils/navigation'
import RingSizing from '../components/RingSizing'
import ShortlistButton from '../components/ShortlistButton'
import RelatedProducts from '../components/RelatedProducts'
import { cataloguePaths, gemstoneCategory, redirectRetiredCatalogue } from '../utils/catalogue'

function WhatsAppInquiry({ href, onClick, linkRef }) {
  return (
    <a ref={linkRef} className="btn-primary lpd-whatsapp" href={href} onClick={onClick} target="_blank" rel="noopener noreferrer">
      <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
        <path d="M21.25 11.8a9.25 9.25 0 0 1-13.7 8.1L2.75 21.25l1.36-4.68A9.25 9.25 0 1 1 21.25 11.8Z" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" />
        <path d="M8.7 7.15c.26-.15.59-.04.71.23l1.04 2.24a.58.58 0 0 1-.1.64l-.85.85a8.35 8.35 0 0 0 3.47 3.45l.83-.91a.57.57 0 0 1 .66-.13l2.24 1.05c.26.12.37.42.27.68-.35.9-1.14 1.66-2.2 1.66-2.95 0-7.69-4.53-7.69-7.55 0-.96.66-1.75 1.62-2.21Z" fill="currentColor" />
      </svg>
      Inquire via WhatsApp
    </a>
  )
}

function StickyInquiry({ price, href, onClick }) {
  const barRef = useRef(null)

  useLayoutEffect(() => {
    const bar = barRef.current
    const root = document.documentElement
    const updateClearance = () => {
      root.style.setProperty('--lpd-sticky-inquiry-height', `${bar.getBoundingClientRect().height}px`)
    }
    updateClearance()
    const observer = new ResizeObserver(updateClearance)
    observer.observe(bar, { box: 'border-box' })
    return () => {
      observer.disconnect()
      root.style.removeProperty('--lpd-sticky-inquiry-height')
    }
  }, [])

  return (
    <div ref={barRef} className="lpd-sticky-inquiry">
      <span className="lpd-sticky-price">{price}</span>
      <WhatsAppInquiry href={href} onClick={onClick} />
    </div>
  )
}

export default function ProductDetails({ productId, onNavigate }) {
  const track = useInquiryTracking()
  const inquiryLinkRef = useRef(null)
  const [passedInquiry, setPassedInquiry] = useState(null)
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
  const displayProduct = product && { ...product, name: productDisplayName(product) }
  const metadata = displayProduct && productMetadata(displayProduct)
  const path = product && productUrl(product)
  usePageMetadata(metadata, path, displayProduct && productMarkup(displayProduct, metadata, siteOrigin + path).schema)

  useEffect(() => {
    if (!product) return
    if (code && productId !== code) {
      // Keep previously shared internal-ID links working, then switch to the permanent URL.
      window.history.replaceState(window.history.state, '', `/product/${code}${window.location.search}${window.location.hash}`)
    }
  }, [product, code, productId])

  useEffect(() => {
    const link = inquiryLinkRef.current
    if (!link) return

    const navHeight = getComputedStyle(document.documentElement)
      .getPropertyValue('--nav-height-mobile').trim()
    const observer = new IntersectionObserver(([entry]) => {
      setPassedInquiry(
        entry.boundingClientRect.bottom <= (entry.rootBounds?.top ?? 0) ? productId : null
      )
    }, { rootMargin: `-${navHeight} 0px 0px` })

    observer.observe(link)
    return () => observer.disconnect()
  }, [productId, product?._id])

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
    `Product: ${displayProduct.name}`,
    ...(code ? [`Product ID: ${code}`] : []),
    `Price: ${price}`,
    `Link: ${productLink}`,
    'Could you please share more details?'
  ].join('\n')
  const whatsappHref = whatsappLink(inquiry)
  const isRing = product.category === 'Rings'
  const isNecklace = product.category === 'Necklaces'
  const isBracelet = product.category === 'Bracelets'
  const dispatch = product.dispatch?.trim()
  const resizing = isRing && product.resizing?.trim()
  const quote = product.customerQuote?.trim()
  const attribution = product.quoteAttribution?.trim()
  const gemstoneSpecs = isGemstone ? [
    ['Weight', product.weight],
    ['Dimensions', product.dimensions],
    ['Treatment', product.treatment],
    ['Lab report', product.report],
  ].filter(([, value]) => value?.trim()) : []
  const specs = [
    ['Category', product.category],
    ['Gemstone', product.gemstone],
    ['Metal', isGemstone ? null : product.metal],
    ['Dimensions', isGemstone ? null : product.dimensions],
    ['Weight', isGemstone ? null : product.weight],
    ['Size', product.size],
    ['Product ID', code],
  ].filter(([, value]) => value?.trim())
  const trackInquiry = () => track('product')

  return (
    <section className="lpd-page">
      {/* Only valid product pages are tracked. Invalid product URLs are excluded. */}
      {canonicalPath && <SiteAnalyticsTracker path={canonicalPath} />}
      <div className="lpd-container">
        <nav className="lpd-breadcrumb" aria-label="Breadcrumb">
          <a className="lpd-breadcrumb-home" href="/" onClick={event => followLink(event, () => onNavigate('/'))}>Home</a>
          <span className="lpd-breadcrumb-home" aria-hidden="true">/</span>
          <a href={collectionHref} onClick={event => followLink(event, () => onNavigate(collectionHref))}>
            <span className="lpd-breadcrumb-back" aria-hidden="true">‹</span>{collectionLabel}
          </a>
          <span className="lpd-breadcrumb-current" aria-hidden="true">/</span>
          <span className="lpd-breadcrumb-current" aria-current="page">{displayProduct.name}</span>
        </nav>

        <div className="lpd-layout">
          <div className="lpd-image-wrap skeleton-media reveal-on-scroll">
            {product.imageUrl ? (
              <LoadingImage key={product.imageUrl} className="lpd-image" fetchPriority="high" src={product.imageUrl} alt={displayProduct.name} fallback={<div className="lpd-no-image">Image unavailable</div>} />
            ) : <div className="lpd-no-image">Image unavailable</div>}
          </div>
          <div className="lpd-content reveal-on-scroll">
            <span className="lpd-eyebrow">LUSTRIA · {product.category}</span>
            <h1>{displayProduct.name}</h1>
            {quote && attribution && (
              <figure className="lpd-testimonial">
                <blockquote>“{quote}”</blockquote>
                <figcaption>{attribution}</figcaption>
              </figure>
            )}
            <p className="lpd-price">{price}</p>
            {(!isGemstone || dispatch) && (
              <div className="lpd-order-info">
                {!isGemstone && <span className="lpd-availability">Made to order</span>}
                {dispatch && <p><strong>Dispatch estimate</strong> {dispatch}</p>}
              </div>
            )}
            <div className="lpd-actions">
              {whatsappHref && <WhatsAppInquiry href={whatsappHref} onClick={trackInquiry} linkRef={inquiryLinkRef} />}
              <ShortlistButton product={displayProduct} iconOnly />
            </div>
            {gemstoneSpecs.length > 0 && (
              <dl className="lpd-gem-facts" aria-label="Stone specifications">
                {gemstoneSpecs.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
              </dl>
            )}
            <div className="lpd-support">
              {(isNecklace || isBracelet) && (
                <details className="lpd-fit-guide">
                  <summary>{isNecklace ? 'How to check necklace length' : 'How to measure wrist size'}</summary>
                  <p>{isNecklace
                    ? 'Lay a necklace you like flat and measure it from end to end, including the clasp. Share the length you prefer when you inquire.'
                    : 'Wrap a flexible tape around your wrist where you wear a bracelet. Share that measurement and tell us how loosely you like it to fit.'}</p>
                </details>
              )}
              {!isGemstone && <RingSizing />}
              {resizing && <p className="lpd-resizing"><strong>Resizing</strong> {resizing}</p>}
              <a className="lpd-care-link" href="/customer-care" onClick={event => followLink(event, () => onNavigate('/customer-care'))}>Delivery and customer care</a>
            </div>
            {product.description && <p className="lpd-description">{product.description}</p>}
            {specs.length > 0 && (
              <div className="lpd-specs">
                <h2>{isGemstone ? 'Gemstone Details' : 'Product Details'}</h2>
                <dl>{specs.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
              </div>
            )}
          </div>
        </div>
        <CatalogueBoundary key={product._id} fallback={null}>
          <RelatedProducts productId={product._id} onNavigate={onNavigate} />
        </CatalogueBoundary>
      </div>
      {whatsappHref && passedInquiry === productId && (
        <StickyInquiry price={price} href={whatsappHref} onClick={trackInquiry} />
      )}
    </section>
  )
}
