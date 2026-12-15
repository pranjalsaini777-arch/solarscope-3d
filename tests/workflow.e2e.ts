import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import data from '../src/data/porur.json' with { type: 'json' }

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true })
}

async function loadOffline(page: Page) {
  await page.goto('/')
  await expect(page.getByLabel('Interactive 3D view of Porur rooftops')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Select POR-04,/ })).toBeVisible()
  await page.context().setOffline(true)
}

test('the offline building directory includes every study footprint and opens its map details', async ({
  page,
}) => {
  await loadOffline(page)
  const browse = button(page, `Browse all ${data.studyBuildingCount} mapped buildings`)
  const search = page.getByRole('searchbox')
  const mosque = 'MAP-689507614'
  const heading = page.getByRole('heading', { name: mosque })
  await browse.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('listitem')).toHaveCount(data.studyBuildingCount)
  await search.fill('Masjid-e-Mohammadia')
  await expect(dialog.getByRole('listitem')).toHaveCount(1)
  await search.press('Enter')
  await expect(heading).toBeVisible()
  const marker = page.getByRole('button', { name: 'Select ' + mosque + ', mapped footprint' })
  await expect(marker).toBeInViewport()

  await button(page, '2D Map').click()
  await expect(heading).toBeVisible()
  await expect(marker).toBeInViewport()
  await expect(page.getByRole('link', { name: 'View on OpenStreetMap' })).toHaveAttribute(
    'href',
    'https://www.openstreetmap.org/way/689507614',
  )
  await expect(page.getByLabel('Site details', { exact: true })).toContainText(
    'This roof has no solar assessment.',
  )
  await button(page, 'Close site details').click()
  await expect(heading).toHaveCount(0)
  const footprint = page.locator(`[data-id="${mosque}"]`)
  const point = await footprint.evaluate((anchor) => {
    const bounds = anchor.getBoundingClientRect()
    return { x: bounds.x, y: bounds.y }
  })
  await page.mouse.click(point.x, point.y)
  await expect(heading).toBeVisible()
})

test('offline selection stays in sync across ranking, map and 3D sun controls', async ({ page }) => {
  await loadOffline(page)
  const ranking = page.getByLabel('Building ranking')
  await expect(ranking.getByRole('listitem')).toHaveCount(24)
  await button(page, 'Filter by opportunity').click()
  await button(page, 'High opportunity').click()
  await expect(ranking.getByRole('listitem')).toHaveCount(7)
  await ranking.getByRole('button', { name: /^\d+ POR-02/ }).click()
  const selected = page.getByRole('button', { name: /^Select POR-02,/, pressed: true })
  await expect(selected).toBeVisible()
  await button(page, '2D Map').click()
  await expect(page.getByLabel('Porur rooftop map')).toBeVisible()
  await expect(selected).toBeVisible()
  await page.getByRole('button', { name: /^Select POR-01,/ }).click()
  await expect(ranking.getByRole('listitem')).toHaveCount(24)
  await expect(ranking.getByRole('button', { pressed: true })).toContainText('POR-01')
  await button(page, '3D View').click()
  await expect(page.getByRole('heading', { name: 'POR-01' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Select POR-01,/, pressed: true })).toBeVisible()
  await button(page, '12 PM').click()
  const sun = page.getByRole('slider', { name: 'Sun time' })
  await expect(sun).toHaveValue('720')
  await button(page, 'Play sun animation').click()
  await expect(sun).not.toHaveValue('720')
  await button(page, 'Pause sun animation').click()
  await button(page, 'Hide suggested panels').click()
  await expect(button(page, 'Show suggested panels')).toBeVisible()
  await button(page, 'Reset view').click()
})

test('offline scenario changes rank and generation, compares and resets', async ({ page }) => {
  await loadOffline(page)
  await button(page, 'Why this score?').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Low confidence')
  await expect(dialog).toContainText('sample annual yield')
  await page.keyboard.press('Escape')
  await button(page, 'Scenario').click()
  const usable = page.getByRole('slider', { name: 'Usable roof area' })
  await usable.press('Home')
  await page.getByRole('slider', { name: 'Shade loss' }).press('End')
  const detail = page.getByLabel('Site details', { exact: true })
  await expect(detail).toContainText('Rank 21 of 24')
  await expect(detail).toContainText('0 kWh')
  await button(page, 'Compare').click()
  await dialog.getByLabel('Compare with').selectOption('POR-02')
  await expect(dialog.getByRole('row', { name: /Estimate/ }).getByRole('cell')).toHaveText([
    'Scenario',
    'Baseline',
  ])
  await expect(dialog.getByRole('row', { name: /Shade loss/ }).getByRole('cell')).toHaveText([
    '100%',
    '55%',
  ])
  await button(page, 'Close dialog').click()
  await button(page, 'Reset').click()
  await expect(usable).toHaveValue('77')
  await expect(detail).toContainText('Rank 1 of 24')
  await expect(detail.getByLabel('Opportunity score 92 out of 100')).toBeVisible()
  await expect(detail.getByText('Scenario estimate')).toHaveCount(0)
})

test('shortlist survives tab reload, exports in priority order offline and supports removal', async ({
  page,
}) => {
  await loadOffline(page)
  await button(page, 'Add POR-06 to shortlist').click()
  await button(page, 'Add to shortlist').click()
  const saved = button(page, 'Survey shortlist, 2 saved')
  await expect(saved).toBeVisible()
  // Reload the app shell online. Only operations after initial load promise offline support.
  await page.context().setOffline(false)
  await page.reload()
  await expect(saved).toBeVisible()
  await page.context().setOffline(true)
  await saved.click()
  const rows = page.getByRole('dialog').getByRole('listitem')
  await expect(rows).toContainText(['POR-04', 'POR-06'])
  const pending = page.waitForEvent('download')
  await button(page, 'Download CSV').click()
  const file = await pending
  expect(file.suggestedFilename()).toBe('porur-survey-shortlist.csv')
  const lines = (await readFile(await file.path(), 'utf8')).trim().split(/\r?\n/)
  expect(lines).toHaveLength(3)
  expect(lines[0]).toContain('"Check on site"')
  expect(lines[1]).toMatch(/^"1","POR-04","92"/)
  expect(lines[2]).toMatch(/^"2","POR-06"/)
  await button(page, 'Remove POR-04').click()
  await expect(rows).toHaveCount(1)
  await rows.getByRole('button', { name: /1. POR-06/ }).click()
  await expect(page.getByRole('heading', { name: 'POR-06' })).toBeVisible()
})

test('2D selection works when WebGL is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = new Proxy(original, {
      apply(target, canvas, args) {
        return args[0].includes('webgl') ? null : Reflect.apply(target, canvas, args)
      },
    })
  })
  await page.goto('/')
  await expect(page.getByRole('status')).toContainText('3D unavailable')
  await expect(page.getByLabel('Porur rooftop map')).toBeVisible()
  await page.getByRole('button', { name: /^Select POR-02,/ }).click()
  await expect(page.getByRole('heading', { name: 'POR-02' })).toBeVisible()
})

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  test('touch controls open ranking, detail and shortlist without covering the map permanently', async ({
    page,
  }) => {
    await loadOffline(page)
    await button(page, 'Open site ranking').tap()
    await page
      .getByLabel('Building ranking')
      .getByRole('button', { name: /^\d+ POR-05/ })
      .tap()
    await expect(page.getByRole('heading', { name: 'POR-05' })).toBeVisible()
    await button(page, 'Add to shortlist').tap()
    await button(page, 'Close site details').tap()
    await button(page, '2D Map').tap()
    await expect(page.getByLabel('Porur rooftop map')).toBeVisible()
    await button(page, 'Survey shortlist, 1 saved').tap()
    await expect(page.getByRole('dialog')).toContainText('POR-05')
    await button(page, 'Close dialog').tap()
    await button(page, 'Open site details').tap()
    await expect(button(page, 'Remove from shortlist')).toBeVisible()
  })
})

test('search reaches a new roof and the ranking follows a lower-scoring selection', async ({
  page,
}) => {
  await loadOffline(page)
  await button(page, 'Search buildings').click()
  const search = page.getByRole('searchbox')
  await search.fill('POR-24')
  await search.press('Enter')
  await expect(page.getByRole('heading', { name: 'POR-24' })).toBeVisible()
  await expect(page.getByRole('listitem')).toHaveCount(24)
  await button(page, 'Search buildings').click()
  await search.fill('equipment')
  await search.press('Enter')
  await expect(page.getByRole('heading', { name: 'POR-11' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^24 POR-11/ })).toBeInViewport()
  await button(page, 'Add to shortlist').click()
  await button(page, 'Survey shortlist, 1 saved').click()
  await expect(page.getByRole('dialog')).toContainText('POR-11')
})
