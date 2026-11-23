import '../styles/Skeleton.css'

export function Skeleton({ className = '' }) {
  return <span className={`skeleton ${className}`} aria-hidden="true" />
}

export function LoadingStatus({ children }) {
  return <span className="skeleton-status" role="status">{children}</span>
}

export function ProductCardSkeletons({ count }) {
  return Array.from({ length: count }, (_, index) => (
    <div className="skeleton-card" key={index} aria-hidden="true">
      <Skeleton className="skeleton-square" />
      <div className="signature-info skeleton-stack">
        <Skeleton className="skeleton-short" />
        <Skeleton className="skeleton-medium" />
        <Skeleton className="skeleton-short" />
      </div>
    </div>
  ))
}

export function ProductPageSkeleton() {
  return (
    <section className="lpd-page">
      <LoadingStatus>Loading jewellery details…</LoadingStatus>
      <div className="lpd-container" aria-hidden="true">
        <div className="lpd-breadcrumb"><Skeleton className="skeleton-breadcrumb" /></div>
        <div className="lpd-layout">
          <div className="lpd-image-wrap skeleton-media"><Skeleton /></div>
          <div className="lpd-content skeleton-stack skeleton-details">
            <Skeleton className="skeleton-short" />
            <Skeleton className="skeleton-title" />
            <Skeleton className="skeleton-short" />
            <Skeleton className="skeleton-medium" />
            <Skeleton />
            <Skeleton />
            <Skeleton className="skeleton-medium" />
            <Skeleton className="skeleton-control" />
          </div>
        </div>
      </div>
    </section>
  )
}

export function AdminAccessSkeleton({ label = 'Loading Lustria Admin…' }) {
  return (
    <div className="skeleton-admin-access">
      <LoadingStatus>{label}</LoadingStatus>
      <div className="skeleton-admin-card skeleton-stack" aria-hidden="true">
        <Skeleton className="skeleton-title skeleton-medium" />
        <Skeleton className="skeleton-short" />
        <Skeleton className="skeleton-control" />
        <Skeleton className="skeleton-control" />
        <Skeleton className="skeleton-control" />
      </div>
    </div>
  )
}
