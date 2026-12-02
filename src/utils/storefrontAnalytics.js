const measurementId = import.meta.env.VITE_GA4_MEASUREMENT_ID?.trim() ?? ''
const pixelId = import.meta.env.VITE_META_PIXEL_ID?.trim() ?? ''
const googleAnalyticsEnabled = /^G-[A-Z0-9]+$/.test(measurementId)
const metaPixelEnabled = /^\d+$/.test(pixelId)
export const storefrontAnalyticsEnabled = googleAnalyticsEnabled || metaPixelEnabled

let initialized = false

function loadScript(src) {
  const script = document.createElement('script')
  script.async = true
  script.src = src
  document.head.append(script)
}

function initialize() {
  initialized = true
  if (googleAnalyticsEnabled) {
    window.dataLayer ||= []
    window.gtag ||= function () { window.dataLayer.push(arguments) }
    window.gtag('js', new Date())
    window.gtag('config', measurementId, { send_page_view: false })
    loadScript(`https://www.googletagmanager.com/gtag/js?id=${measurementId}`)
  }
  if (metaPixelEnabled) {
    if (!window.fbq) {
      const fbq = function (...args) {
        if (fbq.callMethod) fbq.callMethod(...args)
        else fbq.queue.push(args)
      }
      fbq.queue = []
      fbq.push = fbq
      fbq.loaded = true
      fbq.version = '2.0'
      window.fbq = window._fbq = fbq
      loadScript('https://connect.facebook.net/en_US/fbevents.js')
    }
    window.fbq('init', pixelId)
  }
}

export function storefrontEvent(googleEvent, metaEvent, details = {}, metaDetails = details) {
  if (!storefrontAnalyticsEnabled) return
  if (!initialized) initialize()
  if (googleAnalyticsEnabled) window.gtag?.('event', googleEvent, details)
  if (metaPixelEnabled) window.fbq?.('track', metaEvent, metaDetails)
}
