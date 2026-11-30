import { getWhatsappNumber } from './whatsappNumber.js'

export const businessNumber = '94777137615'

export function businessContact(env) {
  const mobile = getWhatsappNumber(env.VITE_CONTACT_MOBILE || businessNumber)
  const configuredEmail = env.VITE_CONTACT_EMAIL?.trim() || 'lustriagem@gmail.com'
  const email = /^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(configuredEmail) ? configuredEmail : null
  const mapOverride = env.VITE_CONTACT_MAP_QUERY?.trim()
  const mapSearch = encodeURIComponent(mapOverride || '7.0702052,79.8912724')
  return {
    telephone: mobile ? `+${mobile}` : null,
    email,
    locality: 'Ja-Ela',
    country: 'Sri Lanka',
    mapUrl: mapOverride ? `https://www.google.com/maps/search/?api=1&query=${mapSearch}` : 'https://maps.app.goo.gl/kyoHnTa54MzbY3w19',
    embedUrl: `https://www.google.com/maps?q=${mapSearch}&output=embed`,
  }
}
