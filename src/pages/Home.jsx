import { followLink } from '../utils/navigation'
import OurWork from '../components/OurWork'
import SignatureCreations from '../components/SignatureCreations'
import Benefits from '../components/Benefits'
import Reviews from '../components/Reviews'
import { CatalogueBoundary } from '../components/CatalogueData'
import useScrollReveal from '../hooks/useScrollReveal'
import { customOrderLink } from '../utils/inquiries'
import { jewelleryCategories, jewelleryCategoryHref } from '../utils/catalogue'
import { useQueries } from 'convex/react'
import { api } from '../../convex/_generated/api'
import LoadingImage from '../components/LoadingImage'
import { compactHeroImages, heroImageSizes, wideHeroImage } from '../utils/heroImages'
import '../styles/Home.css'

const homeCategories = [
  ...jewelleryCategories.map(category => ({ category, label: category, path: '/collection', href: jewelleryCategoryHref(category) })),
  { category: 'Gemstones', label: 'Loose Gemstones', path: '/gemstones', href: '/gemstones' },
]
const categoryPreviews = Object.fromEntries(homeCategories.map(({ category }) => [category, {
  query: api.products.listCollection,
  args: { category, sort: 'featured', paginationOpts: { numItems: 1, cursor: null } },
}]))

function ShopByCategory({ onNavigate }) {
  const previews = useQueries(categoryPreviews)

  return (
    <section className="home-categories reveal-on-scroll" aria-labelledby="home-categories-title">
      <h2 id="home-categories-title">Shop by Category</h2>
      <ul>
        {homeCategories.map(({ category, label, path, href }) => {
          const imageUrl = previews[category]?.page?.[0]?.imageUrl
          return (
            <li key={category}>
              <a href={href} onClick={event => followLink(event, () => onNavigate(path, path === '/collection' ? category : null))}>
                <span className="home-category-image" aria-hidden="true">
                  {imageUrl && <LoadingImage key={imageUrl} src={imageUrl} alt="" loading="lazy" />}
                </span>
                <span className="home-category-label">{label}<span aria-hidden="true">↗</span></span>
              </a>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function finishHomeLoading() {
  window.dispatchEvent(new Event('lustria:home-ready'))
}

function checkHeroImage(image) {
  if (image?.complete) finishHomeLoading()
}

export default function Home({ onExplore, onNavigate }) {
  useScrollReveal()

  return (
    <>
      <section className="hero-minimal">
        <picture className="hero-background" aria-hidden="true">
          {compactHeroImages.map(({ media, srcSet }) => (
            <source key={media} media={media} type="image/webp" srcSet={srcSet} sizes={heroImageSizes} />
          ))}
          <img ref={checkHeroImage} src={wideHeroImage} alt="" fetchPriority="high" decoding="async" onLoad={finishHomeLoading} onError={finishHomeLoading} />
        </picture>
        <div className="hero-content reveal-on-scroll">
          <h1 className="hero-brand-name">Lustria Gem &amp; Jewellery</h1>
          <p className="hero-script-tagline">A gem for everyone</p>
          <p className="hero-subtext">
            Custom Pure Stirling silver jewellery with natural gemstones, made to order in Sri Lanka.
          </p>
          <div className="hero-actions">
            <a
              href="/collection"
              className="btn-primary"
              onClick={event => followLink(event, onExplore)}
            >
              Explore Collection
            </a>
            <a href={customOrderLink} className="btn-outline"
              onClick={event => followLink(event, () => onNavigate(customOrderLink))}>
              Custom Jewellery
            </a>
          </div>
        </div>
      </section>

      <ShopByCategory onNavigate={onNavigate} />

      <div className="reveal-on-scroll">
        <span className="section-divider" aria-hidden="true" />
      </div>

      <div className="reveal-on-scroll">
        <CatalogueBoundary>
          <SignatureCreations onExplore={onExplore} onNavigate={onNavigate} />
        </CatalogueBoundary>
      </div>

      <div className="reveal-on-scroll">
        <span className="section-divider" aria-hidden="true" />
      </div>

      <div className="reveal-on-scroll">
        <OurWork />
      </div>

      <div className="reveal-on-scroll">
        <Benefits />
      </div>

      <div className="reveal-on-scroll">
        <span className="section-divider" aria-hidden="true" />
      </div>

      <div className="reveal-on-scroll">
        <Reviews />
      </div>
    </>
  )
}
