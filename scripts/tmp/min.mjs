import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] })
const page = await browser.newPage({ viewport: { width: 343, height: 780 } })
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
console.log('title', await page.title(), 'len', (await page.content()).length)
await browser.close()
