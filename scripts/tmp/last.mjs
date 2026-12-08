import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] })
const context = await browser.newContext({ viewport: { width: 343, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark' })
const page = await context.newPage()
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1500)
await page.getByRole('button', { name: 'Catalogue' }).first().click()
await page.waitForTimeout(3000)
for (const id of ['blocksso-command-menu-04', 'beui-alert']) {
  const card = page.locator(`[data-catalogue-item][data-studio-item="${id}"]`).first()
  await card.scrollIntoViewIfNeeded()
  await page.waitForTimeout(3000)
  const info = await card.evaluate((el) => {
    const f = el.querySelector('[data-preview-frame]')
    let painted = 0
    for (const n of f.querySelectorAll('*')) { const b = n.getBoundingClientRect(); if (b.width > 6 && b.height > 6) painted++ }
    return { h: Math.round(f.getBoundingClientRect().height), nodes: f.querySelectorAll('*').length, painted, text: (f.textContent || '').trim().slice(0, 40) }
  })
  console.log(id, JSON.stringify(info))
  await card.locator('[data-preview-stage]').screenshot({ path: `/tmp/last-${id}.png`, timeout: 90000 }).catch(e => console.log(' shot', String(e).slice(0, 40)))
}
/* Any full-viewport fixed overlay left on the page while idle? */
await page.evaluate(() => window.scrollTo(0, 0))
await page.waitForTimeout(1500)
const fixed = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((el) => {
  const s = getComputedStyle(el); const r = el.getBoundingClientRect()
  return s.position === 'fixed' && r.width > 300 && r.height > 600 && s.visibility !== 'hidden' && s.pointerEvents !== 'none'
}).map((el) => ({ cls: (el.className || '').toString().slice(0, 50), op: getComputedStyle(el).opacity })))
console.log('fixedOverlays', JSON.stringify(fixed))
await page.screenshot({ path: '/tmp/last-top.png' })
await browser.close()
