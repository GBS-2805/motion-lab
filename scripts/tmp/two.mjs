import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] })
const context = await browser.newContext({ viewport: { width: 343, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'light' })
const page = await context.newPage()
page.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 180)))
page.on('crash', () => console.log('CRASH'))
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(2000)
await page.getByRole('button', { name: 'Catalogue' }).first().click()
await page.waitForTimeout(4000)
for (const id of ['blocksso-table-05', 'blocksso-dashboard-01', 'bencho-huddle', 'bencho-drag-ball']) {
  const card = page.locator(`[data-catalogue-item][data-studio-item="${id}"]`).first()
  await card.scrollIntoViewIfNeeded()
  await page.waitForTimeout(3500)
  const info = await card.evaluate((el) => {
    const f = el.querySelector('[data-preview-frame]')
    return { h: Math.round(f.getBoundingClientRect().height), nodes: f.querySelectorAll('*').length, text: (f.textContent || '').trim().slice(0, 50), noPrev: !!el.querySelector('[data-no-preview]') }
  })
  await card.locator('[data-preview-stage]').screenshot({ path: `/tmp/fix-${id}.png` }).catch((e) => console.log('shot fail', id, String(e).slice(0, 80)))
  console.log(id, JSON.stringify(info))
}
await browser.close()
