import { useInquiryTracking } from '../hooks/useInquiryTracking'
import { useState } from 'react'
import { whatsappLink } from '../utils/inquiries'
import RingSizing from '../components/RingSizing'
import '../styles/CustomOrder.css'

const jewelleryTypes = ['Ring', 'Pendant', 'Necklace', 'Earrings', 'Bracelet', 'Other']

export default function CustomOrder() {
  const [error, setError] = useState('')
  const [type, setType] = useState('Ring')
  const [submitting, setSubmitting] = useState(false)
  const track = useInquiryTracking()
  async function submit(event) {
    event.preventDefault()
    if (submitting) return
    setError('')
    const form = event.currentTarget
    const data = new FormData(form)
    const fields = Object.fromEntries(['name', 'type', 'ringSize', 'budget', 'description']
      .map(key => [key, String(data.get(key) ?? '').trim()]))
    if (!fields.name || !fields.description) {
      setError('Enter your name and a short description of your design.')
      form.elements.namedItem(fields.description ? 'name' : 'description').focus()
      return
    }
    const message = [
      'Hello Lustria, I would like to discuss a custom piece.',
      '', 'Name: ' + fields.name, 'Piece: ' + fields.type,
      ...(fields.ringSize ? ['Size: ' + fields.ringSize] : []),
      'Design brief: ' + fields.description, 'Budget (LKR): ' + (fields.budget || 'To discuss'),
    ].join('\n')
    const link = whatsappLink(message)
    if (!link) {
      setError('WhatsApp contact is temporarily unavailable. Please try again later.')
      return
    }
    setSubmitting(true)
    try {
      await Promise.race([track("custom"), new Promise(resolve => setTimeout(resolve, 300))])
      if (form.isConnected) window.location.assign(link)
    } finally {
      setSubmitting(false)
    }
  }
  return (
    <section className="bespoke-page" aria-labelledby="custom-order-title">
      <h1 id="custom-order-title">Custom Jewellery Inquiry</h1>
      <form className="bespoke-form" onSubmit={submit}>
        <fieldset>
          <legend>Design details</legend>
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
          <label>Design brief<textarea name="description" required maxLength={600} rows={4} placeholder="For example, an oval blue sapphire in a simple silver setting…" /></label>
          <div className="bespoke-grid">
            <label><span>Size <small>(optional)</small></span><input name="ringSize" maxLength={40} placeholder="US 7, 17 mm, or unsure" /><small>Include the sizing system if you know it.</small></label>
            <label><span>Budget in LKR <small>(optional)</small></span><input name="budget" maxLength={60} placeholder="15,000 – 25,000" /></label>
          </div>
          {type === 'Ring' && <RingSizing />}
        </fieldset>
        <fieldset>
          <legend>Contact details</legend>
          <label>Full name<input name="name" autoComplete="name" required maxLength={90} /></label>
        </fieldset>
        {error && <p className="bespoke-error" role="alert">{error}</p>}
        <p className="bespoke-handoff">Review your message in WhatsApp, then send it to start the conversation.</p>
        <button className="bespoke-submit" type="submit" disabled={submitting}>
          {submitting ? 'Opening WhatsApp…' : 'Continue to WhatsApp'}
        </button>
      </form>
    </section>
  )
}
