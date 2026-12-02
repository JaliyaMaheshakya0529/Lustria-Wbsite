export const heroImageSizes = '100vw'
export const wideHeroImage = '/hero/wide.webp'
export const wideHeroMedia = '(width > 1024px)'

export const compactHeroImages = [
  {
    media: '(width <= 640px) and (orientation: portrait)',
    srcSet: '/hero/portrait-480.webp 480w, /hero/portrait-960.webp 960w',
  },
  {
    media: '(640px < width <= 1024px) and (orientation: portrait), (width <= 1024px) and (orientation: landscape)',
    srcSet: '/hero/square-768.webp 768w, /hero/square-1248.webp 1248w',
  },
]
