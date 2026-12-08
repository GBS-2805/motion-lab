import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox'] })
const page = await browser.newPage()
console.log(await page.evaluate(() => {
  const c = document.createElement('canvas').getContext('2d')
  c.fillStyle = 'oklab(0.210329 0.00161358 -0.00563219 / 0.08)'
  const a = c.fillStyle
  c.fillStyle = 'oklab(0.999994 0.0000455678 0.0000200868 / 0.4)'
  return [a, c.fillStyle]
}))
await browser.close()
