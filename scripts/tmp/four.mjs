import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] })
const context = await browser.newContext({ viewport: { width: 343, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark' })
const page = await context.newPage()
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1500)
await page.getByRole('button', { name: 'Catalogue' }).first().click()
await page.waitForTimeout(3000)
for (const id of ['blocksso-dashboard-01', 'blocksso-table-05']) {
  const card = page.locator(`[data-catalogue-item][data-studio-item="${id}"]`).first()
  await card.scrollIntoViewIfNeeded()
  await page.waitForTimeout(6000)
  const ok = await card.locator('[data-preview-stage]').screenshot({ path: `/tmp/card-${id}.png`, timeout: 120000 }).then(() => 'ok').catch((e) => String(e).slice(0, 60))
  console.log(id, ok)
}
await browser.close()
