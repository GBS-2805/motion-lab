/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * One-finger long-press menu anchored to the canvas tap point. It stays above
 * the bottom chrome, closes on an outside tap or Escape, and keeps every row
 * at least 44px tall. Row words use the shared Bencho tool-word canvas.
 */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Copy,
  Layers,
  Maximize2,
  Pencil,
  Shapes,
  Smartphone,
  Trash2,
  Type,
} from 'lucide-react';
import { ToolWordCanvas } from './ToolWordCanvas';

export type CanvasQuickMenuKind = 'empty' | 'selection';

export interface CanvasQuickMenuState {
  kind: CanvasQuickMenuKind;
  x: number;
  y: number;
}

interface CanvasQuickMenuProps {
  state: CanvasQuickMenuState | null;
  theme: 'dark' | 'light';
  bottomReserve?: number;
  onClose: () => void;
  onAddText: () => void;
  onShapes: () => void;
  onFrame: () => void;
  onFit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onEdit: () => void;
  onArrange: () => void;
}

interface QuickRow {
  id: string;
  label: string;
  Icon: React.ComponentType<{ size?: number; strokeWidth?: number; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  run: () => void;
  tone?: string;
}

const CARD_WIDTH = 212;
const CARD_HEIGHT = 196;
const EDGE = 8;

export const CanvasQuickMenu: React.FC<CanvasQuickMenuProps> = ({
  state,
  theme,
  bottomReserve = 150,
  onClose,
  onAddText,
  onShapes,
  onFrame,
  onFit,
  onDuplicate,
  onDelete,
  onEdit,
  onArrange,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  /* A real tap starts with pointerdown inside the card. The click Chrome
     synthesizes when a long-press finger lifts has no such pointerdown, so
     the guard keeps it from activating the row that appeared under the finger. */
  const lastInsidePointerDownRef = useRef(-1e9);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const previousFocusRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (state) lastInsidePointerDownRef.current = -1e9;
  }, [state]);
  const measure = () => ({
    w: document.documentElement?.clientWidth ?? window.innerWidth,
    h: document.documentElement?.clientHeight ?? window.innerHeight,
  });
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() =>
    typeof window !== 'undefined' ? measure() : { w: 390, h: 844 }
  );

  useEffect(() => {
    const onResize = () => setViewport(measure());
    window.addEventListener('resize', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
    };
  }, []);

  useEffect(() => {
    if (!state) return undefined;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        const prev = previousFocusRef.current;
        window.setTimeout(() => {
          if (prev?.isConnected) prev.focus({ preventScroll: true });
        }, 0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const focusTimer = window.setTimeout(() => {
      const first = cardRef.current?.querySelector<HTMLButtonElement>('button[role="menuitem"]');
      first?.focus({ preventScroll: true });
    }, 0);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [state]);

  if (!state) return null;

  const rows: QuickRow[] =
    state.kind === 'empty'
      ? [
          { id: 'add-text', label: 'Add text', Icon: Type, run: onAddText },
          { id: 'shapes', label: 'Shapes', Icon: Shapes, run: onShapes },
          { id: 'frame', label: 'Frame', Icon: Smartphone, run: onFrame },
          { id: 'fit', label: 'Fit', Icon: Maximize2, run: onFit },
        ]
      : [
          { id: 'duplicate', label: 'Duplicate', Icon: Copy, run: onDuplicate },
          { id: 'delete', label: 'Delete', Icon: Trash2, run: onDelete, tone: 'text-rose-400' },
          { id: 'edit', label: 'Edit', Icon: Pencil, run: onEdit },
          { id: 'arrange', label: 'Arrange', Icon: Layers, run: onArrange },
        ];

  const left = Math.min(Math.max(state.x - 18, EDGE), Math.max(EDGE, viewport.w - CARD_WIDTH - EDGE));
  const maxTop = Math.max(EDGE, viewport.h - bottomReserve - CARD_HEIGHT - EDGE);
  const top = Math.min(Math.max(state.y - 24, EDGE), maxTop);

  const run = (fn: () => void) => {
    onClose();
    fn();
  };

  return createPortal(
    <>
      <button
        type="button"
        data-testid="quick-menu-scrim"
        aria-label="Close quick menu"
        tabIndex={-1}
        className="fixed inset-0 z-[55] cursor-default bg-black/25"
        onPointerDown={(e) => {
          e.preventDefault();
          onClose();
        }}
        onContextMenu={(e) => e.preventDefault()}
      />
      <div
        ref={cardRef}
        role="menu"
        aria-label="Canvas quick actions"
        data-testid="canvas-quick-menu"
        data-kind={state.kind}
        className="fixed z-[56] flex flex-col gap-0.5 rounded-2xl border border-line bg-surface/95 p-1.5 shadow-2xl backdrop-blur-md"
        style={{ left, top, width: CARD_WIDTH }}
        onPointerDownCapture={(e) => {
          lastInsidePointerDownRef.current = performance.now();
          e.stopPropagation();
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {rows.map(({ id, label, Icon, run: action, tone }) => (
          <button
            key={id}
            type="button"
            role="menuitem"
            data-testid={`quick-menu-${id}`}
            aria-label={label}
            onClick={(e) => {
              if (e.detail > 0 && performance.now() - lastInsidePointerDownRef.current > 1200) return;
              run(action);
            }}
            className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-sm font-semibold hover:bg-surface-2 focus-ring ${
              tone ?? 'text-ink'
            }`}
          >
            <Icon size={16} strokeWidth={1.9} aria-hidden="true" />
            <span className="flex min-w-0 items-center gap-1">
              {label.split(' ').map((word, index) => (
                <ToolWordCanvas
                  key={`${id}-${word}-${index}`}
                  word={word}
                  theme={theme}
                  width={Math.max(18, Math.round(word.length * 6.4 + 8))}
                  height={18}
                  fontSize={12}
                  fontWeight={650}
                  radius={18}
                  data-testid={`quick-menu-${id}-word-${index}`}
                />
              ))}
            </span>
          </button>
        ))}
      </div>
    </>,
    document.body
  );
};
