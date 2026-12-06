import { useState } from 'react'
import { useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import ProductCard from './ProductCard'

export default function RelatedProducts({ productId, onNavigate }) {
  const [seed] = useState(() => Math.floor(Math.random() * 4294967296))
  const products = useQuery(api.products.listRelated, { id: productId, seed })
  if (!products?.length) return null

  return (
    <section className="lpd-related" aria-labelledby="related-products">
      <h2 id="related-products">Related</h2>
      <div className="lpd-related-grid">
        {products.map(product => <ProductCard key={product._id} product={product} onNavigate={onNavigate} />)}
      </div>
    </section>
  )
}
