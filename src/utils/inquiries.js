import { getWhatsappNumber } from './whatsappNumber'
import { businessNumber } from './businessContact'

export const whatsappNumber = getWhatsappNumber(import.meta.env.VITE_WHATSAPP_NUMBER || businessNumber)

export function whatsappLink(message) {
  return whatsappNumber
    ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`
    : null
}

export const contactLink = whatsappLink('Hello Lustria, I would like to inquire about your jewellery.')
export const customOrderLink = '/custom-order'
