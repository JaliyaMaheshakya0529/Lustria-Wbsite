import useScrollReveal from './hooks/useScrollReveal'
import { AdminAccessSkeleton, LoadingStatus, ProductCardSkeletons, ProductPageSkeleton, Skeleton } from './components/Skeleton'
import './styles/ProductDetails.css'
import './styles/Collection.css'
import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import Lenis from 'lenis'
import Navbar from './components/Navbar'
import Home from './pages/Home'
import NotFound from './pages/NotFound'
import Footer from './components/Footer'
import ScrollToTop from './components/ScrollToTop'
import SiteAnalyticsTracker from './components/SiteAnalyticsTracker'
import usePageMetadata from './hooks/usePageMetadata'
import { staticPageSchema } from './utils/pageSchema'
import { pageMetadata, unavailableProductMetadata } from './utils/metadata'
import { CatalogueBoundary } from './components/CatalogueData'
import { cataloguePaths, gemstoneCategory, redirectRetiredCatalogue } from './utils/catalogue'
import { ShortlistProvider } from './components/ShortlistProvider'
import { shortlistPath } from './utils/shortlist'

const Collection = lazy(() => import('./pages/Collection'))
const CustomOrder = lazy(() => import('./pages/CustomOrder'))
const CustomerCare = lazy(() => import('./pages/CustomerCare'))
const Contact = lazy(() => import('./pages/Contact'))
const About = lazy(() => import('./pages/About'))
const ProductDetails = lazy(() => import('./pages/ProductDetails'))
const Shortlist = lazy(() => import('./pages/Shortlist'))
const Admin = lazy(() => import('./pages/Admin'))

function readLocation() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/'
  const category = new URLSearchParams(window.location.search).get('category') || 'All'
  return {
    path,
    hash: window.location.hash,
    category: path === '/gemstones' ? gemstoneCategory : path === '/collection' && category === gemstoneCategory ? 'All' : category,
  }
}

function readProductId(path) {
  const match = /^\/product\/([^/]+)$/.exec(path)
  if (!match) return null
  try { return decodeURIComponent(match[1]) } catch { return null }
}

function LoadingPage({ path, productId }) {
  if (productId) return <ProductPageSkeleton />
  return (
    <div className="page-loading skeleton-route">
      <LoadingStatus>Loading page…</LoadingStatus>
      <Skeleton className="skeleton-title skeleton-medium skeleton-route-heading" />
      {cataloguePaths.includes(path) ? (
        <div className="shop-layout">
          <div className="shop-sidebar skeleton-stack" aria-hidden="true">
            <Skeleton className="skeleton-control" />
            <Skeleton className="skeleton-control" />
          </div>
          <div className="shop-grid"><ProductCardSkeletons count={6} /></div>
        </div>
      ) : (
        <div className="skeleton-route-article skeleton-stack" aria-hidden="true">
          <Skeleton />
          <Skeleton />
          <Skeleton className="skeleton-medium" />
          {path === '/custom-order' && (
            <>
              <Skeleton className="skeleton-control" />
              <Skeleton className="skeleton-control" />
            </>
          )}
        </div>
      )}
    </div>
  )
}

export default function App() {
  const [{ path, hash, category, collectionPosition }, setLocation] = useState(readLocation)
  const lenisRef = useRef(null)
  const isAdmin = path === '/admin' || path.startsWith('/admin/')
  useScrollReveal(!isAdmin)
  const productId = readProductId(path)
  const isCatalogue = cataloguePaths.includes(path)
  const staticPage = Boolean(pageMetadata[path]) && !pageMetadata[path].robots
  usePageMetadata(isAdmin ? pageMetadata['/admin'] : isCatalogue ? null : pageMetadata[path], path, staticPageSchema(path, import.meta.env))

  const restoreScroll = useCallback(() => {
    const hash = window.location.hash.slice(1)
    const target = hash && document.getElementById(hash)
    if (target) {
      target.scrollIntoView()
      return
    }
    lenisRef.current?.scrollTo(0, { immediate: true, force: true })
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [])

  useEffect(() => {
    const previousRestoration = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    const onPopState = () => {
      const url = new URL(window.location.href)
      if (redirectRetiredCatalogue(url)) window.history.replaceState(window.history.state, '', url)
      const location = readLocation()
      const saved = cataloguePaths.includes(location.path) && window.history.state?.collectionPosition
      setLocation({ ...location, collectionPosition: saved })
      if (!saved) requestAnimationFrame(restoreScroll)
    }
    window.addEventListener('popstate', onPopState)
    if (window.location.hash) requestAnimationFrame(restoreScroll)
    return () => {
      window.history.scrollRestoration = previousRestoration
      window.removeEventListener('popstate', onPopState)
    }
  }, [restoreScroll])

  useEffect(() => {
    if (isAdmin || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 2,
      autoRaf: true,
    })
    lenisRef.current = lenis
    const onScrollLock = (event) => {
      if (event.detail?.locked) lenis.stop()
      else lenis.start()
    }
    window.addEventListener('lustria:scroll-lock', onScrollLock)
    return () => {
      window.removeEventListener('lustria:scroll-lock', onScrollLock)
      lenis.destroy()
      lenisRef.current = null
    }
  }, [isAdmin])

  const navigateTo = (nextPath, nextCategory = null) => {
    const url = nextCategory && nextCategory !== 'All'
      ? `${nextPath}?category=${encodeURIComponent(nextCategory)}`
      : nextPath
    if (window.location.pathname + window.location.search + window.location.hash !== url) {
      if (isCatalogue) {
        const count = Number(document.querySelector('.shop-section')?.dataset.resultCount) || 0
        window.history.replaceState({ ...window.history.state, collectionPosition: { top: window.scrollY, count } }, '')
      }
      window.history.pushState({ collection: isCatalogue && readProductId(nextPath) ? window.location.pathname + window.location.search : undefined }, '', url)
    }
    setLocation(readLocation())
    requestAnimationFrame(restoreScroll)
  }

  const selectCategory = (nextCategory) => {
    const url = new URL(window.location.href)
    url.searchParams.delete('page')
    if (nextCategory === 'All') url.searchParams.delete('category')
    else url.searchParams.set('category', nextCategory)
    window.history.replaceState(window.history.state, '', url)
    setLocation(readLocation())
  }

  const previousPath = useRef(path)
  useEffect(() => {
    if (previousPath.current !== path) {
      document.getElementById('main-content')?.focus({ preventScroll: true })
    }
    previousPath.current = path
  }, [path])

  const explore = () => navigateTo('/collection')
  const backToTop = () => {
    document.getElementById('main-content')?.focus({ preventScroll: true })
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (lenisRef.current) lenisRef.current.scrollTo(0, { immediate: true })
      else window.scrollTo({ top: 0, behavior: 'instant' })
    } else if (lenisRef.current) {
      lenisRef.current.scrollTo(0)
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  if (isAdmin) return <Suspense fallback={<AdminAccessSkeleton />}><Admin /></Suspense>

  return (
    <ShortlistProvider>
      {staticPage && <SiteAnalyticsTracker path={path} />}
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Navbar path={path} onNavigate={navigateTo} />
      <main id="main-content" tabIndex={-1}>
        <Suspense fallback={<LoadingPage path={path} productId={productId} />}>
          <div className="storefront-route" key={path}
            data-product-route={productId ? "" : undefined}
            data-shortlist-route={path === shortlistPath ? "" : undefined}>
            {path === '/' ? (
              <Home onExplore={explore} onNavigate={navigateTo} />
            ) : isCatalogue ? (
              <CatalogueBoundary key={path} pageTitle={path === '/gemstones' ? 'Gemstones are unavailable' : 'The collection is unavailable'}>
                <Collection path={path} restorePosition={collectionPosition} selectedCategory={category} onFilterChange={selectCategory} onNavigate={navigateTo} />
              </CatalogueBoundary>
            ) : path === '/customer-care' ? <CustomerCare /> : path === '/contact' ? <Contact /> : path === '/about' ? (
              <About onExplore={explore} />
            ) : path === '/custom-order' ? (
              <CustomOrder />
            ) : path === shortlistPath ? (
              <CatalogueBoundary key={hash} pageTitle="Your shortlist is unavailable">
                <Shortlist hash={hash} onNavigate={navigateTo} />
              </CatalogueBoundary>
            ) : productId ? (
              <CatalogueBoundary key={productId} pageTitle="This piece is unavailable" metadata={unavailableProductMetadata}>
                <ProductDetails productId={productId} onNavigate={navigateTo} />
              </CatalogueBoundary>
            ) : (
              <NotFound onNavigate={navigateTo} />
            )}
          </div>
        </Suspense>
      </main>
      <Footer onNavigate={navigateTo} />
      <ScrollToTop onScrollToTop={backToTop} />
    </ShortlistProvider>
  )
}
