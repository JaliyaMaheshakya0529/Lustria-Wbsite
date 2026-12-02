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
        <div className="footer-col footer-brand">
          <h2>Lustria Gem &amp; Jewellery</h2>
          <p>Handcrafted Pure Stirling silver jewellery with natural gemstones.</p>
        </div>

        <div className="footer-col">
          <h2>Explore</h2>
          <ul>
            {jewelleryCategories.map(category => (
              <li key={category}>
                <a href={jewelleryCategoryHref(category)}
                  onClick={event => followLink(event, () => onNavigate('/collection', category))}>{category}</a>
              </li>
            ))}
            <li><a href="/gemstones" onClick={event => followLink(event, () => onNavigate('/gemstones'))}>Loose Gemstones</a></li>
          </ul>
        </div>

        <div className="footer-col">
          <h2>Connect</h2>
          <ul>
            {contactLink && <li><a href={contactLink} onClick={() => trackInquiry('general')} target="_blank" rel="noopener noreferrer">WhatsApp Support</a></li>}
            <li><a href={customOrderLink} onClick={event => followLink(event, () => onNavigate(customOrderLink))}>Custom Inquiries</a></li>
            <li><a href="/contact" onClick={event => followLink(event, () => onNavigate('/contact'))}>Contact &amp; location</a></li>
            <li><a href="/customer-care" onClick={event => followLink(event, () => onNavigate('/customer-care'))}>Customer care &amp; privacy</a></li>
          </ul>
        </div>
      </div>

      <div className="footer-bottom">
        <p>&copy; {currentYear} Lustria. All rights reserved.</p>
        <p>Crafted with Natural Gemstones</p>
      </div>
    </footer>
  )
}
