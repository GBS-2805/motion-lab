import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] })
const ids = ['beui-ai-sidebar', 'beui-animated-alert', 'beui-animated-sidebar', 'blocksso-dashboard-01', 'blocksso-table-05', 'bencho-huddle', 'bencho-drag-ball']
for (const theme of ['dark', 'light']) {
  const context = await browser.newContext({ viewport: { width: 343, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: theme })
  const page = await context.newPage()
  await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: 'Catalogue' }).first().click()
  await page.waitForTimeout(3000)
  for (const id of ids) {
    const card = page.locator(`[data-catalogue-item][data-studio-item="${id}"]`).first()
    if (!(await card.count())) { console.log(theme, id, 'MISSING CARD'); continue }
    await card.scrollIntoViewIfNeeded()
    await page.waitForTimeout(3500)
    const info = await card.evaluate((el) => {
      const f = el.querySelector('[data-preview-frame]')
      if (!f) return { noFrame: true }
      let painted = 0
      for (const n of f.querySelectorAll('*')) { const b = n.getBoundingClientRect(); if (b.width > 6 && b.height > 6) painted++ }
      return { w: Math.round(f.getBoundingClientRect().width), h: Math.round(f.getBoundingClientRect().height), nodes: f.querySelectorAll('*').length, painted, text: (f.textContent || '').trim().slice(0, 30) }
    })
    console.log(theme, id, JSON.stringify(info))
    if (['blocksso-dashboard-01','blocksso-table-05','bencho-huddle','bencho-drag-ball'].includes(id)) {
      await card.locator('[data-preview-stage]').screenshot({ path: `/tmp/final-${theme}-${id}.png`, timeout: 90000 }).catch((e) => console.log('  shot fail', String(e).slice(0, 50)))
    }
  }
  await context.close()
}
await browser.close()
