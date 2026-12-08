import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] })
const context = await browser.newContext({ viewport: { width: 343, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark' })
const page = await context.newPage()
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1200)
await page.getByRole('button', { name: 'Catalogue' }).first().click()
await page.waitForTimeout(2500)
const card = page.locator('[data-catalogue-item][data-studio-item="blocksso-dashboard-01"]').first()
await card.scrollIntoViewIfNeeded()
await page.waitForTimeout(4000)
const out = await card.evaluate((el) => {
  const f = el.querySelector('[data-preview-frame]')
  const rows = []
  const header = f.querySelector('header')
  const hr = header.getBoundingClientRect()
  rows.push({ what: 'header', t: Math.round(hr.top), h: Math.round(hr.height), overflow: getComputedStyle(header).overflow, flexWrap: getComputedStyle(header).flexWrap })
  for (const child of header.children) {
    const r = child.getBoundingClientRect()
    rows.push({ what: 'hdr-child', t: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width), txt: (child.textContent || '').trim().slice(0, 24) })
  }
  const charts = f.querySelector('.\\@container\\/charts')
  if (charts) { const r = charts.getBoundingClientRect(); rows.push({ what: 'charts', t: Math.round(r.top), h: Math.round(r.height) }) }
  const inset = f.querySelector('[data-slot="sidebar-inset"]')
  if (inset) { const r = inset.getBoundingClientRect(); const s = getComputedStyle(inset); rows.push({ what: 'inset', t: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width), overflow: s.overflow, display: s.display }) }
  return rows
})
for (const r of out) console.log(JSON.stringify(r))
await browser.close()
