import { spawn } from 'node:child_process'

const PORT = 3000

// The preview command must never fight the dev server for the port. If this
// project's dev server is already answering on 3000, reuse it and exit cleanly.
async function devServerIsRunning() {
  try {
    const response = await fetch(`http://127.0.0.1:${PORT}/`, {
      signal: AbortSignal.timeout(1500),
    })
    if (!response.ok) return false
    const body = await response.text()
    return body.includes('/@vite/client')
  } catch {
    return false
  }
}

if (await devServerIsRunning()) {
  console.log(`[preview] dev server already running on http://localhost:${PORT}; reusing it`)
  process.exit(0)
}

console.log(`[preview] no dev server on ${PORT}; starting one`)
const child = spawn(
  process.execPath,
  [
    'node_modules/vite/bin/vite.js',
    '--host',
    '0.0.0.0',
    '--port',
    String(PORT),
    '--strictPort',
  ],
  { stdio: 'inherit' },
)
child.on('exit', (code) => process.exit(code ?? 0))
