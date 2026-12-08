/*
  Motion Lab blocks on the Ink Studio canvas.

  A node carrying `labItem` renders the real installed component through Motion
  Lab's own bench (`StudioBlockView` in src/app/studio/Block.tsx), which puts it
  in a frame of its declared width and never scales it. This layer only places
  that frame at the node's scene transform, the same camera transform BenchoLayer
  uses, so a block sits on the artboard next to vector nodes.
*/
import { Suspense, useCallback, useLayoutEffect, useRef } from 'react'
import { StudioBlockView } from '../../app/studio/Block'
import { styleFor, type StudioBlock } from '../../lib/studio'
import { itemOf } from '../../studio'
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
}> = ({ node, nodes, selected, zoom, onSelectIds, onLiveUpdateNodes, onCommitNodes }) => {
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

  if (!item) return null

  const block: StudioBlock = { id: node.id, item: item.id, style: { ...styleFor(item), ...(node.labStyle || {}) } }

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
