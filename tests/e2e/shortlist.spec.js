import { test, expect } from '@playwright/test'
import { mockCatalogue } from './convex-fixture.js'

test('shoppers can save jewellery and gemstones, then share and inquire about the same list', async ({ page, context, browser }) => {
  await mockCatalogue(context, { withGemstones: true })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/collection')
  const saveRing = page.getByRole('button', { name: 'Save to shortlist: Silver Ring' })
  await saveRing.click()
  await expect(saveRing).toHaveAttribute('aria-pressed', 'true')
  await expect(page).toHaveURL(/\/collection$/)

  await page.goto('/product/LUS-00054')
  await page.getByRole('button', { name: 'Save to shortlist: Loose Blue Sapphire' }).click()
  await page.getByRole('link', { name: 'Shortlist (2 saved)' }).click()
  const items = page.getByRole('list', { name: 'Shortlisted pieces' })
  await expect(items.getByRole('link')).toHaveText([/Silver Ring/, /Loose Blue Sapphire/])
  await page.reload()
  await expect(items.getByRole('link')).toHaveCount(2)

  await page.getByRole('button', { name: 'Copy shortlist link' }).click()
  await expect(page.getByText('Shortlist link copied.')).toBeVisible()
  const sharedUrl = await page.evaluate(() => navigator.clipboard.readText())
  expect(new URL(sharedUrl).hash).toBe('#items=LUS-00050,LUS-00054')
  const inquiry = new URL(await page.getByRole('link', { name: 'Ask on WhatsApp' }).getAttribute('href'))
  expect(inquiry.hostname).toBe('wa.me')
  expect(inquiry.searchParams.get('text')).toContain(`LUS-00050\nLUS-00054\n${sharedUrl}`)

  const recipient = await browser.newContext()
  try {
    await mockCatalogue(recipient, { withGemstones: true })
    const sharedPage = await recipient.newPage()
    await sharedPage.goto(sharedUrl)
    await expect(sharedPage.getByRole('heading', { name: 'Shared shortlist' })).toBeVisible()
    await expect(sharedPage.getByRole('list', { name: 'Shortlisted pieces' }).getByRole('link')).toHaveCount(2)
    await sharedPage.getByRole('button', { name: 'Save to shortlist: Silver Ring' }).click()
    await sharedPage.getByRole('link', { name: 'View your shortlist' }).click()
    await expect(sharedPage.getByRole('list', { name: 'Shortlisted pieces' }).getByRole('link')).toHaveText([/Silver Ring/])
  } finally {
    await recipient.close()
  }

  await page.getByRole('button', { name: 'Remove Silver Ring' }).click()
  await expect(items.getByRole('link')).toHaveText([/Loose Blue Sapphire/])
  await expect(page.getByRole('region', { name: 'Shortlist inquiry' }).getByText('LKR 4,500')).toBeVisible()
  await page.reload()
  await expect(items.getByRole('link')).toHaveText([/Loose Blue Sapphire/])
})

test('unavailable pieces stay out of the WhatsApp inquiry and the copy fallback exposes the link', async ({ page, context }) => {
  await mockCatalogue(context)
  await page.addInitScript(() => {
    localStorage.setItem('lustria-shortlist', JSON.stringify(['hidden', 'ring']))
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
  })
  await page.goto('/shortlist')
  await expect(page.getByText('Piece no longer available')).toBeVisible()
  await page.getByRole('button', { name: 'Copy shortlist link' }).click()
  await expect(page.getByRole('textbox', { name: 'Shortlist link' })).toHaveValue(/#items=LUS-00050$/)
  await page.getByRole('button', { name: 'Remove unavailable piece 1' }).click()
  await expect(page.getByText('Piece no longer available')).toHaveCount(0)

  await page.goto('/shortlist#items=LUS-00053,LUS-00050')
  await expect(page.getByText('One piece in this shortlist is no longer available.')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Shortlist inquiry' }).getByText('LKR 1,000')).toBeVisible()
  const inquiry = new URL(await page.getByRole('link', { name: 'Ask on WhatsApp' }).getAttribute('href'))
  expect(inquiry.searchParams.get('text')).toContain('LUS-00050')
  expect(inquiry.searchParams.get('text')).not.toContain('LUS-00053')
})

test('mobile shortlists show readable product names and fit both actions beneath the pieces', async ({ page, context }) => {
  await mockCatalogue(context, {
    productDetails: {
      pendant: {
        productNo: 97,
        name: '3cf96836 1418 4c62 A100 8997f4044d40',
        gemstone: 'Pink Sapphire',
        price: 9500,
        imageUrl: '/src/assets/categories/necklaces.webp',
      },
      ring: {
        productNo: 105,
        name: '73b138f2 4fbc 4f78 87c3 D8e8af594b00',
        gemstone: 'Blue Topaz',
        price: 22500,
        imageUrl: '/src/assets/categories/rings.webp',
      },
    },
  })
  await page.addInitScript(() => localStorage.setItem('lustria-shortlist', JSON.stringify(['pendant', 'ring'])))
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/shortlist')

  const items = page.getByRole('list', { name: 'Shortlisted pieces' })
  const summary = page.getByRole('region', { name: 'Shortlist inquiry' })
  const inquiry = summary.getByRole('link', { name: 'Ask on WhatsApp' })
  const copy = summary.getByRole('button', { name: 'Copy shortlist link' })
  await expect(items.getByRole('link')).toHaveText([/Pink Sapphire Necklace.*LKR 9,500/, /Blue Topaz Ring.*LKR 22,500/])
  await expect(items.getByRole('button', { name: 'Remove Pink Sapphire Necklace' })).toBeVisible()
  await expect(summary.getByText('Listed total')).toBeVisible()
  await expect(summary.getByText('LKR 32,000')).toBeVisible()
  await expect(inquiry).toBeInViewport({ ratio: 1 })
  const listPosition = await items.boundingBox()
  const inquiryPosition = await inquiry.boundingBox()
  const copyPosition = await copy.boundingBox()
  expect(inquiryPosition.y).toBeGreaterThan(listPosition.y + listPosition.height)
  expect(copyPosition.y).toBeGreaterThanOrEqual(inquiryPosition.y + inquiryPosition.height)
  expect(copyPosition.x + copyPosition.width).toBeLessThanOrEqual(360)

  await page.goto('/shortlist#items=LUS-00097,LUS-00105')
  await expect(page.getByRole('heading', { name: 'Shared shortlist' })).toBeVisible()
  await expect(items.getByRole('button', { name: 'Save to shortlist: Blue Topaz Ring' })).toBeVisible()
  await expect(items.getByRole('link', { name: /Pink Sapphire Necklace/ })).toHaveAttribute('href', '/product/LUS-00097')
})

test('desktop shortlists fit a denser grid and keep the inquiry panel visible while browsing', async ({ page, context }) => {
  await mockCatalogue(context, { extraRings: 10 })
  await page.addInitScript(() => {
    const ids = ['ring', 'pendant', ...Array.from({ length: 10 }, (_, index) => `extra-${index}`)]
    localStorage.setItem('lustria-shortlist', JSON.stringify(ids))
  })
  await page.setViewportSize({ width: 1440, height: 800 })
  await page.goto('/shortlist')

  const items = page.getByRole('list', { name: 'Shortlisted pieces' }).getByRole('listitem')
  const summary = page.getByRole('region', { name: 'Shortlist inquiry' })
  await expect(items).toHaveCount(12)
  const first = await items.nth(0).boundingBox()
  const second = await items.nth(1).boundingBox()
  const sixth = await items.nth(5).boundingBox()
  expect(second.y).toBe(first.y)
  expect(second.x).toBeGreaterThan(first.x + first.width)
  expect(sixth.y + sixth.height).toBeLessThan(800)
  expect((await summary.boundingBox()).x).toBeGreaterThan(second.x + second.width)

  await page.evaluate(() => window.scrollTo(0, 320))
  const stickyTop = await summary.evaluate(element => parseFloat(getComputedStyle(element).top))
  await expect.poll(async () => (await summary.boundingBox()).y).toBeCloseTo(stickyTop, 0)
  await expect(summary.getByRole('link', { name: 'Ask on WhatsApp' })).toBeInViewport({ ratio: 1 })
  await summary.getByRole('link', { name: 'Ask on WhatsApp' }).click({ trial: true })

  await page.setViewportSize({ width: 1024, height: 800 })
  expect((await items.nth(1).boundingBox()).y).toBeGreaterThan((await items.nth(0).boundingBox()).y)
  const narrowSummary = await summary.boundingBox()
  expect(narrowSummary.x + narrowSummary.width).toBeLessThanOrEqual(1024)
})

test('shortlist entrances are staggered and the inquiry panel keeps its place on removal', async ({ page, context }) => {
  await mockCatalogue(context, { withGemstones: true, extraRings: 10 })
  await page.addInitScript(() => {
    const ids = ['ring', 'sapphire', ...Array.from({ length: 10 }, (_, index) => `extra-${index}`)]
    localStorage.setItem('lustria-shortlist', JSON.stringify(ids))
  })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/shortlist')

  const header = page.locator('.shortlist-header')
  const items = page.getByRole('list', { name: 'Shortlisted pieces' }).getByRole('listitem')
  const summary = page.getByRole('region', { name: 'Shortlist inquiry' })
  await expect(items).toHaveCount(12)
  await expect(header).toHaveCSS('animation-name', 'shortlist-appear')
  await expect(items.nth(0)).toHaveCSS('animation-delay', '0s')
  await expect(items.nth(1)).toHaveCSS('animation-delay', '0.025s')
  await expect(summary).toHaveCSS('animation-name', 'shortlist-appear')
  const originalPanel = await summary.elementHandle()

  await page.getByRole('button', { name: 'Remove Silver Ring' }).click()
  await expect(items).toHaveCount(11)
  await expect(summary.getByText('LKR 64,500')).toBeVisible()
  expect(await originalPanel.evaluate(element => element.isConnected)).toBe(true)

  await page.setViewportSize({ width: 1440, height: 720 })
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
  const backToTop = page.getByRole('button', { name: 'Back to top' })
  await expect(backToTop).toHaveCSS('transition-property', /opacity.*translate.*scale/)
  await expect(backToTop).toHaveCSS('opacity', '1')
  await backToTop.click()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  const hiddenButton = page.locator('.back-to-top')
  await expect(hiddenButton).toHaveCSS('visibility', 'hidden')
  await expect(hiddenButton).toHaveAttribute('inert', '')

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(header).toHaveCSS('animation-name', 'none')
  await expect(items.first()).toHaveCSS('animation-name', 'none')
  await expect(summary).toHaveCSS('animation-name', 'none')
  await expect(hiddenButton).toHaveCSS('transition-duration', '0s')
})
