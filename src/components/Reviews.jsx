import { useEffect, useRef } from 'react'
import "../styles/Reviews.css";
// Customer-supplied excerpts. Recommendations are not star ratings.
const reviews = [
  {
    author: "Sandeepa Weerasinghe",
    quote:
      "I had an absolutely marvellous experience with Lustria Gem & jewellery! I ordered a customized silver necklace, ring, and earrings with tourmaline gemstones, and the final products exceeded my expectations!",
  },
  {
    author: "Salinda Wijesinghe",
    quote:
      "Ordered a ring with my own unique design from Lustria, and I received the ring even earlier than I was expected. The design has been so much better than my expectations. Quality and standards are superb.",
  },
  {
    author: "Prabha Sooriyaarachchi",
    quote: "My ring is so stunning and looking is elegant. Thankyou so much ❤️",
  },
];
const scrollSpeed = 28

function ReviewCard({ review }) {
  const initials = review.author.split(' ').slice(0, 2).map(name => name[0]).join('')
  return (
    <li className="review-card">
      <span aria-hidden="true" className="review-quote-mark">“</span>
      <blockquote>{review.quote}</blockquote>
      <div className="review-author">
        <span className="review-avatar" aria-hidden="true">{initials}</span>
        <strong>{review.author}</strong>
      </div>
    </li>
  )
}

export default function Reviews() {
  const viewportRef = useRef(null)
  const groupRef = useRef(null)

  useEffect(() => {
    const viewport = viewportRef.current
    const group = groupRef.current
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let visible = false
    let previous = 0
    let carry = 0
    let loopWidth = group.getBoundingClientRect().width

    function advance(now) {
      const elapsed = Math.min(50, now - (previous || now))
      previous = now
      if (loopWidth > 0) {
        carry += elapsed * scrollSpeed / 1000
        const pixels = Math.floor(carry)
        if (pixels) {
          carry -= pixels
          viewport.scrollLeft = (viewport.scrollLeft + pixels) % loopWidth
        }
      }
      frame = requestAnimationFrame(advance)
    }

    function sync() {
      cancelAnimationFrame(frame)
      previous = 0
      if (visible && !motion.matches) frame = requestAnimationFrame(advance)
    }

    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })
    const resize = new ResizeObserver(() => {
      loopWidth = group.getBoundingClientRect().width
    })
    intersection.observe(viewport)
    resize.observe(group)
    motion.addEventListener('change', sync)
    return () => {
      cancelAnimationFrame(frame)
      intersection.disconnect()
      resize.disconnect()
      motion.removeEventListener('change', sync)
    }
  }, [])

  return (
    <section className="reviews-section" id="reviews" aria-labelledby="reviews-title">
      <header className="reviews-heading">
        <h2 id="reviews-title">Customer Experiences</h2>
      </header>
      <div className="reviews-viewport" ref={viewportRef}
        tabIndex={0} role="region" aria-label="Customer reviews" data-lenis-prevent-horizontal>
        <div className="reviews-track">
          <ul className="reviews-group" ref={groupRef}>
            {reviews.map(review => <ReviewCard key={review.author} review={review} />)}
          </ul>
          <ul className="reviews-group reviews-repeat" aria-hidden="true">
            {reviews.map(review => <ReviewCard key={review.author} review={review} />)}
          </ul>
        </div>
      </div>
    </section>
  )
}
