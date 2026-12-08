import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] })
const context = await browser.newContext({ viewport: { width: 343, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'light' })
const page = await context.newPage()
page.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 200)))
page.on('crash', () => console.log('CRASH'))
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(2500)
await page.getByRole('button', { name: 'Catalogue', exact: true }).first().click()
await page.waitForTimeout(1500)
const res = await page.evaluate(async () => {
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()))
  const catalogueTab = () => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Catalogue')
  const cards = [...document.querySelectorAll('[data-catalogue-item]')].filter((c) => c.getAttribute('data-brand') === 'blocksso')
  let added = 0
  for (let i = 0; i < cards.length; i++) {
    catalogueTab()?.click()
    await frame()
    const card = cards[i]
    const add = [...card.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Add to editor')
    if (add) { add.click(); added++ }
    await frame()
    if (i % 20 === 0) await new Promise((r) => setTimeout(r, 30))
  }
  return { cards: cards.length, added }
})
console.log(JSON.stringify(res))
await page.waitForTimeout(2000)
console.log('body', (await page.locator('body').innerText()).slice(0, 100).replace(/\n/g, ' | '))
console.log('buttons', JSON.stringify((await page.locator('button').allInnerTexts()).slice(0, 8)))
console.log('roleButtons', await page.getByRole('button').count())
console.log('namedCatalogue', await page.getByRole('button', { name: /Catalogue/ }).count())
console.log('tabRoles', await page.getByRole('tab').allInnerTexts())
console.log('h1', await page.locator('h1,h2').allInnerTexts())
console.log('errors', await page.evaluate(() => document.querySelectorAll('[data-studio-item]').length))
await browser.close()
