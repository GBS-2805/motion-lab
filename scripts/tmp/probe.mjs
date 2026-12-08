import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
let browser
try {
  browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] })
} catch (e) { console.log('LAUNCH-FAIL', String(e).slice(0, 400)); process.exit(0) }
const context = await browser.newContext({ viewport: { width: 343, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark' })
const page = await context.newPage()
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 160)) })
page.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 200)))
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(2000)
await page.getByRole('button', { name: 'Catalogue' }).first().tap()
for (const id of ['beui-ai-sidebar', 'beui-animated-sidebar', 'beui-alert']) {
  const card = page.locator(`[data-catalogue-item][data-studio-item="${id}"]`).first()
  await card.scrollIntoViewIfNeeded()
  await page.waitForTimeout(2800)
  await card.locator('[data-preview-stage]').first().screenshot({ path: `artifacts/dk-${id}.png` })
  console.log(id, JSON.stringify(await card.locator('[data-preview-frame]').first().evaluate((el) => ({ h: Math.round(el.getBoundingClientRect().height), nodes: el.querySelectorAll('*').length, text: (el.textContent || '').slice(0, 40) }))))
}
await browser.close()
