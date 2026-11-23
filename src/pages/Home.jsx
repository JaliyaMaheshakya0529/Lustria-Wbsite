import { followLink } from '../utils/navigation'
import OurWork from '../components/OurWork'
import SignatureCreations from '../components/SignatureCreations'
import Benefits from '../components/Benefits'
import Reviews from '../components/Reviews'
import { CatalogueBoundary } from '../components/CatalogueData'
import useScrollReveal from '../hooks/useScrollReveal'
import { customOrderLink } from '../utils/inquiries'
import '../styles/Home.css'

export default function Home({ onExplore, onNavigate }) {
  useScrollReveal()

  return (
    <>
      <section className="hero-minimal">
        <div className="hero-content reveal-on-scroll">
          <h1 className="hero-brand-name">Lustria Gem &amp; Jewellery</h1>
          <p className="hero-script-tagline">A gem for everyone</p>
          <p className="hero-subtext">
            Authentic natural gemstones, handcrafted in solid sterling silver.
          </p>
          <div className="hero-actions">
            <a
              href="/collection"
              className="btn-primary"
              onClick={event => followLink(event, onExplore)}
            >
              Explore Collection
            </a>
            {customOrderLink && (
              <a href={customOrderLink} className="btn-outline">
                Custom Order
              </a>
            )}
          </div>
        </div>
      </section>

      <div className="reveal-on-scroll">
        <span className="ceperate" aria-hidden="true" />
      </div>

      <div className="reveal-on-scroll">
        <OurWork />
      </div>

      <div className="reveal-on-scroll">
        <span className="ceperate" aria-hidden="true" />
      </div>

      <div className="reveal-on-scroll">
        <CatalogueBoundary>
          <SignatureCreations onExplore={onExplore} onNavigate={onNavigate} />
        </CatalogueBoundary>
      </div>

      <div className="reveal-on-scroll">
        <span className="ceperate" aria-hidden="true" />
      </div>

      <div className="reveal-on-scroll">
        <Benefits />
      </div>

      <div className="reveal-on-scroll">
        <span className="ceperate" aria-hidden="true" />
      </div>

      <div className="reveal-on-scroll">
        <Reviews />
      </div>
    </>
  )
}
