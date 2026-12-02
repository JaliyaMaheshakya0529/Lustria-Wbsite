import { LoadingStatus, ProductCardSkeletons } from './Skeleton'
import { useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import ProductCard from './ProductCard'
import { followLink } from '../utils/navigation'
import { CatalogueLoading } from './CatalogueData'

export default function SignatureCreations({ onExplore, onNavigate }) {
  const products = useQuery(api.products.listFeatured)

  return (
    <section className="signatures-section" id="collection">
      <div className="signatures-container">
        <div className="signatures-header">
          <h2 className="signatures-heading">Signature Creations</h2>
          <p className="signatures-sub">
            Natural gemstones and handcrafted Pure Stirling silver.
          </p>
        </div>

        <div className="signatures-grid">
          {products === undefined ? (
            <CatalogueLoading>
              <LoadingStatus>Loading featured jewellery…</LoadingStatus>
              <ProductCardSkeletons count={4} />
            </CatalogueLoading>
          ) : products.map((product) => (
            <ProductCard key={product._id} product={product} onNavigate={onNavigate} />
          ))}
        </div>

        <div className="signatures-action">
          <a href="/collection" className="btn-signatures-view" onClick={(event) => followLink(event, onExplore)}>
            View Collection
          </a>
        </div>
      </div>
    </section>
  )
}
