import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })
const context = await browser.newContext({ viewport: { width: 343, height: 900 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, colorScheme: 'light' })
const page = await context.newPage()
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1500)
await page.getByRole('button', { name: 'Catalogue' }).first().tap()
const card = page.locator('[data-catalogue-item][data-studio-item="beui-morphing-lightbox"]').first()
await card.scrollIntoViewIfNeeded()
await page.waitForTimeout(2500)
await card.locator('img, button').first().tap()
await page.waitForTimeout(1200)
console.log(JSON.stringify(await page.evaluate(() => {
  const ds = [...document.querySelectorAll('[role="dialog"]')].filter((d) => { const r = d.getBoundingClientRect(); return r.width > 1 && r.height > 1 })
  return ds.map((d) => { const s = getComputedStyle(d); const r = d.getBoundingClientRect(); return { bg: s.backgroundColor, w: Math.round(r.width), h: Math.round(r.height), cls: d.className.slice(0, 90) } })
})))
await browser.close()
