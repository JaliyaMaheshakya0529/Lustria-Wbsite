import { useEffect, useState } from 'react'
import '../styles/ScrollToTop.css'

export default function ScrollToTop({ onScrollToTop }) {
  const [pastTop, setPastTop] = useState(false)
  const [scrollLocked, setScrollLocked] = useState(false)

  useEffect(() => {
    const updateVisibility = () => setPastTop(window.scrollY >= 400)
    const updateScrollLock = event => setScrollLocked(Boolean(event.detail?.locked))

    updateVisibility()
    window.addEventListener('scroll', updateVisibility, { passive: true })
    window.addEventListener('lustria:scroll-lock', updateScrollLock)
    return () => {
      window.removeEventListener('scroll', updateVisibility)
      window.removeEventListener('lustria:scroll-lock', updateScrollLock)
    }
  }, [])

  const visible = pastTop && !scrollLocked

  return (
    <button className={visible ? 'back-to-top is-visible' : 'back-to-top'}
      type="button" aria-label="Back to top" inert={!visible} onClick={onScrollToTop}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 19V5m-6 6 6-6 6 6" />
      </svg>
      <span>Back to top</span>
    </button>
  )
}
