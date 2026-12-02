import RingSizing from '../components/RingSizing'
import { storefrontAnalyticsEnabled } from '../utils/storefrontAnalytics'
import '../styles/CustomerCare.css'

export default function CustomerCare() {
  return (
    <section className="care-page" aria-labelledby="care-title">
      <header className="care-heading">
        <h1 id="care-title">Customer Care</h1>
        <p>Made-to-order jewellery and care for your piece.</p>
      </header>

      <div className="care-topics">
        <section className="reveal-on-scroll">
          <h2>Made to order</h2>
          <p>Our jewellery is made for each order. Catalogue photos show the design. Natural gemstones can vary in colour, shape and size.</p>
        </section>
        <section className="reveal-on-scroll">
          <h2>Gemstone details</h2>
          <p>Ask about the weight, treatments and availability of a laboratory report for the gemstone you are considering.</p>
        </section>
        <section className="reveal-on-scroll">
          <h2>Sizing and delivery</h2>
          <div>
            <p>Before ordering, ask us to confirm the fit, production estimate and delivery cost for your location. Ask about resizing and return options for your piece.</p>
            <RingSizing />
          </div>
        </section>
        <section className="reveal-on-scroll">
          <h2>Caring for Pure Stirling silver</h2>
          <p>Wipe your piece with a soft cloth after wearing it and store it separately in a dry pouch. Take it off before swimming and keep it away from perfume and household cleaners.</p>
        </section>
        <section className="reveal-on-scroll">
          <h2>Privacy</h2>
          <div>
            <p>We use a session identifier to count visits and inquiry button clicks. Our internal analytics records are scheduled for deletion after 90 days.</p>
            {storefrontAnalyticsEnabled && (
              <p>We also use third-party analytics to measure page visits, product selections and inquiry clicks. These services may use cookies.</p>
            )}
          </div>
        </section>
      </div>
    </section>
  )
}
