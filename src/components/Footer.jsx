import { contactLink, customOrderLink } from '../utils/inquiries'
import { followLink } from '../utils/navigation'
import { useInquiryTracking } from '../hooks/useInquiryTracking'
import { jewelleryCategories, jewelleryCategoryHref } from '../utils/catalogue'
import '../styles/Footer.css'

const currentYear = new Date().getFullYear()

export default function Footer({ onNavigate }) {
  const trackInquiry = useInquiryTracking()
  return (
    <footer className="footer" id="contact">
      <div className="footer-content reveal-on-scroll">
        <div className="footer-brand">
          <img className="footer-logo" src="/Logo.png" alt="" width="640" height="640" loading="lazy" />
          <div className="footer-brand-copy">
            <h2>Lustria Gem &amp; Jewellery</h2>
            <p>Handcrafted Pure Stirling silver jewellery with natural gemstones.</p>
          </div>
        </div>

        <nav className="footer-nav" aria-labelledby="footer-explore">
          <h2 id="footer-explore">Explore</h2>
          <ul>
            {jewelleryCategories.map(category => (
              <li key={category}>
                <a href={jewelleryCategoryHref(category)}
                  onClick={event => followLink(event, () => onNavigate('/collection', category))}>{category}</a>
              </li>
            ))}
            <li><a href="/gemstones" onClick={event => followLink(event, () => onNavigate('/gemstones'))}>Loose Gemstones</a></li>
          </ul>
        </nav>

        <nav className="footer-nav" aria-labelledby="footer-connect">
          <h2 id="footer-connect">Connect</h2>
          <ul>
            {contactLink && <li><a href={contactLink} onClick={() => trackInquiry('general')} target="_blank" rel="noopener noreferrer">WhatsApp Support</a></li>}
            <li><a href={customOrderLink} onClick={event => followLink(event, () => onNavigate(customOrderLink))}>Custom Inquiries</a></li>
            <li><a href="/contact" onClick={event => followLink(event, () => onNavigate('/contact'))}>Contact &amp; location</a></li>
            <li><a href="/customer-care" onClick={event => followLink(event, () => onNavigate('/customer-care'))}>Customer care &amp; privacy</a></li>
          </ul>
        </nav>
      </div>

      <div className="footer-bottom">
        <p>&copy; {currentYear} Lustria. All rights reserved.</p>
        <p>Crafted with Natural Gemstones</p>
      </div>
    </footer>
  )
}
