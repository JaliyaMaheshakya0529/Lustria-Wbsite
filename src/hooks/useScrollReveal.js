import { useEffect } from 'react'

const revealSelector = '.reveal-on-scroll:not(.is-visible)'

export default function useScrollReveal(enabled) {
  useEffect(() => {
    if (!enabled || typeof IntersectionObserver === 'undefined') return

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const pending = new Set()
    const observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue
        target.classList.add('is-visible')
        observer.unobserve(target)
        pending.delete(target)
      }
    })

    function observe(target) {
      if (pending.has(target)) return
      // Keep above-the-fold content and restored scroll positions readable on arrival.
      if (motion.matches || target.getBoundingClientRect().top < document.documentElement.clientHeight) {
        target.classList.add('is-visible')
        return
      }
      target.classList.add('is-awaiting-reveal')
      pending.add(target)
      observer.observe(target)
    }

    function scan(node) {
      if (!(node instanceof Element) || !node.isConnected) return
      if (node.matches(revealSelector)) observe(node)
      node.querySelectorAll(revealSelector).forEach(observe)
    }

    const changes = new MutationObserver(records => {
      for (const record of records) record.addedNodes.forEach(scan)
      for (const target of pending) {
        if (target.isConnected) continue
        observer.unobserve(target)
        pending.delete(target)
      }
    })

    scan(document.body)
    changes.observe(document.body, { childList: true, subtree: true })
    return () => {
      changes.disconnect()
      observer.disconnect()
      for (const target of pending) target.classList.remove('is-awaiting-reveal')
    }
  }, [enabled])
}
