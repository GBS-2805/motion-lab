/*
  Motion Lab blocks on the Ink Studio canvas.

  A node carrying `labItem` renders the real installed component through Motion
  Lab's own bench (`StudioBlockView` in src/app/studio/Block.tsx), which puts it
  in a frame of its declared width and never scales it. This layer only places
  that frame at the node's scene transform, the same camera transform BenchoLayer
  uses, so a block sits on the artboard next to vector nodes.
*/
import { Suspense, useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { StudioBlockView } from '../../app/studio/Block'
import { styleFor, type StudioBlock } from '../../lib/studio'
import { itemOf } from '../../studio'
import { applyDirectEdits, assignPieceIds, collectBlockAtoms, remapEdits, type AtomEdits, type BlockAtom } from '../services/blockAtoms'
import { motionEasing, pieceMotionKeyframes } from '../services/htmlExport'
import type { Artboard, SceneNode } from '../types'

interface LabLayerProps {
  nodes: SceneNode[]
  selectedIds: string[]
  viewport: { panX: number; panY: number; zoom: number }
  artboard: Artboard
  canvasSize: { w: number; h: number }
  onSelectIds: (ids: string[]) => void
  onLiveUpdateNodes: (nodes: SceneNode[]) => void
  onCommitNodes: (nodes: SceneNode[], historyLabel?: string, baselineNodes?: SceneNode[]) => void
  /** The block's editable pieces, reported after each collect. */
  onAtoms?: (nodeId: string, atoms: BlockAtom[]) => void
}

export const LabLayer: React.FC<LabLayerProps> = ({
  nodes,
  selectedIds,
  viewport,
  artboard,
  canvasSize,
  onSelectIds,
  onLiveUpdateNodes,
  onCommitNodes,
  onAtoms,
}) => {
  const labNodes = nodes.filter((n) => (n as { labItem?: string }).labItem)
  if (labNodes.length === 0) return null
  return (
    <div className="absolute inset-0" style={{ pointerEvents: 'none', overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          transformOrigin: '0 0',
          transform: `translate(${canvasSize.w / 2 + viewport.panX}px, ${
            canvasSize.h / 2 + viewport.panY
          }px) scale(${viewport.zoom}) translate(${-(artboard.x + artboard.width / 2)}px, ${-(artboard.y + artboard.height / 2)}px)`,
        }}
      >
        {labNodes.map((node) => (
          <LabMount
            key={node.id}
            node={node}
            nodes={nodes}
            selected={selectedIds.includes(node.id)}
            zoom={viewport.zoom}
            onSelectIds={onSelectIds}
            onLiveUpdateNodes={onLiveUpdateNodes}
            onCommitNodes={onCommitNodes}
            onAtoms={onAtoms}
          />
        ))}
      </div>
    </div>
  )
}

const LabMount: React.FC<{
  node: SceneNode
  nodes: SceneNode[]
  selected: boolean
  zoom: number
  onSelectIds: (ids: string[]) => void
  onLiveUpdateNodes: (nodes: SceneNode[]) => void
  onCommitNodes: (nodes: SceneNode[], historyLabel?: string) => void
  onAtoms?: (nodeId: string, atoms: BlockAtom[]) => void
}> = ({ node, nodes, selected, zoom, onSelectIds, onLiveUpdateNodes, onCommitNodes, onAtoms }) => {
  const itemId = (node as { labItem?: string }).labItem as string
  const item = itemOf(itemId)
  const host = useRef<HTMLDivElement | null>(null)
  const nodesRef = useRef(nodes)
  nodesRef.current = nodes
  const zoomRef = useRef(zoom)
  zoomRef.current = zoom
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number; lx: number; ly: number; moved: boolean } | null>(null)

  /* The bench reports the block's real height; grow the node to it once so the
     frame is exactly the block, the way the catalogue card does. */
  /* Live components size themselves after mount (fonts, motion variants, a
     first paint), so measure a few times instead of once: a single early read
     reported 40px for a button and clipped it. */
  useLayoutEffect(() => {
    let dead = false
    const fit = () => {
      if (dead) return
      const el = host.current
      if (!el) return
      const h = Math.round(el.getBoundingClientRect().height)
      const current = nodesRef.current.find((n) => n.id === node.id)
      if (!current || h <= 8 || Math.abs(h - current.height) <= 1) return
      onCommitNodes(
        nodesRef.current.map((n) => (n.id === node.id ? { ...n, height: h } : n)),
        'Fit block'
      )
    }
    fit()
    const timers = [120, 420, 1200].map((ms) => window.setTimeout(fit, ms))
    return () => {
      dead = true
      timers.forEach((t) => window.clearTimeout(t))
    }
  })

  const move = useCallback(
    (e: PointerEvent) => {
      const d = drag.current
      if (!d) return
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6) d.moved = true
      if (!d.moved) return
      d.lx = e.clientX
      d.ly = e.clientY
      onLiveUpdateNodes(
        nodesRef.current.map((n) =>
          n.id === node.id
            ? { ...n, x: Math.round(d.ox + (e.clientX - d.sx) / zoomRef.current), y: Math.round(d.oy + (e.clientY - d.sy) / zoomRef.current) }
            : n
        )
      )
    },
    [node.id, onLiveUpdateNodes]
  )

  const up = useCallback(() => {
    const d = drag.current
    window.removeEventListener('pointermove', move, true)
    window.removeEventListener('pointerup', up, true)
    drag.current = null
    if (d && d.moved) {
      onCommitNodes(
        nodesRef.current.map((n) =>
          n.id === node.id
            ? { ...n, x: Math.round(d.ox + (d.lx - d.sx) / zoomRef.current), y: Math.round(d.oy + (d.ly - d.sy) / zoomRef.current) }
            : n
        ),
        'Moved block'
      )
    }
  }, [move, node.id, onCommitNodes])

  /* Pieces: the block is a live component in this same document, so the atom
     engine reads its DOM directly. No iframe, no bridge. Piece ids are stable,
     saved edits re-apply on every mount, and the inspector lists what is here. */
  const lastMap = useRef<string>('')
  /* One running animation per piece. A collect runs several times while the
     block paints, so motion restarts only when the record changes. */
  const anims = useRef<Map<string, Animation>>(new Map())
  const motionSig = useRef<string>('')
  /* The edit record is the only thing here that must re-collect: a drag
     changes the node every frame and must not re-walk the block. */
  const pieceEdits = (node as { atomEdits?: AtomEdits }).atomEdits
  useEffect(() => {
    const root = host.current
    if (!root) return
    let dead = false
    const run = () => {
      if (dead || !root.isConnected) return
      if (!root.querySelector('*')) return
      const cur = (nodesRef.current.find((n) => n.id === node.id) || node) as SceneNode & {
        pieceIds?: Record<string, string>
        atomEdits?: AtomEdits
      }
      const atoms = collectBlockAtoms(window, root, location.href, node.width, Math.max(8, node.height))
      if (!atoms.length) return
      const { atoms: pieces, map } = assignPieceIds(cur, atoms, root)
      const remapped = remapEdits(cur.atomEdits, pieces)
      for (const [id, e] of Object.entries(remapped.eff)) {
        const el = root.querySelector<HTMLElement>(`[data-ink-atom="${id}"]`)
        if (el && e.css) {
          for (const [k, v] of Object.entries(e.css)) el.style.setProperty(k, v, 'important')
        }
      }
      applyDirectEdits(root, remapped.eff)
      /* Piece motion: the same keyframes the exporter writes as CSS. */
      const sig = JSON.stringify(
        Object.entries(remapped.eff)
          .filter(([, e]) => e.motion)
          .map(([id, e]) => [id, e.motion])
      )
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const restart = sig !== motionSig.current
      if (restart) {
        for (const a of anims.current.values()) a.cancel()
        anims.current.clear()
        motionSig.current = sig
      }
      if (restart && !reduced) {
        for (const [id, e] of Object.entries(remapped.eff)) {
          if (!e.motion) continue
          const el = root.querySelector<HTMLElement>(`[data-ink-atom="${id}"]`)
          if (!el) continue
          const m = e.motion
          try {
            const anim = el.animate(pieceMotionKeyframes(m), {
              duration: Math.max(80, Math.min(4000, m.durationMs || 600)),
              delay: Math.max(0, Math.min(4000, m.delayMs || 0)),
              iterations: m.loop ? Infinity : 1,
              easing: motionEasing(m),
              fill: 'both',
            })
            anims.current.set(id, anim)
          } catch {
            /* older browsers: the piece keeps its rest look */
          }
        }
      }
      onAtoms?.(node.id, pieces)
      const mapJson = JSON.stringify(map)
      if (mapJson !== lastMap.current) {
        lastMap.current = mapJson
        if (JSON.stringify(cur.pieceIds || {}) !== mapJson) {
          onLiveUpdateNodes(nodesRef.current.map((n) => (n.id === node.id ? { ...n, pieceIds: map } : n)))
        }
      }
    }
    /* Live components size themselves after mount, so measure a few times: a
       single early read collects half a block. */
    const timers = [80, 400, 1100, 2400].map((ms) => window.setTimeout(run, ms))
    return () => {
      dead = true
      timers.forEach((t) => window.clearTimeout(t))
    }
  }, [node.id, node.width, node.height, pieceEdits, onAtoms, onLiveUpdateNodes])

  useEffect(() => {
    const running = anims.current
    return () => {
      for (const a of running.values()) a.cancel()
      running.clear()
    }
  }, [])

  /* The block's own fill and border, painted on the card the bench draws.
     A live block mounts late, so retry for the first couple of seconds. */
  const frame = node.labFrame
  useEffect(() => {
    const apply = () => {
      const root = host.current?.firstElementChild as HTMLElement | null
      if (!root) return false
      root.style.removeProperty('background-color')
      root.style.removeProperty('border-style')
      root.style.removeProperty('border-width')
      root.style.removeProperty('border-color')
      if (frame?.background) root.style.setProperty('background-color', frame.background, 'important')
      if (frame?.borderWidth && frame.borderWidth > 0) {
        root.style.setProperty('border-style', 'solid', 'important')
        root.style.setProperty('border-width', `${frame.borderWidth}px`, 'important')
        root.style.setProperty('border-color', frame.borderColor || '#18181b', 'important')
      }
      return true
    }
    if (apply()) return
    const timers = [120, 420, 1200, 2400].map((ms) => window.setTimeout(apply, ms))
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [frame?.background, frame?.borderWidth, frame?.borderColor])

  if (!item) return null

  const block: StudioBlock = { id: node.id, item: item.id, style: { ...styleFor(item), ...(node.labStyle || {}) }, props: node.blockProps }

  return (
    <div
      data-lab-node={node.id}
      onPointerDown={(e) => {
        onSelectIds([node.id])
        e.stopPropagation()
        drag.current = { sx: e.clientX, sy: e.clientY, ox: node.x, oy: node.y, lx: e.clientX, ly: e.clientY, moved: false }
        window.addEventListener('pointermove', move, true)
        window.addEventListener('pointerup', up, true)
      }}
      style={{
        position: 'absolute',
        left: node.x,
        top: node.y,
        width: node.width,
        height: node.height,
        transform: `rotate(${node.rotation}deg) scale(${node.scaleX}, ${node.scaleY})`,
        transformOrigin: '50% 50%',
        opacity: node.opacity,
        pointerEvents: 'auto',
        outline: selected ? '1px dashed rgba(235,99,27,0.55)' : 'none',
        outlineOffset: 3,
      }}
    >
      <div ref={host} style={{ width: node.width }}>
        <Suspense fallback={null}>
          <StudioBlockView block={block} preview />
        </Suspense>
      </div>
    </div>
  )
}
