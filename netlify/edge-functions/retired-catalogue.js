import { redirectRetiredCatalogue } from '../../src/utils/catalogue.js'

export default function retiredCatalogue(request, context) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return context.next()
  const url = new URL(request.url)
  return redirectRetiredCatalogue(url) ? Response.redirect(url, 301) : context.next()
}
