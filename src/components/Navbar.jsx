import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cycleFocus } from '../utils/focus'
import { followLink } from '../utils/navigation'
import { jewelleryCategories, jewelleryCategoryHref } from '../utils/catalogue'
import { shortlistPath } from '../utils/shortlist'
import useShortlist from '../hooks/useShortlist'
import { HeartIcon } from './ShortlistButton'
import '../styles/Navbar.css'

const secondaryLinks = [
  { label: 'Gemstones', path: '/gemstones' },
  { label: 'Custom Jewellery', path: '/custom-order' },
  { label: 'About', path: '/about' },
]

function Chevron({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  )
}

export default function Navbar({ path: currentPath, onNavigate }) {
  const { ids } = useShortlist()
  const toggleRef = useRef(null)
  const panelRef = useRef(null)
  const [isScrolled, setIsScrolled] = useState(() => typeof window !== 'undefined' && window.scrollY > 20)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [mobileCollectionOpen, setMobileCollectionOpen] = useState(false)

  useEffect(() => {
    const updateScroll = () => setIsScrolled(window.scrollY > 20)
    updateScroll()
    window.addEventListener('scroll', updateScroll, { passive: true })
    return () => window.removeEventListener('scroll', updateScroll)
  }, [])

  useEffect(() => {
    if (!mobileMenuOpen) return undefined

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.dispatchEvent(new CustomEvent('lustria:scroll-lock', { detail: { locked: true } }))

    const trigger = toggleRef.current
    panelRef.current?.querySelector('a')?.focus()
    const onKeyDown = (event) => {
      cycleFocus(event, panelRef.current, trigger)
      if (event.key === 'Escape') {
        setMobileMenuOpen(false)
        setMobileCollectionOpen(false)
      }
    }
    const onResize = () => {
      if (window.innerWidth > 868) {
        setMobileMenuOpen(false)
        setMobileCollectionOpen(false)
      }
    }

    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', onResize)
    return () => {
      trigger?.focus({ preventScroll: true })
      document.body.style.overflow = previousOverflow
      window.dispatchEvent(new CustomEvent('lustria:scroll-lock', { detail: { locked: false } }))
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', onResize)
    }
  }, [mobileMenuOpen])

  const closeMenu = () => {
    setMobileMenuOpen(false)
    setMobileCollectionOpen(false)
  }

  const go = (event, path, category = null) => {
    followLink(event, () => {
      closeMenu()
      onNavigate(path, category)
    })
  }

  const mobileMenu = mobileMenuOpen && typeof document !== 'undefined' && createPortal(
    <div className={`mobile-nav-layer ${isScrolled ? 'is-scrolled' : ''}`}>
      <button type="button" className="mobile-nav-backdrop"
        aria-label="Close navigation" onClick={closeMenu} tabIndex={-1} />
      <nav ref={panelRef} id="mobile-nav-links" className="mobile-nav-panel"
        aria-label="Mobile navigation" data-lenis-prevent>
        <a href="/" className="mobile-nav-link" aria-current={currentPath === '/' ? 'page' : undefined}
          onClick={event => go(event, '/')}>Home</a>

        <div className="mobile-nav-collection">
          <div className="mobile-collection-row">
            <a href="/collection" className="mobile-collection-link"
              aria-current={currentPath === '/collection' ? 'page' : undefined}
              onClick={(e) => go(e, '/collection')}>Collection</a>
            <button type="button" className={`mobile-collection-toggle ${mobileCollectionOpen ? 'is-active' : ''}`}
              aria-label={mobileCollectionOpen ? 'Close collection categories' : 'Open collection categories'}
              aria-controls="mobile-collection-submenu" aria-expanded={mobileCollectionOpen}
              onClick={() => setMobileCollectionOpen((open) => !open)}>
              <Chevron className="mobile-collection-chevron" />
            </button>
          </div>
          <ul className="mobile-collection-submenu" id="mobile-collection-submenu" hidden={!mobileCollectionOpen}>
            {jewelleryCategories.map(category => (
              <li key={category}>
                <a className="mobile-category-link"
                  href={jewelleryCategoryHref(category)}
                  onClick={(e) => go(e, '/collection', category)}>{category}</a>
              </li>
            ))}
          </ul>
        </div>

        {secondaryLinks.map(({ label, path }) => (
          <a href={path} key={path} className="mobile-nav-link" aria-current={currentPath === path ? 'page' : undefined}
            onClick={event => go(event, path)}>{label}</a>
        ))}
      </nav>
    </div>,
    document.body
  )

  return (
    <>
      <header className={`navbar ${isScrolled ? 'is-scrolled' : ''}`}>
        {/* Navbar's blur is ONLY on its glass layer, never on a dropdown ancestor. */}
        <span className="nav-glass" aria-hidden="true" />
        <a href="/" className="nav-brand" onClick={(e) => go(e, '/')}>
          <img src="/Logo.png" className="nav-brand-logo" alt="Lustria" />
        </a>

        <nav className="desktop-nav" aria-label="Main navigation">
          <ul className="nav-links">
            <li className="nav-item">
              <a href="/" className="nav-link" aria-current={currentPath === '/' ? 'page' : undefined}
                onClick={event => go(event, '/')}>Home</a>
            </li>
            <li className="nav-item dropdown-item">
              <a href="/collection" className="nav-link desktop-collection-link"
                aria-current={currentPath === '/collection' ? 'page' : undefined}
                onClick={(e) => go(e, '/collection')}>
                Collection <Chevron className="dropdown-chevron" />
              </a>
              <ul className="dropdown-menu">
                {jewelleryCategories.map(category => (
                  <li key={category}>
                    <a className="dropdown-link"
                      href={jewelleryCategoryHref(category)}
                      onClick={(e) => go(e, '/collection', category)}>{category}</a>
                  </li>
                ))}
              </ul>
            </li>
            {secondaryLinks.map(({ label, path }) => (
              <li key={path} className="nav-item">
                <a href={path} className="nav-link" aria-current={currentPath === path ? 'page' : undefined}
                  onClick={event => go(event, path)}>{label}</a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="nav-actions">
          <a href={shortlistPath} className="shortlist-heart shortlist-nav"
            aria-current={currentPath === shortlistPath ? 'page' : undefined}
            aria-label={ids.length ? `Shortlist (${ids.length} saved)` : 'Shortlist'}
            title="Shortlist" onClick={event => go(event, shortlistPath)}>
            <HeartIcon />
            {ids.length > 0 && <span className="shortlist-count" aria-hidden="true">{ids.length}</span>}
          </a>
          <a href="/contact" className="nav-cta" aria-current={currentPath === '/contact' ? 'page' : undefined}
            onClick={event => go(event, '/contact')}>Contact</a>
          <button type="button" ref={toggleRef} className="mobile-toggle"
            aria-label={mobileMenuOpen ? 'Close navigation' : 'Open navigation'}
            aria-controls="mobile-nav-links" aria-expanded={mobileMenuOpen}
            onClick={() => {
              setMobileMenuOpen((open) => !open)
              setMobileCollectionOpen(false)
            }}>
            {mobileMenuOpen ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M3 6h18M3 12h18M3 18h18" />
              </svg>
            )}
          </button>
        </div>
      </header>
      {mobileMenu}
    </>
  )
}
