import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })
const ids = ['beui-ai-sidebar', 'beui-animated-sidebar', 'beui-alert', 'beui-dock', 'beui-combobox', 'beui-color-picker']
for (const theme of ['light', 'dark']) {
  const context = await browser.newContext({ viewport: { width: 343, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: theme })
  const page = await context.newPage()
  await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: 'Catalogue' }).first().tap()
  for (const id of ids) {
    const card = page.locator(`[data-catalogue-item][data-studio-item="${id}"]`).first()
    await card.scrollIntoViewIfNeeded()
    await page.waitForTimeout(2600)
    const stage = card.locator('[data-preview-stage]').first()
    await stage.screenshot({ path: `artifacts/frame-${theme}-${id}.png` })
  }
  await context.close()
}
await browser.close()
