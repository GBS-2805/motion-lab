import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })
const context = await browser.newContext({ viewport: { width: 343, height: 780 }, isMobile: true, hasTouch: true, colorScheme: 'light' })
const page = await context.newPage()
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1500)
await page.getByRole('button', { name: 'Catalogue' }).first().tap()
for (const id of ['beui-ai-sidebar', 'beui-animated-sidebar']) {
  const card = page.locator(`[data-catalogue-item][data-studio-item="${id}"]`).first()
  await card.scrollIntoViewIfNeeded()
  await page.waitForTimeout(2500)
  console.log(id, JSON.stringify(await card.evaluate((el) => {
    const frame = el.querySelector('[data-preview-frame]')
    const box = frame && frame.firstElementChild
    const r = (n) => (n ? Math.round(n.getBoundingClientRect().height) : null)
    return { frame: r(frame), box: r(box), boxChild: box ? r(box.firstElementChild) : null, boxCls: box ? box.className : null }
  })))
}
await browser.close()
