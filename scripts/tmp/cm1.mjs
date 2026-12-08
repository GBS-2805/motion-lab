import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] })
const context = await browser.newContext({ viewport: { width: 343, height: 844 }, isMobile: true, hasTouch: true, colorScheme: 'light' })
const page = await context.newPage()
page.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 200)))
page.on('crash', () => console.log('CRASH'))
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(2000)
await page.getByRole('button', { name: 'Catalogue', exact: true }).first().click()
await page.waitForTimeout(2500)
for (const id of ['blocksso-command-menu-01', 'blocksso-command-menu-02', 'blocksso-command-menu-03']) {
  const card = page.locator(`[data-catalogue-item][data-studio-item="${id}"]`).first()
  const ok = await card.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' })).then(() => true).catch((e) => String(e).slice(0, 60))
  console.log(id, 'scroll', ok)
  await page.waitForTimeout(2500)
  const info = await card.evaluate((el) => {
    const f = el.querySelector('[data-preview-frame]')
    if (!f) return { noFrame: true }
    return { h: Math.round(f.getBoundingClientRect().height), nodes: f.querySelectorAll('*').length, text: (f.textContent || '').trim().slice(0, 40) }
  }).catch((e) => 'ERR ' + String(e).slice(0, 80))
  console.log(' ', JSON.stringify(info))
}
await browser.close()
