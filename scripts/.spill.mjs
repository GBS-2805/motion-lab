import { chromium } from 'playwright-core'
const title = (process.argv[2] ?? '').toLowerCase()
const browser = await chromium.launch({
  executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ viewport: { width: Number(process.argv[3] ?? 320), height: 844 } })
page.setDefaultTimeout(120000)
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1200)
await page.getByRole('button', { name: 'Catalogue', exact: true }).first().evaluate((el) => el.click())
await page.waitForTimeout(1200)
const card = page.locator('[data-catalogue-item]', { has: page.locator(`[data-studio-title]`) }).filter({ hasText: title }).first()
const index = await page.evaluate((needle) => {
  const cards = [...document.querySelectorAll('[data-catalogue-item]')]
  return cards.findIndex((el) => (el.getAttribute('data-studio-title') ?? '').toLowerCase().includes(needle))
}, title)
console.log('index', index)
if (index < 0) process.exit(1)
const target = page.locator('[data-catalogue-item]').nth(index)
await target.evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }))
await page.waitForTimeout(1500)
const out = await target.evaluate((card) => {
  const frame = card.querySelector('[data-preview-frame]')
  const stage = card.querySelector('[data-preview-stage]')
  if (!frame) return { error: 'no frame' }
  const fr = frame.getBoundingClientRect()
  const offstage = (node) => {
    for (let el = node; el && el !== frame; el = el.parentElement) {
      const style = getComputedStyle(el)
      if (style.position === 'absolute' || style.position === 'fixed' || style.transform !== 'none') return true
    }
    return false
  }
  const rows = []
  for (const node of frame.querySelectorAll('*')) {
    const rect = node.getBoundingClientRect()
    if (!rect.width || !rect.height) continue
    const over = Math.round(rect.right - fr.right)
    if (over > 1 && !offstage(node)) {
      rows.push({ over, tag: node.tagName.toLowerCase(), cls: String(node.className).slice(0, 120), text: (node.textContent ?? '').trim().slice(0, 40) })
    }
  }
  return { frameWidth: Math.round(fr.width), stageWidth: Math.round(stage?.getBoundingClientRect().width ?? 0), worst: rows.sort((a, b) => b.over - a.over).slice(0, 8) }
})
console.log(JSON.stringify(out, null, 1))
await browser.close()
