import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] })
const context = await browser.newContext({ viewport: { width: 343, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark' })
const page = await context.newPage()
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(2000)
console.log(await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, cls: document.documentElement.className, bg: getComputedStyle(document.documentElement).getPropertyValue('--background') })))
await page.getByRole('button', { name: 'Catalogue' }).first().click()
await page.waitForTimeout(3000)
const card = page.locator('[data-catalogue-item][data-studio-item="blocksso-dashboard-01"]').first()
await card.scrollIntoViewIfNeeded()
await page.waitForTimeout(3000)
console.log(await card.evaluate((el) => {
  const f = el.querySelector('[data-preview-frame]')
  const cardEl = el.querySelector('[data-preview-stage]').parentElement
  return {
    frameBg: getComputedStyle(f).backgroundColor,
    cardBg: cardEl ? getComputedStyle(cardEl).backgroundColor : null,
    inner: getComputedStyle(f.querySelector('[data-slot="sidebar-wrapper"]')).backgroundColor,
    vars: ['--background','--foreground','--card'].map((v) => v + '=' + getComputedStyle(f).getPropertyValue(v)),
    darkClass: !!f.closest('.dark'),
  }
}))
await browser.close()
