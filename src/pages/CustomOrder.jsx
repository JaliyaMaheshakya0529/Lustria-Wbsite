import { useInquiryTracking } from '../hooks/useInquiryTracking'
import { useState } from 'react'
import { whatsappLink } from '../utils/inquiries'
import '../styles/CustomOrder.css'

const jewelleryTypes = ['Ring', 'Pendant', 'Necklace', 'Earrings', 'Bracelet', 'Other']

export default function CustomOrder() {
  const [error, setError] = useState('')
  const track = useInquiryTracking()
  async function submit(event) {
    event.preventDefault()
    setError('')
    const data = new FormData(event.currentTarget)
    const fields = Object.fromEntries(['name', 'type', 'ringSize', 'budget', 'description']
      .map(key => [key, String(data.get(key) ?? '').trim()]))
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
    await Promise.race([track("custom"), new Promise(resolve => setTimeout(resolve, 300))])
    window.location.assign(link)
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
              {jewelleryTypes.map(type => (
                <label key={type}>
                  <input type="radio" name="type" value={type} defaultChecked={type === 'Ring'} />
                  <span>{type}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label>Design brief<textarea name="description" required maxLength={600} rows={4} placeholder="For example, an oval blue sapphire in a simple silver setting…" /></label>
          <div className="bespoke-grid">
            <label><span>Size <small>(optional)</small></span><input name="ringSize" maxLength={40} placeholder="US 7, 17 mm, or unsure" /><small>Include the sizing system if you know it.</small></label>
            <label><span>Budget in LKR <small>(optional)</small></span><input name="budget" maxLength={60} placeholder="15,000 – 25,000" /></label>
          </div>
        </fieldset>
        <fieldset>
          <legend>Contact details</legend>
          <label>Full name<input name="name" autoComplete="name" required maxLength={90} /></label>
        </fieldset>
        {error && <p className="bespoke-error" role="alert">{error}</p>}
        <button className="bespoke-submit" type="submit">Continue to WhatsApp</button>
      </form>
    </section>
  )
}
