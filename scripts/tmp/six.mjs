import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] })
const context = await browser.newContext({ viewport: { width: 343, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark' })
const page = await context.newPage()
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1500)
await page.getByRole('button', { name: 'Catalogue' }).first().click()
await page.waitForTimeout(3000)
const info = await page.evaluate(() => {
  const out = []
  for (const el of document.querySelectorAll('[role="dialog"], [data-slot="dialog-content"], [data-slot="sheet-content"]')) {
    const r = el.getBoundingClientRect()
    out.push({ slot: el.getAttribute('data-slot'), role: el.getAttribute('role'), w: Math.round(r.width), h: Math.round(r.height), text: (el.textContent || '').trim().slice(0, 80) })
  }
  return out
})
console.log(JSON.stringify(info, null, 1))
await browser.close()
