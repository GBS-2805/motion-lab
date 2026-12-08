import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] })
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'light' })
const page = await context.newPage()
page.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 200)))
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(2500)
await page.getByRole('button', { name: 'Catalogue', exact: true }).first().click()
await page.waitForTimeout(1500)
const res = await page.evaluate(async () => {
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()))
  const catalogueTab = () => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Catalogue')
  let added = 0
  const cards = document.querySelectorAll('[data-catalogue-item]').length
  for (let i = 0; i < cards; i++) {
    catalogueTab()?.click()
    await frame()
    const card = document.querySelectorAll('[data-catalogue-item]')[i]
    const add = card ? [...card.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Add to editor') : undefined
    if (add) { add.click(); added++ }
    await frame()
  }
  return { cards, added }
})
console.log(JSON.stringify(res))
await page.waitForTimeout(2500)
console.log('body', (await page.locator('body').innerText()).slice(0, 150).replace(/\n/g, ' | '))
console.log('catalogueBtn', await page.getByRole('button', { name: 'Catalogue', exact: true }).count())
await browser.close()
