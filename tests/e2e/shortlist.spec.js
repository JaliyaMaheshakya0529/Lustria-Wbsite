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
  const inquiry = new URL(await page.getByRole('link', { name: 'Ask about these pieces on WhatsApp' }).getAttribute('href'))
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
  const inquiry = new URL(await page.getByRole('link', { name: 'Ask about these pieces on WhatsApp' }).getAttribute('href'))
  expect(inquiry.searchParams.get('text')).toContain('LUS-00050')
  expect(inquiry.searchParams.get('text')).not.toContain('LUS-00053')
})
