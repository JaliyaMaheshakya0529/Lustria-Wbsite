const formatPrice = new Intl.NumberFormat('en-LK', {
  style: 'currency', currency: 'LKR', maximumFractionDigits: 2, minimumFractionDigits: 0,
})

export default function PriceRange({ bounds, minPrice, maxPrice, onChange }) {
  const floor = bounds ? Math.floor(Math.min(bounds.min, minPrice ?? Infinity, maxPrice ?? Infinity)) : 0
  const ceiling = bounds ? Math.ceil(Math.max(bounds.max, minPrice ?? 0, maxPrice ?? 0)) : 0
  const clamp = value => Math.min(Math.max(value, floor), ceiling)
  const lower = clamp(minPrice ?? floor)
  const upper = Math.max(lower, clamp(maxPrice ?? ceiling))
  const span = ceiling - floor
  const percent = value => span > 0 ? (value - floor) / span * 100 : 0
  const selectAt = event => {
    if (event.target !== event.currentTarget) return
    const track = event.currentTarget
    const { left, width } = track.getBoundingClientRect()
    const thumbWidth = Number.parseFloat(getComputedStyle(track).getPropertyValue('--thumb-size'))
    if (width <= thumbWidth) return
    const ratio = (event.clientX - left - thumbWidth / 2) / (width - thumbWidth)
    const value = clamp(Math.round(floor + ratio * span))
    const moveLower = lower === upper ? value < lower : value - lower <= upper - value
    if (moveLower) onChange('min', Math.min(value, upper), floor)
    else onChange('max', Math.max(value, lower), ceiling)
  }

  return (
    <fieldset className="filter-group price-range">
      <legend className="filter-title">Price range</legend>
      {bounds ? (
        <>
          <div className="price-range-values">
            <span>{formatPrice.format(minPrice ?? lower)}</span>
            <span>{formatPrice.format(maxPrice ?? upper)}</span>
          </div>
          {span > 0 && (
            <div className="price-range-control" onClick={selectAt} style={{
              '--price-start': percent(lower) + '%',
              '--price-end': percent(upper) + '%',
            }}>
              <input className={lower === upper && upper === ceiling ? 'price-range-top' : undefined}
                type="range" min={floor} max={ceiling} step={Number.isInteger(lower) && Number.isInteger(upper) ? 1 : 0.01} value={lower}
                aria-label="Minimum price" aria-valuetext={formatPrice.format(lower)}
                onChange={event => onChange('min', Math.min(event.target.valueAsNumber, upper), floor)} />
              <input type="range" min={floor} max={ceiling} step={Number.isInteger(lower) && Number.isInteger(upper) ? 1 : 0.01} value={upper}
                aria-label="Maximum price" aria-valuetext={formatPrice.format(upper)}
                onChange={event => onChange('max', Math.max(event.target.valueAsNumber, lower), ceiling)} />
            </div>
          )}
        </>
      ) : <p>{bounds === null ? 'No prices available.' : 'Loading prices…'}</p>}
    </fieldset>
  )
}
