import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, offline: true })
  const failures = []
  page.on('pageerror', (error) => failures.push(error.message))
  page.on('request', (request) => {
    if (/^https?:/.test(request.url())) failures.push(request.url())
  })
  page.setDefaultTimeout(12000)
  await page.goto(new URL('../dist/SolarScope-3D.html', import.meta.url).href)
  await page.locator('.anchor[style]').first().waitFor({ state: 'attached' })
  assert.equal(await page.locator('.rank-item').count(), 24)
  assert.ok(await page.getByLabel('Interactive 3D view of Porur rooftops').isVisible())
  assert.ok(await page.locator('.brand img').evaluate((img) => img.complete && img.naturalWidth > 0))
  await page.getByText('Add to shortlist').click()
  await page.getByRole('button', { name: '2D Map' }).click()
  await page.getByLabel('Porur rooftop map').waitFor()
  await page.getByRole('button', { name: /Select POR-02,/ }).click()
  await page.getByRole('heading', { name: 'POR-02' }).waitFor()
  await page.getByRole('button', { name: '3D View' }).click()
  await page.getByLabel('Interactive 3D view of Porur rooftops').waitFor()
  await page.reload()
  await page.getByRole('button', { name: 'Survey shortlist, 1 saved' }).waitFor()
  assert.deepEqual(failures, [])
  console.log('Offline launch, views, selection, session reload and local assets passed.')
} finally {
  await browser.close()
}
