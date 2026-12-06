(() => {
  const loader = document.getElementById('home-loader')
  if (!/^\/+$/u.test(window.location.pathname)) return

  const minimumDisplayMs = 1400
  const startedAt = performance.now()
  document.documentElement.classList.add('home-loading')

  function lockRoot() {
    document.getElementById('root').inert = true
  }

  function release() {
    window.clearTimeout(timeout)
    window.clearTimeout(readyTimer)
    window.removeEventListener('lustria:home-ready', onReady)
    document.removeEventListener('DOMContentLoaded', lockRoot)
    loader.remove()
    const root = document.getElementById('root')
    if (root) root.inert = false
    document.documentElement.classList.remove('home-loading')
  }

  let readyTimer
  function onReady() {
    const remaining = minimumDisplayMs - (performance.now() - startedAt)
    if (remaining <= 0) release()
    else readyTimer = window.setTimeout(release, remaining)
  }

  const timeout = window.setTimeout(release, 8000)
  document.addEventListener('DOMContentLoaded', lockRoot, { once: true })
  window.addEventListener('lustria:home-ready', onReady, { once: true })
})()
