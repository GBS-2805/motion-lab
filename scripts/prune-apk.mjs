/**
 * Cuts the web-only catalogue assets out of the APK bundle.
 *
 * The studio still needs its images, models, crowd photos and fonts. The
 * 584-block catalogue is a browser surface: shipping its HTML, CSS and source
 * packs would add about 48 MB to an APK that never opens them.
 *
 * Run after `vite build --mode apk`.
 */
import { existsSync, readdirSync, rmSync, statSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'

const root = resolve(process.cwd(), 'dist', 'apk')
const index = join(root, 'index.html')

if (!existsSync(index)) {
  console.error('prune-apk: dist/apk/index.html is missing. Run `npm run build:apk`, not this script alone.')
  process.exit(1)
}

/* Only remove directories that sit directly under dist/apk. A wrong cwd can
   never turn this into a wider delete. */
const targets = ['beui', 'blocksso', 'beui-src']

function sizeOf(path) {
  const stat = statSync(path)
  if (!stat.isDirectory()) return stat.size
  return readdirSync(path).reduce((sum, name) => sum + sizeOf(join(path, name)), 0)
}

const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`

for (const name of targets) {
  const target = resolve(root, name)
  if (dirname(target) !== root || !existsSync(target)) {
    console.log(`prune-apk: ${name} is already absent`)
    continue
  }
  const size = sizeOf(target)
  if (!target.startsWith(root + sep)) {
    console.error(`prune-apk: refused to remove ${target}`)
    process.exit(1)
  }
  rmSync(target, { recursive: true, force: true })
  console.log(`prune-apk: removed ${name} (${mb(size)})`)
}

console.log(`prune-apk: dist/apk is ${mb(sizeOf(root))}`)
