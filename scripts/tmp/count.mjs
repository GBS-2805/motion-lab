import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] })
const context = await browser.newContext({ viewport: { width: 343, height: 844 }, isMobile: true, hasTouch: true, colorScheme: 'light' })
const page = await context.newPage()
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(2000)
await page.getByRole('button', { name: 'Catalogue', exact: true }).first().click()
await page.waitForTimeout(2500)
console.log('blocksso', await page.locator('[data-catalogue-item][data-brand="blocksso"]').count())
console.log('total', await page.locator('[data-catalogue-item]').count())
const titles = await page.locator('[data-catalogue-item][data-brand="blocksso"]').evaluateAll((els) => els.map((e, i) => i + ':' + e.getAttribute('data-studio-item')))
console.log(titles.slice(8, 18).join(' '))
await browser.close()
