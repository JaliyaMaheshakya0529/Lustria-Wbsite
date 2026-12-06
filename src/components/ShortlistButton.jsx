import useShortlist from '../hooks/useShortlist'
import '../styles/Shortlist.css'

export function HeartIcon({ classic = false }) {
  const path = classic
    ? 'M20.8 4.8a5.2 5.2 0 0 0-7.4 0L12 6.2l-1.4-1.4a5.2 5.2 0 0 0-7.4 7.4L12 21l8.8-8.8a5.2 5.2 0 0 0 0-7.4Z'
    : 'M12 19.5C7.5 16.02 3.4 12.86 3.4 9c0-2.55 1.87-4.5 4.25-4.5 1.48 0 2.92.79 4.35 2.4 1.43-1.61 2.87-2.4 4.35-2.4 2.38 0 4.25 1.95 4.25 4.5 0 3.86-4.1 7.02-8.6 10.5Z'
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={classic ? 1.7 : 1.65}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  )
}

export default function ShortlistButton({ product, iconOnly = false }) {
  const { ids, update } = useShortlist()
  const saved = ids.includes(product._id)
  return (
    <button type="button" className={iconOnly ? 'shortlist-card-save' : 'btn-outline shortlist-save'}
      aria-label={`Save to shortlist: ${product.name}`} aria-pressed={saved}
      title={iconOnly ? (saved ? 'Remove from shortlist' : 'Save to shortlist') : undefined}
      onClick={() => update(product._id, !saved)}>
      <HeartIcon />
      {!iconOnly && 'Save to shortlist'}
    </button>
  )
}
