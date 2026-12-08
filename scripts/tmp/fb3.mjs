import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })
const context = await browser.newContext({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, colorScheme: 'light' })
const page = await context.newPage()
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1500)
await page.getByRole('button', { name: 'Catalogue' }).first().tap()
const card = page.locator('[data-catalogue-item][data-studio-item="beui-feedback-widget"]').first()
await card.scrollIntoViewIfNeeded()
await page.waitForTimeout(2500)
await card.locator('[aria-haspopup], [role="combobox"]').first().tap()
await page.waitForTimeout(900)
console.log(JSON.stringify(await page.evaluate(() => {
  const ta = document.querySelector('textarea')
  if (!ta) return 'no textarea'
  const out = []
  let p = ta.parentElement
  for (let i = 0; i < 7 && p; i += 1) {
    const r = p.getBoundingClientRect(); const s = getComputedStyle(p)
    out.push({ i, w: Math.round(r.width), h: Math.round(r.height), bg: s.backgroundColor, cls: (p.className||'').toString().slice(0,50) })
    p = p.parentElement
  }
  return out
})))
await browser.close()
