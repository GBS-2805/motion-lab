/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Diamond,
  Pause,
  Play,
  SlidersHorizontal,
} from 'lucide-react';
import { EasingType, MotionState, SceneNode } from '../types';
import { clamp, nodeToAnchors, uid } from '../services/vectorMath';

interface TimelinePocketProps {
  nodes: SceneNode[];
  selectedIds: string[];
  motion: MotionState;
  sheetOpen: boolean;
  onMotionChange: (patch: Partial<MotionState>) => void;
  onSelectIds: (ids: string[]) => void;
  onUpdateNode: (id: string, patch: Partial<SceneNode>, commit?: boolean) => void;
  onOpenMotionSheet: () => void;
  onExpandedChange?: (expanded: boolean) => void;
  onAnnounce: (msg: string) => void;
}

function getUniqueKeyframeTimes(node: SceneNode): number[] {
  const times: number[] = [];
  const tracks = Object.values(node.keyframes || {});
  for (const track of tracks) {
    if (!track) continue;
    for (const kf of track) {
      if (!times.some((t) => Math.abs(t - kf.timeMs) <= 20)) {
        times.push(kf.timeMs);
      }
    }
  }
  return times.sort((a, b) => a - b);
}

export const TimelinePocket: React.FC<TimelinePocketProps> = ({
  nodes,
  selectedIds,
  motion,
  sheetOpen,
  onMotionChange,
  onSelectIds,
  onUpdateNode,
  onOpenMotionSheet,
  onExpandedChange,
  onAnnounce,
}) => {
  const [expanded, setExpanded] = useState(false);
  const scrubbingRef = useRef(false);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedIds[0]) || null,
    [nodes, selectedIds]
  );

  const progress = clamp(motion.currentTimeMs / Math.max(1, motion.durationMs), 0, 1);

  const selectedHasKeyframeHere = useMemo(() => {
    if (!selectedNode) return false;
    const times = getUniqueKeyframeTimes(selectedNode);
    return times.some((t) => Math.abs(t - motion.currentTimeMs) <= 35);
  }, [selectedNode, motion.currentTimeMs]);

  const scrubFromClientX = (clientX: number, rect: DOMRect) => {
    const ratio = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    let nextMs = ratio * motion.durationMs;
    if (motion.beatSnap && motion.bpm > 0) {
      const beatMs = 60000 / motion.bpm;
      nextMs = Math.round(nextMs / beatMs) * beatMs;
    }
    onMotionChange({
      isPlaying: false,
      currentTimeMs: clamp(Math.round(nextMs), 0, motion.durationMs),
    });
  };

  const toggleExpanded = () => {
    const next = !expanded;
    setExpanded(next);
    onExpandedChange?.(next);
  };

  const toggleDiamondAtPlayhead = () => {
    if (!selectedNode) {
      onAnnounce('Select an object to keyframe');
      return;
    }
    const t = Math.round(motion.currentTimeMs);
    const existingTimes = getUniqueKeyframeTimes(selectedNode);
    const hitTime = existingTimes.find((et) => Math.abs(et - t) <= 35);

    if (hitTime !== undefined) {
      const nextTracks = { ...selectedNode.keyframes };
      for (const prop of Object.keys(nextTracks) as Array<keyof typeof nextTracks>) {
        const list = nextTracks[prop];
        if (!list) continue;
        const filtered = list.filter((k) => Math.abs(k.timeMs - hitTime) > 35);
        if (filtered.length > 0) {
          nextTracks[prop] = filtered;
        } else {
          delete nextTracks[prop];
        }
      }
      onUpdateNode(selectedNode.id, { keyframes: nextTracks }, true);
      onAnnounce(`Removed keyframe at ${(hitTime / 1000).toFixed(2)}s`);
      return;
    }

    const easing: EasingType = 'spring';
    const nextTracks = { ...selectedNode.keyframes };
    const upsert = (prop: 'x' | 'y' | 'scale' | 'rotation' | 'opacity', value: number) => {
      const curr = nextTracks[prop] || [];
      const filtered = curr.filter((k) => Math.abs(k.timeMs - t) > 25);
      nextTracks[prop] = [...filtered, { id: uid('kf'), timeMs: t, value, easing }].sort(
        (a, b) => a.timeMs - b.timeMs
      );
    };
    upsert('x', selectedNode.x);
    upsert('y', selectedNode.y);
    upsert('scale', 1);
    upsert('rotation', selectedNode.rotation);
    upsert('opacity', selectedNode.opacity);

    if (selectedNode.anchors && selectedNode.anchors.length > 0) {
      const currMorph = nextTracks.morph || [];
      const filteredMorph = currMorph.filter((k) => Math.abs(k.timeMs - t) > 25);
      nextTracks.morph = [
        ...filteredMorph,
        {
          id: uid('kf'),
          timeMs: t,
          value: 1,
          easing,
          morphAnchors: nodeToAnchors(selectedNode).anchors,
        },
      ].sort((a, b) => a.timeMs - b.timeMs);
    }

    onUpdateNode(selectedNode.id, { keyframes: nextTracks }, true);
    onAnnounce(`Keyframed ${selectedNode.name} at ${(t / 1000).toFixed(2)}s`);
  };

  return (
    <section
      aria-label="Timeline Strip"
      className={`fixed top-[58px] sm:top-[62px] inset-x-2.5 sm:inset-x-5 z-20 pt-safe pointer-events-none ${
        sheetOpen ? 'hidden md:block' : 'block'
      }`}
    >
      <div className="max-w-3xl mx-auto pointer-events-auto rounded-2xl bg-surface/90  backdrop-blur-lg shadow-xl overflow-hidden text-ink">
        {/* Always-Visible Top Transport & Finger-Scrubbable Playhead Bar */}
        <div className="px-2 py-1.5 flex items-center gap-2">
          {/* Play / Pause */}
          <button
            type="button"
            onClick={() => onMotionChange({ isPlaying: !motion.isPlaying })}
            aria-label={motion.isPlaying ? 'Pause timeline' : 'Play timeline'}
            className={`min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center shrink-0 transition-colors focus-ring ${
              motion.isPlaying
                ? 'bg-ink text-canvas'
                : 'bg-ink text-canvas'
            }`}
          >
            {motion.isPlaying ? <Pause size={15} /> : <Play size={15} className="translate-x-[0.5px]" />}
          </button>

          {/* Finger-Scrubbable Ruler */}
          <div
            role="slider"
            aria-label="Scrub timeline playhead"
            aria-valuemin={0}
            aria-valuemax={motion.durationMs}
            aria-valuenow={Math.round(motion.currentTimeMs)}
            tabIndex={0}
            className="flex-1 relative h-9 flex items-center touch-none cursor-ew-resize select-none"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              scrubbingRef.current = true;
              scrubFromClientX(e.clientX, e.currentTarget.getBoundingClientRect());
            }}
            onPointerMove={(e) => {
              if (!scrubbingRef.current) return;
              scrubFromClientX(e.clientX, e.currentTarget.getBoundingClientRect());
            }}
            onPointerUp={(e) => {
              scrubbingRef.current = false;
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            }}
          >
            {/* Tick marks */}
            <div className="absolute inset-x-0 top-1.5 flex justify-between px-0.5 pointer-events-none">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((idx) => (
                <span
                  key={idx}
                  className={`w-[1px] ${
                    idx % 2 === 0
                      ? 'h-2 bg-ink-muted/50 '
                      : 'h-1 bg-ink-muted/25 '
                  }`}
                />
              ))}
            </div>

            {/* Progress Track */}
            <div className="w-full h-1.5 rounded-full bg-surface-2  overflow-hidden pointer-events-none mt-2">
              <div
                className="h-full bg-gradient-to-r from-[#59B8EB] via-[#FAD147] to-[#FF4D1A]"
                style={{ width: `${progress * 100}%` }}
              />
            </div>

            {/* Selected Object Diamonds Preview on Ruler */}
            {selectedNode &&
              getUniqueKeyframeTimes(selectedNode).map((t) => (
                <span
                  key={t}
                  style={{ left: `${clamp((t / Math.max(1, motion.durationMs)) * 100, 0, 100)}%` }}
                  className="absolute bottom-1 -translate-x-1/2 w-2 h-2 rotate-45 bg-[var(--wheel-accent)] border border-line pointer-events-none"
                />
              ))}

            {/* Playhead Needle + Thumb */}
            <div
              className="absolute top-0.5 bottom-0.5 -translate-x-1/2 flex flex-col items-center pointer-events-none"
              style={{ left: `${progress * 100}%` }}
            >
              <div className="w-3 h-3 rounded-full bg-[var(--wheel-accent)] border-2 border-line shadow-md" />
              <div className="w-[2px] flex-1 bg-[var(--wheel-accent)]" />
            </div>
          </div>

          {/* Timecode */}
          <span className="text-[10px] font-mono-tabular text-ink-muted  shrink-0 hidden min-[390px]:inline">
            {(motion.currentTimeMs / 1000).toFixed(1)}s
          </span>

          {/* Add / Remove Keyframe Diamond */}
          <button
            type="button"
            onClick={toggleDiamondAtPlayhead}
            aria-label={selectedHasKeyframeHere ? 'Remove keyframe' : 'Add keyframe'}
            title={selectedHasKeyframeHere ? 'Remove keyframe' : 'Add keyframe at playhead'}
            className={`min-w-[38px] min-h-[38px] rounded-xl border flex items-center justify-center shrink-0 transition-colors focus-ring ${
              selectedHasKeyframeHere
                ? 'bg-[var(--wheel-accent)]/20 border-[var(--wheel-accent)] text-ink'
                : 'border-line  text-ink-2  hover:bg-surface-2 '
            }`}
          >
            <Diamond size={14} fill={selectedHasKeyframeHere ? 'currentColor' : 'none'} />
          </button>

          {/* Expand / Collapse Tracks Toggle (opens downward) */}
          <button
            type="button"
            onClick={toggleExpanded}
            aria-label={expanded ? 'Collapse tracks' : 'Expand tracks'}
            title={expanded ? 'Hide object tracks' : 'Show object tracks'}
            className={`min-w-[38px] min-h-[38px] rounded-xl border flex items-center justify-center shrink-0 transition-colors focus-ring ${
              expanded
                ? 'bg-ink text-canvas border-transparent'
                : 'border-line  text-ink-2  hover:bg-surface-2 '
            }`}
          >
            {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
        </div>

        {/* Expandable Tracks-Per-Object Section (drops down cleanly below timeline bar) */}
        {expanded && (
          <div className="border-t border-line ">
            <div className="px-3 py-1.5 flex items-center justify-between bg-surface-2/80  border-b border-line/70 ">
              <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-ink-muted ">
                Tracks ({nodes.length})
              </span>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono-tabular text-ink-muted  hidden sm:inline">
                  Tap ◆ to seek
                </span>
                <button
                  type="button"
                  onClick={onOpenMotionSheet}
                  aria-label="Open Motion & Export settings"
                  className="px-2 py-1 rounded-lg bg-surface-2/70  text-[10px] font-semibold flex items-center gap-1 hover:bg-[#3B1F4A] hover:text-ink transition-colors focus-ring"
                >
                  <SlidersHorizontal size={11} /> Easing &amp; Export
                </button>
              </div>
            </div>

            <div className="max-h-[156px] overflow-y-auto studio-scroll divide-y divide-line ">
              {[...nodes].reverse().map((node) => {
                const isSel = selectedIds.includes(node.id);
                const times = getUniqueKeyframeTimes(node);
                const dotColor =
                  typeof node.fill === 'string'
                    ? node.fill === 'transparent'
                      ? node.stroke
                      : node.fill
                    : node.fill.stops[0].color;
                return (
                  <div
                    key={node.id}
                    className={`flex items-center gap-2 px-2.5 h-8 transition-colors ${
                      isSel ? 'bg-[var(--wheel-accent)]/15' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectIds([node.id])}
                      className="w-24 sm:w-28 shrink-0 flex items-center gap-1.5 text-left min-w-0 py-1 focus-ring rounded"
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0 border border-line-strong"
                        style={{ backgroundColor: dotColor || 'var(--wheel-accent)' }}
                      />
                      <span
                        className={`text-[11px] truncate ${
                          isSel
                            ? 'font-bold text-ink'
                            : 'font-medium text-ink-2 '
                        }`}
                      >
                        {node.name}
                      </span>
                    </button>

                    <div
                      className="flex-1 relative h-6 flex items-center touch-none cursor-ew-resize"
                      onPointerDown={(e) => {
                        e.currentTarget.setPointerCapture(e.pointerId);
                        scrubbingRef.current = true;
                        scrubFromClientX(e.clientX, e.currentTarget.getBoundingClientRect());
                      }}
                      onPointerMove={(e) => {
                        if (!scrubbingRef.current) return;
                        scrubFromClientX(e.clientX, e.currentTarget.getBoundingClientRect());
                      }}
                      onPointerUp={(e) => {
                        scrubbingRef.current = false;
                        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                          e.currentTarget.releasePointerCapture(e.pointerId);
                        }
                      }}
                    >
                      <div className="w-full h-1 rounded-full bg-surface-2 " />
                      <div
                        className="absolute top-0.5 bottom-0.5 w-[1.5px] bg-[var(--wheel-accent)] pointer-events-none"
                        style={{ left: `${progress * 100}%` }}
                      />
                      {times.map((t) => {
                        const pct = clamp((t / Math.max(1, motion.durationMs)) * 100, 0, 100);
                        const activeHere = Math.abs(t - motion.currentTimeMs) <= 35;
                        return (
                          <button
                            key={t}
                            type="button"
                            aria-label={`Jump ${node.name} keyframe ${(t / 1000).toFixed(2)}s`}
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectIds([node.id]);
                              onMotionChange({ isPlaying: false, currentTimeMs: t });
                            }}
                            style={{ left: `${pct}%` }}
                            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center focus-ring"
                          >
                            <span
                              className={`block w-2.5 h-2.5 rotate-45 border transition-transform ${
                                activeHere
                                  ? 'bg-[var(--wheel-accent)] border-line scale-110 shadow-sm'
                                  : isSel
                                  ? 'bg-ink border-line'
                                  : 'bg-sky-400/90 border-white/60'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
