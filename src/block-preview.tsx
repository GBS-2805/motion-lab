import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'

import { StudioBlockView } from './app/studio/Block'
import { ITEMS, type StudioItem } from './studio'
import { PREVIEW_WIDTH, styleFor } from './lib/studio'
import './styles.css'

const params = new URLSearchParams(window.location.search)
const singleId = params.get('id') ?? ''
const batch = (params.get('ids') ?? '').split(',').filter(Boolean)
const preview = params.get('preview') === '1'
const benchMode = params.get('bench') === '1'

const root = document.getElementById('root')!
root.style.background = 'transparent'

function Bench({ item }: { item: StudioItem }) {
  const box = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const [shift, setShift] = useState(0)
  const natW = item.frame ?? PREVIEW_WIDTH[item.brand]
  const scale = Math.max(0.42, Math.min(1, 132 / natW))

  useEffect(() => {
    const host = inner.current
    const bench = box.current
    if (!host || !bench) return
    let frame = 0
    let tries = 0
    const find = () => {
      const benchTop = bench.getBoundingClientRect().top
      let top: number | null = null
      const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = (node.textContent ?? '').trim()
        if (text.length < 2) continue
        const range = document.createRange()
        range.selectNodeContents(node)
        const r = range.getBoundingClientRect()
        if (r.height < 6 || r.width < 6) continue
        top = r.top - benchTop
        break
      }
      if (top === null) {
        const media = Array.from(host.querySelectorAll<HTMLElement>('img, svg')).find((el) => {
          const r = el.getBoundingClientRect()
          return r.height > 16 && r.width > 16
        })
        if (media) top = media.getBoundingClientRect().top - benchTop
      }
      if (top === null) {
        if (tries < 8) {
          tries += 1
          frame = requestAnimationFrame(find)
        }
        return
      }
      const frameEl = host.querySelector('[data-preview-frame]')
      const frameH = frameEl ? frameEl.getBoundingClientRect().height : 0
      const benchH = bench.getBoundingClientRect().height
      const padding = frameH > 0 && frameH < benchH ? (benchH - frameH) / 2 : 0
      setShift(Math.round(top - 6) - Math.round(padding))
    }
    frame = requestAnimationFrame(find)
    return () => cancelAnimationFrame(frame)
  }, [item.id])

  return (
    <div
      ref={box}
      data-bench-id={item.id}
      style={{
        position: 'relative',
        width: 132,
        height: 92,
        overflow: 'hidden',
        borderRadius: 8,
        border: '1px solid rgba(0,0,0,0.05)',
        background: '#fff',
      }}
    >
      <div
        ref={inner}
        style={{
          width: natW,
          transform: `translateY(${-shift}px) scale(${scale})`,
          transformOrigin: 'top left',
          pointerEvents: 'none',
        }}
      >
        <StudioBlockView block={{ id: item.id, item: item.id, style: styleFor(item) }} preview />
      </div>
    </div>
  )
}

if (batch.length > 0) {
  root.style.display = 'grid'
  root.style.gridTemplateColumns = 'repeat(2, 132px)'
  root.style.gap = '8px'
  root.style.padding = '8px'
  root.style.background = '#fff'
  createRoot(root).render(
    <>
      {batch.map((id) => {
        const item = ITEMS.find((entry) => entry.id === id)
        return item ? <Bench key={id} item={item} /> : null
      })}
    </>,
  )
} else {
  const item = ITEMS.find((entry) => entry.id === singleId)
  const requested = Number(params.get('w') ?? '0')
  // The native live block surface maps a 520 CSS viewport onto the 420 world
  // card (like the standalone HTML blocks). Fill that viewport so no empty
  // strip remains beside the block and atom coordinates stay 1:1 with CSS.
  const width = requested > 0 ? 520 : (item?.frame ?? (item ? PREVIEW_WIDTH[item.brand] : 520))
  root.style.width = `${width}px`
  root.style.minHeight = '1px'
  if (!item) {
    root.textContent = 'Unknown block'
  } else if (benchMode) {
    createRoot(root).render(<Bench item={item} />)
  } else {
    createRoot(root).render(
      <div style={{ width, minHeight: 1, background: 'transparent' }}>
        <StudioBlockView
          block={{ id: item.id, item: item.id, style: styleFor(item) }}
          preview={preview}
          frameWidth={width}
        />
      </div>,
    )
  }
}
