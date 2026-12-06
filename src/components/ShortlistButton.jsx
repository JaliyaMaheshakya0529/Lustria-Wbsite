import useShortlist from '../hooks/useShortlist'
import '../styles/Shortlist.css'

export function HeartIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20.8 4.8a5.2 5.2 0 0 0-7.4 0L12 6.2l-1.4-1.4a5.2 5.2 0 0 0-7.4 7.4L12 21l8.8-8.8a5.2 5.2 0 0 0 0-7.4Z" />
    </svg>
  )
}

export default function ShortlistButton({ product, iconOnly = false }) {
  const { ids, update } = useShortlist()
  const saved = ids.includes(product._id)
  return (
    <button type="button" className={iconOnly ? 'shortlist-heart shortlist-card-save' : 'btn-outline shortlist-save'}
      aria-label={`Save to shortlist: ${product.name}`} aria-pressed={saved}
      title={iconOnly ? (saved ? 'Remove from shortlist' : 'Save to shortlist') : undefined}
      onClick={() => update(product._id, !saved)}>
      <HeartIcon />
      {!iconOnly && 'Save to shortlist'}
    </button>
  )
}
