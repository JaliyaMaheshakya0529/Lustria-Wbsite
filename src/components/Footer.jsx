import { contactLink, customOrderLink } from '../utils/inquiries'
import { followLink } from '../utils/navigation'
import { useInquiryTracking } from '../hooks/useInquiryTracking'
import '../styles/Footer.css'

const currentYear = new Date().getFullYear()
const categories = [
  ['Gemstones', 'Loose Gemstones'],
  ['Rings', 'Rings'],
  ['Necklaces', 'Necklaces'],
]

export default function Footer({ onNavigate }) {
  const trackInquiry = useInquiryTracking()
  return (
    <footer className="footer" id="contact">
      <div className="footer-content">
        <div className="footer-col">
          <h4>Lustria Gem &amp; Jewellery</h4>
          <p>Handcrafted natural gemstones and bespoke sterling silver jewelry designed with precision and elegance.</p>
        </div>

        <div className="footer-col">
          <h4>Explore</h4>
          <ul>
            {categories.map(([category, label]) => (
              <li key={category}>
                <a href={`/collection?category=${category}`}
                  onClick={(event) => followLink(event, () => onNavigate('/collection', category))}>{label}</a>
              </li>
            ))}
          </ul>
        </div>

        <div className="footer-col">
          <h4>Connect</h4>
          <ul>
            {contactLink && <li><a href={contactLink} onClick={() => trackInquiry('general')} target="_blank" rel="noopener noreferrer">WhatsApp Support</a></li>}
            {customOrderLink && <li><a href={customOrderLink}>Custom Inquiries</a></li>}
            <li>Ja-Ela, Sri Lanka</li>
            <li><a href="/customer-care">Customer care &amp; privacy</a></li>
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
