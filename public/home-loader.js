(() => {
  const loader = document.getElementById('home-loader')
  if (!/^\/+$/u.test(window.location.pathname)) return

  const root = document.getElementById('root')
  const minimumDisplayMs = 1400
  const startedAt = performance.now()
  root.inert = true
  document.documentElement.classList.add('home-loading')
  loader.hidden = false

  function release() {
    window.clearTimeout(timeout)
    window.clearTimeout(readyTimer)
    window.removeEventListener('lustria:home-ready', onReady)
    loader.remove()
    root.inert = false
    document.documentElement.classList.remove('home-loading')
  }

  let readyTimer
  function onReady() {
    const remaining = minimumDisplayMs - (performance.now() - startedAt)
    if (remaining <= 0) release()
    else readyTimer = window.setTimeout(release, remaining)
  }

  const timeout = window.setTimeout(release, 8000)
  window.addEventListener('lustria:home-ready', onReady, { once: true })
})()
