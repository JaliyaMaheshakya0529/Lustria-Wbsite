import { productCode } from '../utils/productCodes'
import { useState, useEffect, useMemo, useRef } from 'react'
import useScrollReveal from '../hooks/useScrollReveal'
import '../styles/Collection.css'
import '../styles/ProductCode.css'

import { usePaginatedQuery, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import ProductCard from '../components/ProductCard'

const baseCategories = ['All', 'Rings', 'Earrings', 'Necklaces', 'Gemstones']
const PAGE_SIZE = 24

const sortOptions = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-low', label: 'Price: Low to High' },
  { value: 'price-high', label: 'Price: High to Low' }
]

export default function Collection({ selectedCategory = 'All', onFilterChange, onNavigate }) {
  const facets = useQuery(api.products.collectionFacets)
  const params = new URLSearchParams(window.location.search)
  const [version, refresh] = useState(0)
  const selectedGemstone = params.get('gem') || 'All'
  const sortBy = sortOptions.some(option => option.value === params.get('sort')) ? params.get('sort') : 'featured'
  const search = params.get('q') || ''
  const budget = params.get('max') || ''
  const update = (key, value) => {
    const url = new URL(window.location.href)
    if (value) url.searchParams.set(key, value)
    else url.searchParams.delete(key)
    window.history.replaceState(window.history.state, '', url)
    refresh(version + 1)
  }
  const setSelectedGemstone = value => update('gem', value === 'All' ? '' : value)
  const setSortBy = value => update('sort', value === 'featured' ? '' : value)
  const [sortMenuOpen, setSortMenuOpen] = useState(false)
  const sortMenuRef = useRef(null)
  const sortTriggerRef = useRef(null)
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false)
  const filterTriggerRef = useRef(null)
  const filterCloseRef = useRef(null)
  const category = selectedCategory === 'All' ? undefined : selectedCategory
  const gemstone = selectedGemstone === 'All' ? undefined : selectedGemstone
  const { results: pagedProducts, status, loadMore } = usePaginatedQuery(api.products.listCollection, {
    ...(category !== undefined ? { category } : {}),
    ...(gemstone !== undefined ? { gemstone } : {}),
    sort: sortBy,
  }, { initialNumItems: PAGE_SIZE })
  const searching = Boolean(search.trim() || budget)
  const catalogue = useQuery(api.products.list, searching ? {} : 'skip')
  const products = searching ? (catalogue || []).filter(piece =>
    (!category || piece.category === category) && (!gemstone || piece.gemstone === gemstone) &&
    (!budget || piece.price <= Number(budget)) &&
    [piece.name, piece.gemstone, piece.metal, productCode(piece.productNo)].join(' ').toLowerCase().includes(search.trim().toLowerCase())
  ).sort((a,b) => sortBy === 'featured' ? Number(b.featured) - Number(a.featured) : sortBy === 'price-low' ? a.price-b.price : b.price-a.price) : pagedProducts
  const isLoading = searching ? catalogue === undefined : status === 'LoadingFirstPage'
  const categories = useMemo(() => [...new Set([...baseCategories, ...(facets ?? []).map(item => item.category)])], [facets])
  const gemstones = useMemo(() => ['All', ...new Set((facets ?? []).map(item => item.gemstone).filter(Boolean))].sort(
    (a, b) => a === 'All' ? -1 : b === 'All' ? 1 : a.localeCompare(b)
  ), [facets])
  const total = useMemo(() => facets?.reduce((count, item) => (
    (!category || item.category === category) && (!gemstone || item.gemstone === gemstone)
      ? count + item.count
      : count
  ), 0), [facets, category, gemstone])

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

  useEffect(() => {
    if (!sortMenuOpen) return undefined
    const closeOnOutside = (event) => {
      if (!sortMenuRef.current?.contains(event.target)) setSortMenuOpen(false)
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setSortMenuOpen(false)
        sortTriggerRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', closeOnOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [sortMenuOpen])

  useScrollReveal(products)

  const hasActiveFilters = searching || selectedCategory !== 'All' || selectedGemstone !== 'All' || sortBy !== 'featured'

  const resetFilters = () => {
    onFilterChange('All')
    window.history.replaceState(null, '', '/collection')
    refresh(version + 1)
  }


  return (
    <section className="shop-section">
      <header className="shop-header reveal-on-scroll">
        <h1 className="shop-heading">The Entire Collection</h1>
        <p className="shop-sub">
          Handcrafted solid 925 sterling silver jewelry set with natural gemstones.
        </p>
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

        <span className="shop-item-count">
          {isLoading ? (
            <span role="status">Loading creations…</span>
          ) : (
            <>Showing <strong>{products.length}</strong>{!searching && total > products.length ? ` of ${total}` : ''} creations</>
          )}
        </span>

        <div className="shop-sort">
          <span className="shop-sort-label" id="shop-sort-label">Sort by:</span>
          <div className="shop-sort-select-wrap" ref={sortMenuRef}>
            <button
              type="button"
              id="shop-sort-select"
              ref={sortTriggerRef}
              className={`shop-sort-select ${sortMenuOpen ? 'is-open' : ''}`}
              aria-labelledby="shop-sort-label shop-sort-select"
              aria-haspopup="true"
              aria-expanded={sortMenuOpen}
              aria-controls="shop-sort-options"
              onClick={() => setSortMenuOpen(open => !open)}
            >
              <span>{sortOptions.find(option => option.value === sortBy)?.label}</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>
            {sortMenuOpen && (
              <div id="shop-sort-options" className="shop-sort-options" role="group" aria-label="Sort products">
                {sortOptions.map(option => (
                  <button
                    type="button"
                    key={option.value}
                    className={`shop-sort-option ${sortBy === option.value ? 'is-selected' : ''}`}
                    aria-pressed={sortBy === option.value}
                    onClick={() => {
                      setSortBy(option.value)
                      setSortMenuOpen(false)
                      sortTriggerRef.current?.focus()
                    }}
                  >
                    {option.label}
                    {sortBy === option.value && <span aria-hidden="true">✓</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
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

          <label className="filter-group filter-input">Search pieces<input type="search" value={search} placeholder="Name, stone or product code" onChange={event => update('q',event.target.value)} /></label>
          <label className="filter-group filter-input">Maximum price (LKR)<input type="number" min="0" value={budget} onChange={event => update('max',event.target.value)} /></label>
          <div className="filter-group">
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
          </div>

          <div className="filter-group">
            <h4 className="filter-title">Gemstone</h4>
            <div className="filter-pills">
              {gemstones.map((gem) => (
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
            <div className="shop-grid shop-grid-loading" role="status" aria-label="Loading the Lustria collection" aria-live="polite">
              {Array.from({ length: 6 }, (_, index) => (
                <div className="shop-skeleton-card" key={index} aria-hidden="true">
                  <div className="shop-skeleton-image shop-shimmer" />
                  <div className="shop-skeleton-line shop-shimmer" />
                  <div className="shop-skeleton-line shop-skeleton-line-short shop-shimmer" />
                </div>
              ))}
              <span className="shop-sr-only">Loading jewellery collection…</span>
            </div>
          ) : products.length === 0 && (searching || status === 'Exhausted') ? (
            <div className="shop-empty reveal-on-scroll">
              <p className="shop-empty-text">No creations match the selected filters.</p>
              <button type="button" className="btn-primary" onClick={resetFilters}>
                Clear All Filters
              </button>
            </div>
          ) : (
            <>
              <div className="shop-grid">
                {products.map((product) => (
                  <ProductCard key={product._id} product={product} onNavigate={onNavigate} reveal />
                ))}
              </div>
              {!searching && status !== 'Exhausted' && (
                <div className="shop-load-more">
                  <button type="button" className="btn-primary" disabled={status === 'LoadingMore'} onClick={() => loadMore(PAGE_SIZE)}>
                    {status === 'LoadingMore' ? 'Loading creations…' : 'Load More'}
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
