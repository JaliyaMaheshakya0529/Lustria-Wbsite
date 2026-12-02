import { followLink } from '../utils/navigation'
import LoadingImage from '../components/LoadingImage'
import '../styles/OurWork.css'
import '../styles/About.css'

const aboutPhotos = import.meta.glob('../assets/about/*.webp', {
  eager: true,
  import: 'default',
  query: '?url',
})

function StoryImage({ image, alt, className = '' }) {
  const src = aboutPhotos[`../assets/about/${image}.webp`]

  return (
    <div className={`about-photo ${className}`}>
      <span className="about-photo-placeholder" aria-hidden="true" />
      {src && <LoadingImage key={src} src={src} alt={alt} loading={image === 'hero' ? 'eager' : 'lazy'} />}
    </div>
  )
}

function Divider() {
  return (
    <div className="about-divider-wrap reveal-on-scroll" aria-hidden="true">
      <span className="section-divider" />
    </div>
  )
}

const steps = [
  {
    number: '01',
    title: 'Choose the gemstone',
    text: 'We start with the colour, shape and character of a natural gemstone, or with the stone you have in mind.',
    image: 'gems'
  },
  {
    number: '02',
    title: 'Shape the idea',
    text: 'We discuss the style, proportions and personal touches, refining the design for the person who will wear it.',
    image: 'design'
  },
  {
    number: '03',
    title: 'Craft the setting',
    text: 'The design takes shape in Pure Stirling silver, with the setting made to complement and securely hold the gemstone.',
    image: 'crafting'
  },
  {
    number: '04',
    title: 'Finish with care',
    text: 'The piece is checked and finished before it is ready to become part of someone’s everyday life or special occasion.',
    image: 'finish'
  }
]

export default function About({ onExplore }) {
  return (
    <div className="about-page">
      <section className="about-hero" aria-labelledby="about-page-heading">
        <div className="about-container about-hero-grid">
          <div className="about-hero-copy reveal-on-scroll">
            <h1 id="about-page-heading">About Lustria</h1>
            <p className="about-script">Jewellery with a story</p>
            <p className="about-lead">
              We believe the most meaningful jewellery begins with something personal:
              a colour you love, a memory you treasure, or a gemstone that simply feels like you.
            </p>
          </div>
          <StoryImage image="hero" alt="Elegant gemstone jewellery in a refined arrangement" className="about-hero-image" />
        </div>
      </section>

      <Divider />

      <section id="about-story" className="about-section" aria-labelledby="about-story-title">
        <div className="about-container about-editorial-grid">
          <div className="about-editorial-copy reveal-on-scroll">
            <h2 id="about-story-title" className="about-heading">Our Story</h2>
            <p>
              Lustria grew from a love for the beauty and individuality of Sri Lankan gemstones.
              No two natural stones are exactly alike. We wanted our jewellery to celebrate
              that difference, not hide it.
            </p>
            <p>
              Our approach brings together natural gemstones, Pure Stirling silver,
              and thoughtful designs that feel elegant without being complicated.
              From a simple everyday pendant to a one-of-a-kind gift, we focus on
              creating pieces with a personal connection.
            </p>
          </div>
          <StoryImage image="story" alt="Oval pink gemstone ring with four clear side stones in an open ring box" className="about-editorial-image about-story-image" />
        </div>
      </section>

      <Divider />

      <section className="about-section" aria-labelledby="about-inspiration-title">
        <div className="about-container about-editorial-grid">
          <StoryImage image="inspiration" alt="Six loose faceted gemstones in blue, pink, green, yellow and purple on a grey surface" className="about-editorial-image about-inspiration-image" />
          <div className="about-editorial-copy reveal-on-scroll">
            <h2 id="about-inspiration-title" className="about-heading">Where Our Inspiration Comes From</h2>
            <p>
              Inspiration often begins with the gemstone itself: the depth of a sapphire,
              the softness of a rose-toned stone, or the natural variations that make
              each gem distinctive.
            </p>
            <p>
              We also draw inspiration from the people who wear our pieces — their stories,
              milestones, preferences and ideas. That is why we favour designs that let
              the gem shine while remaining comfortable and timeless.
            </p>
          </div>
        </div>
      </section>

      <Divider />

      <section className="about-section" aria-labelledby="about-solutions-title">
        <div className="about-container about-editorial-grid">
          <div className="about-editorial-copy reveal-on-scroll">
            <h2 id="about-solutions-title" className="about-heading">What We Can Create for You</h2>
            <p>
              Finding something meaningful should feel exciting, not difficult.
              Whether you have a clear idea or only a gemstone colour in mind,
              we help you turn it into a piece you will enjoy wearing.
            </p>
            <ul className="about-solution-list">
              <li><strong>Personalised jewellery</strong><span>Rings, pendants, earrings and bracelets adapted to your style.</span></li>
              <li><strong>Gemstone choices</strong><span>Explore natural stones in colours and shapes that speak to you.</span></li>
              <li><strong>Made for meaningful moments</strong><span>Thoughtful gifts, keepsakes and pieces designed around your own ideas.</span></li>
            </ul>
            <a href="/collection" className="btn-primary" onClick={event => followLink(event, onExplore)}>Explore Collection</a>
          </div>
          <StoryImage image="custom" alt="Pink gemstone ring, yellow signet ring and red halo pendant on linen" className="about-editorial-image" />
        </div>
      </section>

      <Divider />

      <section className="about-section about-process" aria-labelledby="about-process-title">
        <div className="about-container">
          <div className="about-process-heading reveal-on-scroll">
            <h2 id="about-process-title" className="about-heading">How Your Jewellery Comes to Life</h2>
            <p>From the first gemstone to the finished piece, every step begins with intention.</p>
          </div>
          <div className="about-process-grid">
            {steps.map((step) => (
              <article className="about-process-card reveal-on-scroll" key={step.number}>
                <StoryImage image={step.image} alt={`${step.title} — illustrative jewellery photography`} className="about-process-photo" />
                <div className="about-process-info">
                  <span className="about-step-number">{step.number}</span>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <Divider />

      <section className="about-closing about-section" aria-labelledby="about-closing-title">
        <div className="about-container reveal-on-scroll">
          <h2 id="about-closing-title" className="about-heading">Let’s Create Something Personal</h2>
          <p>Discover a design you love, or begin with your own idea. We would love to help bring it to life.</p>
          <a href="/collection" className="btn-primary" onClick={event => followLink(event, onExplore)}>Discover the Collection</a>
        </div>
      </section>
    </div>
  )
}
