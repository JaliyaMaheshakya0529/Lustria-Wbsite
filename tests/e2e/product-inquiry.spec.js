import { expect, test } from '@playwright/test'
import { mockCatalogue } from './convex-fixture.js'

test('mobile product inquiry stays reachable and shows recorded reassurance', async ({ page, context }) => {
  await mockCatalogue(context, {
    withGemstones: true,
    productDetails: {
      ring: {
        dispatch: '10 working days',
        resizing: 'One resizing within 30 days',
        customerQuote: 'The ring fits beautifully.',
        quoteAttribution: 'Ring customer',
      },
      sapphire: {
        dimensions: '8 × 6 mm',
        treatment: 'Heated',
        report: 'Available on request',
        customerQuote: 'Quote awaiting attribution',
      },
    },
  })
  await page.setViewportSize({ width: 375, height: 667 })
  await page.goto('/product/LUS-00050')

  const inline = page.locator('.lpd-content').getByRole('link', { name: 'Inquire via WhatsApp' })
  const sticky = page.locator('.lpd-sticky-inquiry')
  await expect(inline).toBeInViewport({ ratio: 1 })
  await expect(sticky).toBeHidden()
  await expect(page.locator('.lpd-order-info')).toHaveText(/Made to order.*Dispatch estimate.*10 working days/)
  await expect(page.locator('.lpd-testimonial')).toHaveText(/The ring fits beautifully.*Ring customer/)
  await expect(page.getByText('One resizing within 30 days', { exact: false })).toBeVisible()
  await expect(page.locator('.lpd-specs')).toContainText('LUS-00050')
  await page.getByText('How to measure ring size').click()
  await expect(page.getByText('Share the inside diameter', { exact: false })).toBeVisible()

  await page.setViewportSize({ width: 427, height: 952 })
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect(sticky).toBeInViewport({ ratio: 1 })
  await expect(sticky).toContainText('LKR 1,000')
  await expect(sticky.getByRole('link')).toHaveAttribute('href', await inline.getAttribute('href'))
  const backToTop = page.getByRole('button', { name: 'Back to top' })
  await expect(backToTop).toBeInViewport({ ratio: 1 })
  await expect(sticky).toHaveCSS('animation-name', 'none')
  await expect(backToTop).toHaveCSS('transition-duration', '0s')
  const barPosition = await sticky.boundingBox()
  const backToTopPosition = await backToTop.boundingBox()
  expect(backToTopPosition.y + backToTopPosition.height).toBeLessThan(barPosition.y)
  await sticky.getByRole('link').click({ trial: true })
  await backToTop.click()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  await expect(backToTop).toBeHidden()
  await expect(sticky).toBeHidden()

  await page.setViewportSize({ width: 375, height: 667 })
  await page.goto('/product/LUS-00054')
  await expect(inline).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.lpd-gem-facts')).toHaveText(/Weight.*1.2 ct.*Dimensions.*8 × 6 mm.*Treatment.*Heated.*Lab report.*Available on request/)
  await expect(page.locator('.lpd-testimonial')).toHaveCount(0)
  await expect(page.getByText('How to measure ring size')).toHaveCount(0)
})

test('the mobile necklace page shows a readable title and both sizing guides', async ({ page, context }) => {
  await mockCatalogue(context, {
    productDetails: {
      pendant: {
        productNo: 97,
        name: '3cf96836 1418 4c62 A100 8997f4044d40',
        gemstone: 'Pink Sapphire',
        price: 9500,
        imageUrl: '/src/assets/categories/necklaces.webp',
      },
    },
  })
  await page.setViewportSize({ width: 427, height: 952 })
  await page.goto('/product/LUS-00097')

  await expect(page.getByRole('heading', { name: 'Pink Sapphire Necklace' })).toBeVisible()
  await expect(page).toHaveTitle(/Pink Sapphire Necklace/)
  const inquiry = page.getByRole('link', { name: 'Inquire via WhatsApp' })
  const save = page.locator('.lpd-actions').getByRole('button', { name: 'Save to shortlist: Pink Sapphire Necklace' })
  await expect(inquiry).toHaveAttribute('href', /Pink%20Sapphire%20Necklace/)
  await expect(save).toBeInViewport()
  expect((await save.boundingBox()).y).toBe((await inquiry.boundingBox()).y)
  await save.click()
  await expect(save).toHaveAttribute('aria-pressed', 'true')
  const necklaceGuide = page.getByText('How to check necklace length', { exact: true })
  const ringGuide = page.getByText('How to measure ring size', { exact: true })
  await expect(necklaceGuide).toBeInViewport({ ratio: 1 })
  await expect(ringGuide).toBeInViewport({ ratio: 1 })
  await necklaceGuide.click()
  await expect(page.getByText('including the clasp', { exact: false })).toBeVisible()
  await ringGuide.click()
  await expect(page.getByText('Share the inside diameter', { exact: false })).toBeVisible()
})

test('mobile product controls and navigation enter with reduced-motion support', async ({ page, context }) => {
  await mockCatalogue(context)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 427, height: 952 })
  await page.goto('/product/LUS-00050')
  await expect(page.getByRole('heading', { name: 'Silver Ring' })).toBeVisible()
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))

  const sticky = page.locator('.lpd-sticky-inquiry')
  const backToTop = page.getByRole('button', { name: 'Back to top' })
  await expect(sticky).toHaveCSS('animation-name', 'storefront-control-in')
  await expect(backToTop).toHaveCSS('transition-property', /opacity.*translate.*scale/)
  await expect(sticky).toBeInViewport({ ratio: 1 })
  await sticky.getByRole('link').click({ trial: true })
  await backToTop.click({ trial: true })
  const buttonPosition = await backToTop.boundingBox()
  expect(buttonPosition.y + buttonPosition.height).toBeLessThan((await sticky.boundingBox()).y)

  const toggle = page.getByRole('button', { name: 'Open navigation' })
  await toggle.click()
  const menu = page.getByRole('navigation', { name: 'Mobile navigation' })
  await expect(menu.getByRole('link', { name: 'Home', exact: true })).toHaveCSS('animation-name', 'storefront-control-in')
  await menu.getByRole('button', { name: 'Open collection categories' }).click()
  const categories = menu.getByRole('list')
  await expect(categories).toHaveCSS('animation-name', 'storefront-control-in')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(categories).toHaveCSS('animation-name', 'none')
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await expect(toggle).toBeFocused()
})
