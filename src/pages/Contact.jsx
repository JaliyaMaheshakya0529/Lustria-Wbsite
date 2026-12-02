import { contactLink } from '../utils/inquiries'
import { businessContact } from '../utils/businessContact'
import { useInquiryTracking } from '../hooks/useInquiryTracking'
import '../styles/Contact.css'

const { telephone, email, locality, country, mapUrl, embedUrl } = businessContact(import.meta.env)

export default function Contact() {
  const track = useInquiryTracking()

  return (
    <section className="contact-page" aria-labelledby="contact-title">
      <header className="contact-heading">
        <h1 id="contact-title">Contact</h1>
        <p>Talk to us about a custom design, a gemstone or an existing order.</p>
      </header>
      <div className="contact-layout">
        <section className="contact-panel reveal-on-scroll" aria-labelledby="contact-details-title">
          <h2 id="contact-details-title">Get in touch</h2>
          <dl className="contact-details">
            {contactLink && <div>
              <dt>WhatsApp</dt>
              <dd><a href={contactLink} onClick={() => track('general')} target="_blank" rel="noopener noreferrer">Open WhatsApp</a></dd>
            </div>}
            {telephone && <div><dt>Mobile</dt><dd><a href={`tel:${telephone}`}>{telephone}</a></dd></div>}
            {email && <div><dt>Email</dt><dd><a href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}`}
              target="_blank" rel="noopener noreferrer">{email}</a></dd></div>}
          </dl>
        </section>
        <section className="contact-panel contact-location reveal-on-scroll" aria-labelledby="contact-map-title">
          <div className="contact-map-heading">
            <div><h2 id="contact-map-title">Find us</h2><p>{locality}, {country}</p></div>
            <a className="contact-directions" href={mapUrl}
              target="_blank" rel="noopener noreferrer">Open in Google Maps <span aria-hidden="true">↗</span></a>
          </div>
          <div className="contact-map-frame" data-lenis-prevent>
            <iframe title="Map of Lustria Gem & Jewellery" src={embedUrl}
              loading="lazy" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
          </div>
        </section>
      </div>
    </section>
  )
}
