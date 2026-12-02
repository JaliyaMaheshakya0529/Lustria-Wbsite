import { useLayoutEffect, useRef, useState } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { collectionOrder } from '../../shared/collectionOrder'
import LoadingImage from './LoadingImage'
import '../styles/ProductOrganization.css'

export default function ProductOrganization({ settings, products, layout, onLayoutChange }) {
  const listRef = useRef(null)
  const previous = useRef(null)
  const pin = useMutation(api.products.setCollectionPin)
  const move = useMutation(api.products.moveProduct)
  const [dragging, setDragging] = useState(null)
  const [target, setTarget] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const ordered = (products ?? []).filter(p => p.category !== 'Gemstones').sort(collectionOrder(settings?.order))

  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const items = Array.from(list.children)
    const order = items.map(item => item.dataset.productId).join(",")
    const positions = new Map(items.map(item => [item.dataset.productId, { left: item.offsetLeft, top: item.offsetTop }]))
    const before = previous.current
    previous.current = { order, positions, layout }
    if (!before || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    if (before.order === order && before.layout === layout) return
    for (const item of items) {
      const old = before.positions.get(item.dataset.productId)
      if (!old) continue
      const x = old.left - item.offsetLeft, y = old.top - item.offsetTop
      if (x || y) item.animate([{ transform: "translate(" + x + "px," + y + "px)" }, { transform: "none" }], { duration: 220, easing: "ease-out" })
    }
  })

  function canMove(source, destination) {
    return Boolean(source && destination && Boolean(source.pinnedInCollection) === Boolean(destination.pinnedInCollection))
  }

  function clearDrag() {
    setDragging(null)
    setTarget(null)
  }

  async function place(id, targetId) {
    clearDrag()
    if (!id || id === targetId) return
    await save(() => move({ id, target: targetId }))
  }

  async function save(action) {
    if (busy) return
    setBusy(true)
    setError('')
    try { await action() }
    catch (err) { setError(err.data || 'Could not save the change. Please try again.') }
    finally { setBusy(false) }
  }

  return <section className="ladmin-panel collection-organizer" aria-label="Collection arrangement">
    <div className="ladmin-product-view-switch organizer-layout-switch" role="group" aria-label="Organization layout">
      <button type="button" className={layout === "rows" ? "active" : ""} aria-pressed={layout === "rows"} onClick={() => onLayoutChange("rows")}>Rows</button>
      <button type="button" className={layout === "cards" ? "active" : ""} aria-pressed={layout === "cards"} onClick={() => onLayoutChange("cards")}>Cards</button>
    </div>
    <p>Pinned pieces appear first. Drag a piece or use the arrows to reorder within its group.</p>
    {error && <p role="alert">{error}</p>}
    {!settings || products === undefined ? <p role="status">Loading Collection pieces…</p> : ordered.length === 0 ? <p>No Collection pieces yet.</p> :
      <ol ref={listRef} className={`organizer-${layout}`} data-lenis-prevent aria-label="Collection display order" aria-busy={busy}>
        {ordered.map((product, index) => <li key={product._id} data-product-id={product._id} draggable={!busy}
          data-dragging={dragging === product._id} data-target={target === product._id && dragging !== product._id}
          onDragStart={event => { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', product._id); setDragging(product._id) }}
          onDragEnd={clearDrag} onDragOver={event => { if (!busy && canMove(ordered.find(item => item._id === dragging), product)) { event.preventDefault(); setTarget(product._id) } }}
          onDrop={event => { event.preventDefault(); if (canMove(ordered.find(item => item._id === dragging), product)) place(dragging, product._id) }}>
          {layout === "cards" && <div className="organizer-image skeleton-media">
            {product.imageUrl && <LoadingImage src={product.imageUrl} alt="" loading="lazy" draggable={false} />}
          </div>}
          <span className="organizer-position">{index + 1}</span>
          <div className="organizer-name"><span className="organizer-name-text" title={product.name}>{product.name}</span>{!product.available && <small>Hidden</small>}</div>
          <button type="button" className="organizer-pin" disabled={busy} aria-pressed={Boolean(product.pinnedInCollection)}
            aria-label={product.pinnedInCollection ? "Unpin " + product.name : "Pin " + product.name}
            onClick={() => save(() => pin({ id: product._id, pinned: !product.pinnedInCollection }))}>
            {product.pinnedInCollection ? "Pinned" : "Pin to top"}
          </button>
          {[-1, 1].map(step => <button key={step} type="button" className="organizer-arrow" disabled={busy || !canMove(product, ordered[index + step])}
            aria-label={`Move ${product.name} ${step < 0 ? 'up' : 'down'}`}
            onClick={() => place(product._id, ordered[index + step]._id)}>{step < 0 ? '↑' : '↓'}</button>)}
        </li>)}
      </ol>}
  </section>
}
