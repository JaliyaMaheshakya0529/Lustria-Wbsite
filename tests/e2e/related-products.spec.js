import { expect, test } from '@playwright/test'
import { mockCatalogue } from './convex-fixture.js'

test('related cards sit below product details and update when a shopper opens another item', async ({ page, context }) => {
  await mockCatalogue(context, { withGemstones: true })
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/product/LUS-00050')

  const related = page.getByRole('region', { name: 'Related' })
  const links = related.getByRole('link')
  await expect(links).toHaveText([/Sapphire Pendant/, /Sapphire Earrings/])
  const details = await page.locator('.lpd-layout').boundingBox()
  const section = await related.boundingBox()
  expect(section.y).toBeGreaterThan(details.y + details.height)
  expect(section.x + section.width).toBeLessThanOrEqual(360)
  await related.getByRole('button', { name: 'Save to shortlist: Sapphire Earrings' }).click()
  await expect(page.getByRole('link', { name: 'Shortlist (1 saved)' })).toBeVisible()

  await links.getByText('Sapphire Pendant').click()
  await expect(page).toHaveURL(/\/product\/LUS-00051$/)
  await expect(links).toHaveText([/Silver Ring/, /Sapphire Earrings/])

  await page.goto('/product/LUS-00054')
  await expect(links).toHaveText([/Loose Red Garnet/])
})

test('an unavailable recommendation query leaves the item details usable', async ({ page, context }) => {
  await mockCatalogue(context, {
    queryError: path => path === 'products:listRelated' ? 'Recommendations unavailable' : null,
  })
  await page.goto('/product/LUS-00050')
  await expect(page.getByRole('heading', { name: 'Silver Ring' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Inquire via WhatsApp' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Related' })).toHaveCount(0)
})
