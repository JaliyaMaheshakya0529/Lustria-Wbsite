import { useInquiryTracking } from '../hooks/useInquiryTracking'
import { useState } from 'react'
import { whatsappLink } from '../utils/inquiries'
import RingSizing from '../components/RingSizing'
import '../styles/CustomOrder.css'

const jewelleryTypes = ['Ring', 'Pendant', 'Necklace', 'Earrings', 'Bracelet', 'Other']

export default function CustomOrder() {
  const [error, setError] = useState('')
  const [invalidField, setInvalidField] = useState('')
  const [type, setType] = useState('Ring')
  const [submitting, setSubmitting] = useState(false)
  const track = useInquiryTracking()

  async function submit(event) {
    event.preventDefault()
    if (submitting) return
    setError('')
    setInvalidField('')
    const form = event.currentTarget
    const data = new FormData(form)
    const fields = Object.fromEntries(['name', 'type', 'ringSize', 'budget', 'description']
      .map(key => [key, String(data.get(key) ?? '').trim()]))
    if (!fields.name || !fields.description) {
      const field = fields.description ? 'name' : 'description'
      setInvalidField(field)
      setError('Enter your name and a short description of your design.')
      form.elements.namedItem(field).focus()
      return
    }
    const message = [
      'Hello Lustria, I would like to discuss a custom piece.',
      '', 'Name: ' + fields.name, 'Piece: ' + fields.type,
      ...(fields.ringSize ? ['Ring size: ' + fields.ringSize] : []),
      'Design brief: ' + fields.description, 'Budget (LKR): ' + (fields.budget || 'To discuss'),
    ].join('\n')
    const link = whatsappLink(message)
    if (!link) {
      setError('WhatsApp contact is temporarily unavailable. Please try again later.')
      return
    }
    setSubmitting(true)
    try {
      await Promise.race([track('custom'), new Promise(resolve => setTimeout(resolve, 300))])
      if (form.isConnected) window.location.assign(link)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="bespoke-page" aria-labelledby="custom-order-title">
      <header className="bespoke-intro">
        <h1 id="custom-order-title">Custom Jewellery</h1>
        <p>Start with an idea, a favourite gemstone or a design you’ve seen. You can share a reference photo when the conversation opens in WhatsApp.</p>
      </header>
      <div className="bespoke-layout">
        <form id="custom-inquiry" aria-label="Tell us about your piece" className="bespoke-form reveal-on-scroll" tabIndex={-1} onSubmit={submit}
          onChange={event => {
            if (event.target.name === invalidField) {
              setInvalidField('')
              setError('')
            }
          }}>
          <fieldset className="bespoke-types">
            <legend>Jewellery type</legend>
            <div className="bespoke-type-options">
              {jewelleryTypes.map(option => (
                <label key={option}>
                  <input type="radio" name="type" value={option} checked={type === option} onChange={() => setType(option)} />
                  <span>{option}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label>
            <span>Your idea</span>
            <textarea name="description" required maxLength={600} rows={3}
              aria-invalid={invalidField === 'description' || undefined}
              aria-describedby={invalidField === 'description' ? 'bespoke-error bespoke-design-help' : 'bespoke-design-help'} />
            <small id="bespoke-design-help">For example, an oval blue sapphire in a simple silver setting.</small>
          </label>
          <label>
            <span>Your name</span>
            <input name="name" autoComplete="name" required maxLength={90}
              aria-invalid={invalidField === 'name' || undefined}
              aria-describedby={invalidField === 'name' ? 'bespoke-error' : undefined} />
          </label>
          <details className="bespoke-optional" open>
            <summary>Optional details</summary>
            <div className="bespoke-grid">
              <label><span>Budget in LKR</span><input name="budget" maxLength={60} placeholder="e.g. 15,000–25,000" /></label>
              <label hidden={type !== 'Ring'} className="bespoke-size">
                <span>Ring size</span>
                <input name="ringSize" disabled={type !== 'Ring'} maxLength={40} placeholder="e.g. US 7 or 17 mm" />
              </label>
              {type === 'Ring' && <RingSizing />}
            </div>
          </details>
          {error && <p className="bespoke-error" id="bespoke-error" role="alert">{error}</p>}
          <div className="bespoke-actions">
            <button className="btn-primary" type="submit" disabled={submitting}>
              {submitting ? 'Opening WhatsApp…' : 'Continue to WhatsApp'}
            </button>
            <p className="bespoke-handoff">Review and send your message in WhatsApp.</p>
          </div>
        </form>
        <section className="bespoke-process reveal-on-scroll" aria-labelledby="bespoke-process-title">
          <h2 id="bespoke-process-title">What happens next</h2>
          <ol>
            <li><strong>We discuss your idea</strong><span>We’ll talk through the gemstone, setting and fit with you.</span></li>
            <li><strong>You approve the details</strong><span>We confirm the design, price and timing with you before we start.</span></li>
            <li><strong>We make your piece</strong><span>Your design is handcrafted and finished in Pure Stirling silver.</span></li>
          </ol>
          <a href="/#collection">See our Signature Creations <span aria-hidden="true">↗</span></a>
        </section>
      </div>
    </section>
  )
}
