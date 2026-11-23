import { useState } from 'react'

export default function LoadingImage({ className = '', fallback = null, ...props }) {
  const [status, setStatus] = useState('pending')

  if (status === 'failed') return fallback

  return (
    <img
      {...props}
      className={`${className}${status === 'pending' ? ' skeleton-image-pending' : ''}`}
      onLoad={() => setStatus('loaded')}
      onError={() => setStatus('failed')}
    />
  )
}
