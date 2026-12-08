import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] })
const context = await browser.newContext({ viewport: { width: 343, height: 844 }, isMobile: true, hasTouch: true, colorScheme: 'light' })
const page = await context.newPage()
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(2000)
await page.getByRole('button', { name: 'Catalogue', exact: true }).first().click()
await page.waitForTimeout(2500)
const card = page.locator('[data-catalogue-item][data-studio-item="blocksso-dashboard-01"]').first()
await card.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
await page.waitForTimeout(3000)
console.log(await card.evaluate((el) => {
  const labels = [...el.querySelectorAll('.sr-only')].slice(0, 4)
  return labels.map((n) => {
    const s = getComputedStyle(n)
    return { tag: n.tagName, w: n.clientWidth, sw: n.scrollWidth, cssW: s.width, pos: s.position, clip: s.clipPath, overflow: s.overflow, text: (n.textContent||'').slice(0,20) }
  })
}))
await browser.close()
