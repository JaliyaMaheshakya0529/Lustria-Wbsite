import { getWhatsappNumber } from './whatsappNumber'

const whatsappNumber = getWhatsappNumber(import.meta.env.VITE_WHATSAPP_NUMBER)

export function whatsappLink(message) {
  return whatsappNumber
    ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`
    : null
}

export const contactLink = whatsappLink('Hello Lustria, I would like to inquire about your jewellery.')
export const customOrderLink = '/custom-order'
