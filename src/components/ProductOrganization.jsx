import { useLayoutEffect, useRef, useState } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { collectionOrder, DEFAULT_PIN_LABEL, PIN_LABEL_LIMIT } from '../../shared/collectionOrder'
import CollectionPinBadge from './CollectionPinBadge'
import LoadingImage from './LoadingImage'
import ProductVisibilityButton from './ProductVisibilityButton'
import '../styles/ProductOrganization.css'

export default function ProductOrganization({ settings, products, layout, onLayoutChange }) {
  const listRef = useRef(null)
  const labelDialog = useRef(null)
  const labelInput = useRef(null)
  const previous = useRef(null)
  const pin = useMutation(api.products.setCollectionPin)
  const updateLabel = useMutation(api.products.setPinLabel)
  const [labelDraft, setLabelDraft] = useState(null)
  const [labelMessage, setLabelMessage] = useState("")
  const [labelError, setLabelError] = useState("")
  const savedLabel = settings?.pinLabel ?? DEFAULT_PIN_LABEL
  const labelValue = labelDraft ?? savedLabel
  const effectiveLabel = labelValue.trim() || DEFAULT_PIN_LABEL
  const resetPosition = useMutation(api.products.resetCollectionPosition)
  const move = useMutation(api.products.moveProduct)
  const [dragging, setDragging] = useState(null)
  const [target, setTarget] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const ordered = collectionOrder(products ?? [])
  const hidden = (products ?? []).filter(p => !p.available && p.category !== 'Gemstones')
  const pinnedCount = ordered.filter(p => p.pinnedInCollection).length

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

  async function save(action, reportError = setError) {
    if (busy) return
    setBusy(true)
    setError('')
    try { await action() }
    catch (err) { reportError(err.data || 'Could not save the change. Please try again.') }
    finally { setBusy(false) }
  }

  return <section className="ladmin-panel collection-organizer" aria-label="Collection arrangement">
    <dialog ref={labelDialog} className="organizer-label-dialog" aria-labelledby="organizer-label-title"
      onCancel={event => { if (busy) event.preventDefault() }}>
      <form className="organizer-label-form" onSubmit={event => {
        event.preventDefault()
        if (!settings || effectiveLabel === savedLabel) return
        setLabelError("")
        save(async () => {
          await updateLabel({ label: effectiveLabel })
          setLabelMessage("Collection label saved.")
          labelDialog.current?.close()
        }, setLabelError)
      }}>
        <h2 id="organizer-label-title">Edit Collection badge</h2>
        <div className="organizer-label-editor">
          <label htmlFor="collection-pin-label">Label on pinned Collection pieces</label>
          <p id="collection-pin-help">Shown on every pinned piece. Leave blank to restore “Pinned”.</p>
          <input ref={labelInput} id="collection-pin-label" value={labelValue} maxLength={PIN_LABEL_LIMIT}
            aria-describedby="collection-pin-help" disabled={busy || !settings}
            placeholder={DEFAULT_PIN_LABEL} onChange={event => setLabelDraft(event.target.value)} />
        </div>
        <div className="organizer-label-preview">
          <span>Storefront preview</span>
          <CollectionPinBadge label={effectiveLabel} />
        </div>
        {labelError && <p className="organizer-label-error" role="alert">{labelError}</p>}
        <div className="organizer-label-actions">
          <button type="button" className="ladmin-secondary" disabled={busy} onClick={() => labelDialog.current.close()}>Cancel</button>
          <button type="submit" className="ladmin-primary" disabled={busy || !settings || effectiveLabel === savedLabel}>
            {busy ? 'Saving…' : 'Save label'}
          </button>
        </div>
      </form>
    </dialog>
    <div className="organizer-toolbar">
      <div className="organizer-toolbar-copy">
        <p>Pinned pieces appear first. Drag items or use the arrows to reorder within each group.</p>
        <p className="organizer-label-status" role="status">{labelMessage}</p>
      </div>
      <button type="button" className="organizer-pin organizer-label-trigger" aria-haspopup="dialog" disabled={!settings}
        onClick={() => {
          setLabelDraft(null)
          setLabelError("")
          setLabelMessage("")
          labelDialog.current.showModal()
          labelInput.current.focus()
        }}>Edit badge</button>
      <div className="ladmin-product-view-switch organizer-layout-switch" role="group" aria-label="Organization layout">
        <button type="button" className={layout === "rows" ? "active" : ""} aria-pressed={layout === "rows"} onClick={() => onLayoutChange("rows")}>Rows</button>
        <button type="button" className={layout === "cards" ? "active" : ""} aria-pressed={layout === "cards"} onClick={() => onLayoutChange("cards")}>Cards</button>
      </div>
    </div>
    {error && <p role="alert">{error}</p>}
    {!settings || products === undefined ? <p role="status">Loading Collection pieces…</p> : <div className="organizer-scroll" data-lenis-prevent>
      {ordered.length === 0 && <p>No published Collection pieces.</p>}
      <ol ref={listRef} className={`organizer-${layout}`} data-lenis-prevent aria-label="Collection display order" aria-busy={busy}>
        {ordered.map((product, index) => <li key={product._id} data-product-id={product._id} draggable={!busy}
          data-dragging={dragging === product._id} data-target={target === product._id && dragging !== product._id}
          onDragStart={event => { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', product._id); setDragging(product._id) }}
          onDragEnd={clearDrag} onDragOver={event => { if (!busy && canMove(ordered.find(item => item._id === dragging), product)) { event.preventDefault(); setTarget(product._id) } }}
          onDrop={event => { event.preventDefault(); if (canMove(ordered.find(item => item._id === dragging), product)) place(dragging, product._id) }}>
          {layout === "cards" && <div className="organizer-image skeleton-media">
            {product.imageUrl && <LoadingImage src={product.imageUrl} alt="" loading="lazy" draggable={false} />}
          </div>}
          <span className="organizer-position">{index + 1 - (product.pinnedInCollection ? 0 : pinnedCount)}</span>
          <div className="organizer-name"><span className="organizer-name-text" title={product.name}>{product.name}</span>{product.collectionSlot !== undefined && <small>Manual position</small>}</div>
          <div className="organizer-item-actions">
          <ProductVisibilityButton product={product} className="organizer-pin" />
          {product.collectionSlot !== undefined && <button type="button" className="organizer-pin" disabled={busy}
            aria-label={"Return " + product.name + " to automatic"}
            onClick={() => save(() => resetPosition({ id: product._id }))}>Return to automatic</button>}
          <button type="button" className="organizer-pin" disabled={busy} aria-pressed={Boolean(product.pinnedInCollection)}
            aria-label={product.pinnedInCollection ? "Unpin " + product.name : "Pin " + product.name}
            onClick={() => save(() => pin({ id: product._id, pinned: !product.pinnedInCollection }))}>
            {product.pinnedInCollection ? "Pinned" : "Pin to top"}
          </button>
          {[-1, 1].map(step => <button key={step} type="button" className="organizer-arrow" disabled={busy || !canMove(product, ordered[index + step])}
            aria-label={`Move ${product.name} ${step < 0 ? 'up' : 'down'}`}
            onClick={() => place(product._id, ordered[index + step]._id)}>{step < 0 ? '↑' : '↓'}</button>)}
          </div>
        </li>)}
      </ol>
      {hidden.length > 0 && <section className="organizer-hidden" aria-labelledby="organizer-hidden-title">
        <h2 id="organizer-hidden-title">Hidden</h2>
        <ol className={`organizer-${layout}`}>
          {hidden.map(product => <li key={product._id}>
            {layout === "cards" && <div className="organizer-image skeleton-media">
              {product.imageUrl && <LoadingImage src={product.imageUrl} alt="" loading="lazy" />}
            </div>}
            <span className="organizer-name">{product.name}</span>
            <div className="organizer-item-actions">
              <ProductVisibilityButton product={product} className="organizer-pin" />
            </div>
          </li>)}
        </ol>
      </section>}
      </div>}
  </section>
}
