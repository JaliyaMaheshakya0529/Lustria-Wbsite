import { useEffect } from 'react'

export default function useScrollReveal(dependency) {
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            observer.unobserve(entry.target)
          }
        })
      },
      { rootMargin: '0px 0px -24px 0px' }
    )

    const targets = document.querySelectorAll('.reveal-on-scroll:not(.is-visible)')
    const viewportHeight = document.documentElement.clientHeight
    targets.forEach((element) => {
      const { top } = element.getBoundingClientRect()
      if (top < viewportHeight) {
        // Content already on screen should paint at full opacity.
        element.classList.add('is-visible')
      } else {
        element.classList.add('is-awaiting-reveal')
        observer.observe(element)
      }
    })

    return () => observer.disconnect()
  }, [dependency])
}
