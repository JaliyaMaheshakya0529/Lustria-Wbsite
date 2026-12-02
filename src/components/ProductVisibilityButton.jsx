import { useState } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'

export default function ProductVisibilityButton({ product, className }) {
  const saveVisibility = useMutation(api.products.setProductVisibility)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const action = product.available ? 'Hide' : 'Publish'

  async function changeVisibility() {
    setBusy(true)
    setError('')
    try {
      await saveVisibility({ id: product._id, available: !product.available })
    } catch {
      setError('Could not change visibility. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button type="button" className={className} disabled={busy} aria-label={action + ' ' + product.name}
        onClick={changeVisibility}>{busy ? 'Saving…' : action}</button>
      {error && <span className="product-visibility-error" role="alert">{error}</span>}
    </>
  )
}
