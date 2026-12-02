import usePageMetadata from '../hooks/usePageMetadata'
import { followLink } from '../utils/navigation'
import { catalogueMetadata } from '../utils/pageSchema'
import CollectionSort from '../components/CollectionSort'
import { LoadingStatus, ProductCardSkeletons, Skeleton } from '../components/Skeleton'
import { cycleFocus } from '../utils/focus'
import { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import '../styles/ProductCode.css'

import { usePaginatedQuery, useQueries, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import ProductCard from '../components/ProductCard'
import PriceRange from '../components/PriceRange'
import { CatalogueLoading } from '../components/CatalogueData'
import { cataloguePagePath, gemstoneCategory, jewelleryCategories } from '../utils/catalogue'

const PAGE_SIZE = 24

function readPrice(value) {
  if (!value?.trim()) return undefined
  const price = Number(value)
  return Number.isFinite(price) && price >= 0 ? price : undefined
}

const gemstoneSortOptions = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-low', label: 'Price: Low to High' },
  { value: 'price-high', label: 'Price: High to Low' }
]

function paginationItems(page, pages) {
  if (pages <= 5) return Array.from({ length: pages }, (_, index) => index + 1)
  if (page <= 3) return [1, 2, 3, 4, 'end-gap', pages]
  if (page >= pages - 2) return [1, 'start-gap', pages - 3, pages - 2, pages - 1, pages]
  return [1, 'start-gap', page - 1, page, page + 1, 'end-gap', pages]
}

function pageHref(page) {
  const url = new URL(window.location.href)
  if (page === 1) url.searchParams.delete('page')
  else url.searchParams.set('page', page)
  return url.pathname + url.search
}

function CollectionPagination({ page, pages, onChange }) {
  return (
    <nav className="shop-pagination" aria-label="Collection pages">
      <div className="shop-page-controls">
        <button className="shop-page-step shop-page-prev" type="button" disabled={page === 1} onClick={() => onChange(page - 1)}>
          Previous
        </button>
        <div className="shop-page-numbers">
          {paginationItems(page, pages).map(item => typeof item === 'string' ? (
            <span className="shop-page-gap" key={item} aria-hidden="true">…</span>
          ) : (
            <a href={pageHref(item)} key={item} aria-label={`Page ${item}`} aria-current={page === item ? 'page' : undefined}
              onClick={event => followLink(event, () => { if (item !== page) onChange(item) })}>{item}</a>
          ))}
        </div>
        <button className="shop-page-step shop-page-next" type="button" disabled={page === pages} onClick={() => onChange(page + 1)}>
          Next
        </button>
      </div>
    </nav>
  )
}

export default function Collection({ path, restorePosition, selectedCategory, onFilterChange, onNavigate }) {
  const isGemstones = path === '/gemstones'
  const isJewellery = !isGemstones
  const facets = useQuery(api.products.collectionFacets)
  const boundsRequest = useMemo(() => ({
    scopedBounds: { query: api.products.collectionPriceBounds, args: { looseGemstones: isGemstones } },
  }), [isGemstones])
  const { scopedBounds } = useQueries(boundsRequest)
  // Older deployments reject the new argument before running the function.
  const legacyBackend = scopedBounds instanceof Error &&
    scopedBounds.message.includes('ArgumentValidationError') && scopedBounds.message.includes('looseGemstones')
  const globalBounds = useQuery(api.products.collectionPriceBounds, legacyBackend && isJewellery ? {} : 'skip')
  const gemstoneRange = legacyBackend && isGemstones ? { category: gemstoneCategory, paginationOpts: { numItems: 1, cursor: null } } : null
  const lowest = useQuery(api.products.listCollection, gemstoneRange ? { ...gemstoneRange, sort: 'price-low' } : 'skip')
  const highest = useQuery(api.products.listCollection, gemstoneRange ? { ...gemstoneRange, sort: 'price-high' } : 'skip')
  let priceBounds = legacyBackend ? globalBounds : scopedBounds
  if (lowest?.page.length && highest?.page.length) {
    priceBounds = { min: lowest.page[0].price, max: highest.page[0].price }
  }
  const params = new URLSearchParams(window.location.search)
  const canonical = cataloguePagePath(path, params)
  const { metadata, schema } = catalogueMetadata(path, canonical, import.meta.env)
  usePageMetadata(metadata, canonical, schema)
  const [, refresh] = useState(0)
  const selectedGemstone = params.get('gem') || 'All'
  const numbered = isJewellery && !legacyBackend
  const defaultSort = numbered ? 'collection' : 'featured'
  const sortOptions = numbered ? [{ value: 'collection', label: 'Collection order' }, ...gemstoneSortOptions.slice(1)] : gemstoneSortOptions
  const requestedPage = Math.max(1, Number(params.get('page')) || 1)
  const sortBy = sortOptions.some(option => option.value === params.get('sort')) ? params.get('sort') : defaultSort
  const search = params.get('q') || ''
  const requestedMin = readPrice(params.get('min'))
  const requestedMax = readPrice(params.get('max'))
  const reversed = requestedMin > requestedMax
  const minPrice = reversed ? requestedMax : requestedMin
  const maxPrice = reversed ? requestedMin : requestedMax
  useEffect(() => {
    if (!reversed) return
    const url = new URL(window.location.href)
    url.searchParams.set('min', minPrice)
    url.searchParams.set('max', maxPrice)
    window.history.replaceState(window.history.state, '', url)
  }, [reversed, minPrice, maxPrice])
  const searchTerm = search.trim().slice(0, 100)
  const [appliedFilters, setAppliedFilters] = useState({ search: searchTerm, minPrice, maxPrice })
  useEffect(() => {
    const timer = setTimeout(() => setAppliedFilters({ search: searchTerm, minPrice, maxPrice }), 180)
    return () => clearTimeout(timer)
  }, [searchTerm, minPrice, maxPrice])
  const update = (key, value) => {
    const url = new URL(window.location.href)
    if (key !== 'page') url.searchParams.delete('page')
    if (value !== '') url.searchParams.set(key, value)
    else url.searchParams.delete(key)
    window.history.replaceState(window.history.state, '', url)
    refresh(version => version + 1)
  }
  const pageIntent = useRef(null)
  const resultsCount = useRef(null)
  const changePage = page => {
    pageIntent.current = page
    onNavigate(pageHref(page))
  }
  const setSelectedGemstone = value => update('gem', value === 'All' ? '' : value)
  const setSortBy = value => update('sort', value === defaultSort ? '' : value)
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false)
  const filterTriggerRef = useRef(null)
  const filterCloseRef = useRef(null)
  const category = selectedCategory === 'All' ? undefined : selectedCategory
  const gemstone = selectedGemstone === 'All' ? undefined : selectedGemstone
  const searching = Boolean(searchTerm || minPrice !== undefined || maxPrice !== undefined)
  const collectionQuery = {
    ...(category !== undefined ? { category } : {}),
    ...(gemstone !== undefined ? { gemstone } : {}),
    ...(appliedFilters.search ? { search: appliedFilters.search } : {}),
    ...(appliedFilters.minPrice !== undefined ? { minPrice: appliedFilters.minPrice } : {}),
    ...(appliedFilters.maxPrice !== undefined ? { maxPrice: appliedFilters.maxPrice } : {}),
    sort: sortBy,
  }
  const numberedResult = useQuery(api.products.collectionPage, numbered && scopedBounds !== undefined ? { ...collectionQuery, page: requestedPage } : 'skip')
  useEffect(() => {
    if (pageIntent.current === null || !numberedResult) return
    if (numberedResult.page === pageIntent.current) resultsCount.current?.focus({ preventScroll: true })
    pageIntent.current = null
  }, [numberedResult])
  const { results, status: cursorStatus, loadMore } = usePaginatedQuery(api.products.listCollection,
    numbered || (isJewellery && scopedBounds === undefined) ? 'skip' : collectionQuery, {
    initialNumItems: PAGE_SIZE,
  })
  const status = numbered ? (numberedResult ? 'Exhausted' : 'LoadingFirstPage') : cursorStatus
  const products = useMemo(() => isJewellery && legacyBackend
    ? results.filter(product => product.category !== gemstoneCategory) : numbered ? numberedResult?.items ?? [] : results,
  [results, isJewellery, legacyBackend, numbered, numberedResult])
  const restored = useRef(null)
  useLayoutEffect(() => {
    if (!restorePosition || restored.current === restorePosition || status === 'LoadingFirstPage' || status === 'LoadingMore') return
    if (products.length < restorePosition.count && status === 'CanLoadMore') {
      loadMore(PAGE_SIZE)
      return
    }
    restored.current = restorePosition
    window.scrollTo({ top: restorePosition.top, behavior: 'instant' })
  }, [restorePosition, status, products.length, loadMore])
  const isLoading = status === 'LoadingFirstPage'
  const scopedFacets = useMemo(() => (facets ?? []).filter(item =>
    (item.category === gemstoneCategory) === isGemstones
  ), [facets, isGemstones])
  const categories = ['All', ...new Set([...jewelleryCategories, ...scopedFacets.map(item => item.category)])]
  const gemstones = useMemo(() => [...new Set(scopedFacets.map(item => item.gemstone).filter(Boolean))], [scopedFacets])
  const total = numberedResult?.total ?? scopedFacets.reduce((count, item) => (
    (!category || item.category === category) && (!gemstone || item.gemstone === gemstone)
      ? count + item.count
      : count
  ), 0)

  // Lock the background while the mobile drawer is open. Support Esc and
  // restore focus to the button that opened the drawer.
  useEffect(() => {
    if (!mobileFilterOpen) return undefined

    const originalBodyOverflow = document.body.style.overflow
    const originalHtmlOverflow = document.documentElement.style.overflow
    const filterTrigger = filterTriggerRef.current
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'
    window.dispatchEvent(new CustomEvent('lustria:scroll-lock', { detail: { locked: true } }))
    filterCloseRef.current?.focus({ preventScroll: true })

    const onEscape = (event) => {
      cycleFocus(event, document.getElementById('shop-filter-panel'))
      if (event.key === 'Escape') setMobileFilterOpen(false)
    }
    const onResize = () => {
      if (window.innerWidth > 868) setMobileFilterOpen(false)
    }
    window.addEventListener('keydown', onEscape)
    window.addEventListener('resize', onResize)

    return () => {
      document.body.style.overflow = originalBodyOverflow
      document.documentElement.style.overflow = originalHtmlOverflow
      window.dispatchEvent(new CustomEvent('lustria:scroll-lock', { detail: { locked: false } }))
      window.removeEventListener('keydown', onEscape)
      window.removeEventListener('resize', onResize)
      filterTrigger?.focus({ preventScroll: true })
    }
  }, [mobileFilterOpen])

  const hasActiveFilters = searching || (!isGemstones && selectedCategory !== 'All') || selectedGemstone !== 'All' || sortBy !== defaultSort

  const resetFilters = () => {
    window.history.replaceState(window.history.state, '', path)
    onFilterChange('All')
  }

  const heading = isGemstones ? 'Loose Gemstones' : category || 'Collection'
  const itemLabel = isGemstones ? 'gemstones' : 'creations'
  const description = isGemstones
    ? 'Explore natural loose gemstones. Filter by stone type or inquire about a stone for your next piece.'
    : 'Handcrafted Pure Stirling silver jewellery set with natural gemstones.'

  if (scopedBounds instanceof Error && !legacyBackend) throw scopedBounds

  return (
    <section className="shop-section" data-result-count={products.length}>
      <header className="shop-header reveal-on-scroll">
        <h1 className="shop-heading">{heading}</h1>
        <p className="shop-sub">{description}</p>
      </header>

      <div className="shop-controls-bar">
        <button
          type="button"
          className="btn-filter-mobile"
          ref={filterTriggerRef}
          aria-controls="shop-filter-panel"
          onClick={() => setMobileFilterOpen((prev) => !prev)}
          aria-expanded={mobileFilterOpen}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="4" y1="21" x2="4" y2="14" />
            <line x1="4" y1="10" x2="4" y2="3" />
            <line x1="12" y1="21" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12" y2="3" />
            <line x1="20" y1="21" x2="20" y2="16" />
            <line x1="20" y1="12" x2="20" y2="3" />
            <line x1="1" y1="14" x2="7" y2="14" />
            <line x1="9" y1="8" x2="15" y2="8" />
            <line x1="17" y1="16" x2="23" y2="16" />
          </svg>
          Filters {hasActiveFilters ? '• Active' : ''}
        </button>

        <span className="shop-item-count" ref={resultsCount} tabIndex={-1} aria-live="polite">
          {isLoading ? (
            <Skeleton className="skeleton-count" />
          ) : (
            <>Showing <strong>{products.length}</strong>{(numbered || !searching) && total > products.length ? ` of ${total}` : ''} {itemLabel}</>
          )}
        </span>

        <CollectionSort options={sortOptions} value={sortBy} onChange={setSortBy} />
      </div>

      <div className="shop-layout">
        <button
          className={`shop-filter-backdrop ${mobileFilterOpen ? 'is-open' : ''}`}
          type="button"
          aria-label="Close filters"
          aria-hidden={!mobileFilterOpen}
          tabIndex={mobileFilterOpen ? 0 : -1}
          onClick={() => setMobileFilterOpen(false)}
        />
        <aside
          id="shop-filter-panel"
          className={`shop-sidebar ${mobileFilterOpen ? 'is-open' : ''}`}
          role={mobileFilterOpen ? 'dialog' : undefined}
          aria-modal={mobileFilterOpen || undefined}
          aria-label="Collection filters"
          data-lenis-prevent
        >
          <div className="shop-sidebar-header">
            <h3>Filters</h3>
            <button
              type="button"
              className="shop-close-btn"
              ref={filterCloseRef}
              onClick={() => setMobileFilterOpen(false)}
              aria-label="Close filters"
            >
              &times;
            </button>
          </div>

          <label className="filter-group filter-input">
            {isGemstones ? 'Search gemstones' : 'Search pieces'}
            <input type="search" maxLength={100} value={search} placeholder="Name, stone or code" onChange={event => update('q', event.target.value)} />
          </label>
          <PriceRange bounds={priceBounds} minPrice={minPrice} maxPrice={maxPrice}
            onChange={(key, value, boundary) => update(key, value === boundary ? '' : value)} />
          {!isGemstones && <div className="filter-group">
            <h4 className="filter-title">Category</h4>
            <div className="filter-pills">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`filter-pill ${selectedCategory === cat ? 'is-active' : ''}`}
                  aria-pressed={selectedCategory === cat}
                  onClick={() => onFilterChange(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>}

          <div className="filter-group">
            <h4 className="filter-title">Gemstone</h4>
            <div className="filter-pills">
              {['All', ...gemstones.filter(gem => gem !== 'Other' && gem !== 'All').sort((a, b) => a.localeCompare(b))].map((gem) => (
                <button
                  key={gem}
                  type="button"
                  className={`filter-pill ${selectedGemstone === gem ? 'is-active' : ''}`}
                  aria-pressed={selectedGemstone === gem}
                  onClick={() => setSelectedGemstone(gem)}
                >
                  {gem}
                </button>
              ))}
              {gemstones.includes('Other') && (
                <div className="filter-pill-last-row">
                  <button type="button" className={`filter-pill ${selectedGemstone === 'Other' ? 'is-active' : ''}`}
                    aria-pressed={selectedGemstone === 'Other'} onClick={() => setSelectedGemstone('Other')}>
                    Other
                  </button>
                </div>
              )}
            </div>
          </div>

          {hasActiveFilters && (
            <button type="button" className="btn-reset-filters" onClick={resetFilters}>
              Clear All Filters
            </button>
          )}
        </aside>

        <div className="shop-grid-area">
          {isLoading ? (
            <CatalogueLoading key={JSON.stringify(collectionQuery)}>
              <div className="shop-grid">
                <LoadingStatus>{isGemstones ? 'Loading gemstones…' : 'Loading collection…'}</LoadingStatus>
                <ProductCardSkeletons count={6} />
              </div>
            </CatalogueLoading>
          ) : products.length === 0 && status === 'Exhausted' ? (
            <div className="shop-empty reveal-on-scroll">
              <p className="shop-empty-text">{hasActiveFilters ? `No ${itemLabel} match the selected filters.` : isGemstones ? 'No loose gemstones are listed at the moment.' : 'No pieces are listed at the moment.'}</p>
              {hasActiveFilters && <button type="button" className="btn-primary" onClick={resetFilters}>
                Clear All Filters
              </button>}
            </div>
          ) : (
            <>
              <div className="shop-grid">
                {products.map((product) => (
                  <ProductCard key={product._id} product={product} onNavigate={onNavigate} reveal showPin={!isGemstones} pinLabel={numberedResult?.pinLabel} />
                ))}
                {status === 'LoadingMore' && <CatalogueLoading><ProductCardSkeletons count={4} /></CatalogueLoading>}
              </div>
              {numberedResult?.pages > 1 && <CollectionPagination page={numberedResult.page}
                pages={numberedResult.pages} onChange={changePage} />}
              {status !== 'Exhausted' && (
                <div className="shop-load-more">
                  {products.length === 0 && status === 'CanLoadMore' && <p>No matches in the products checked so far.</p>}
                  <button type="button" className="btn-primary" disabled={status === 'LoadingMore'} onClick={() => loadMore(PAGE_SIZE)}>
                    {status === 'LoadingMore' ? `Loading ${itemLabel}…` : 'Load More'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  )
}
