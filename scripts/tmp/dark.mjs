import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })
const context = await browser.newContext({ viewport: { width: 343, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark' })
const page = await context.newPage()
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 200)) })
page.on('requestfailed', (r) => console.log('FAILED', r.url().slice(0, 120)))
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1500)
await page.getByRole('button', { name: 'Catalogue' }).first().tap()
for (const id of ['beui-ai-sidebar', 'beui-animated-sidebar', 'beui-alert']) {
  const card = page.locator(`[data-catalogue-item][data-studio-item="${id}"]`).first()
  await card.scrollIntoViewIfNeeded()
  await page.waitForTimeout(2800)
  const stage = card.locator('[data-preview-stage]').first()
  await stage.screenshot({ path: `artifacts/dk-${id}.png` })
  console.log(id, JSON.stringify(await stage.evaluate((el) => ({ h: Math.round(el.getBoundingClientRect().height), html: el.innerHTML.length }))))
}
await browser.close()
