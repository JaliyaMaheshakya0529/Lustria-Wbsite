export function getWhatsappNumber(value) {
  const input = (value ?? '').trim()
  if (!/^\+?[\d\s()-]+$/.test(input)) return null
  const digits = input.replace(/\D/g, '')
  return /^[1-9]\d{6,14}$/.test(digits) ? digits : null
}
