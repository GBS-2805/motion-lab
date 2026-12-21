/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Phone one-thumb chrome: a bottom bar with Undo, Redo, Fit, Layers and Frame,
 * plus the selection action row that sits just above it. Desktop keeps its
 * own controls; these render only on the phone canvas.
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Layers,
  Maximize2,
  MoreHorizontal,
  Pencil,
  Redo2,
  Smartphone,
  Trash2,
  Undo2,
} from 'lucide-react';
import { ToolWordCanvas } from './ToolWordCanvas';

const SAFE_BOTTOM = 'env(safe-area-inset-bottom, 0px)';
const barBottom = `calc(${SAFE_BOTTOM} + 8px)`;
const aboveBarBottom = `calc(${SAFE_BOTTOM} + 72px)`;

/*
 * The bar and selection row mount under the finger when a wheel collapses.
 * The browser can then send the wheel item's click to the new button at that
 * point. Ignore a pointer click that did not start with a press on this chrome.
 * Keyboard clicks have detail 0 and stay allowed.
 */
function useGhostClickGuard() {
  const pressed = useRef(false);
  return {
    onPointerDownCapture: () => { pressed.current = true; },
    onPointerCancelCapture: () => { pressed.current = false; },
    onClickCapture: (e: React.MouseEvent) => {
      if (e.detail > 0 && !pressed.current) {
        e.preventDefault();
        e.stopPropagation();
      }
      pressed.current = false;
    },
  };
}

export interface MobileThumbBarProps {
  canUndo: boolean;
  canRedo: boolean;
  onUndo(): void;
  onRedo(): void;
  onFit(): void;
  onLayers(): void;
  onFrame(): void;
  theme?: 'dark' | 'light';
}

type BarItem = {
  id: 'undo' | 'redo' | 'fit' | 'layers' | 'frame';
  label: string;
  Icon: React.ComponentType<{ size?: number; strokeWidth?: number; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  onClick(): void;
  disabled?: boolean;
  wordWidth: number;
};

export const MobileThumbBar: React.FC<MobileThumbBarProps> = ({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onFit,
  onLayers,
  onFrame,
  theme = 'dark',
}) => {
  const items: BarItem[] = [
    { id: 'undo', label: 'Undo', Icon: Undo2, onClick: onUndo, disabled: !canUndo, wordWidth: 30 },
    { id: 'redo', label: 'Redo', Icon: Redo2, onClick: onRedo, disabled: !canRedo, wordWidth: 30 },
    { id: 'fit', label: 'Fit', Icon: Maximize2, onClick: onFit, wordWidth: 18 },
    { id: 'layers', label: 'Layers', Icon: Layers, onClick: onLayers, wordWidth: 36 },
    { id: 'frame', label: 'Frame', Icon: Smartphone, onClick: onFrame, wordWidth: 34 },
  ];
  const ink = theme === 'dark' ? '#F1F1F2' : '#141414';
  const ghostGuard = useGhostClickGuard();
  return (
    <div
      {...ghostGuard}
      data-testid="mobile-thumb-bar"
      role="toolbar"
      aria-label="Thumb bar"
      className="fixed left-1/2 -translate-x-1/2 z-40 flex items-center justify-between gap-0.5 rounded-3xl border border-line bg-surface/95 backdrop-blur-md px-1.5 py-1 pointer-events-auto"
      style={{ bottom: barBottom, width: 'min(360px, calc(100vw - 20px))' }}
    >
      {items.map(({ id, label, Icon, onClick, disabled, wordWidth }) => (
        <button
          key={id}
          type="button"
          data-testid={`thumb-bar-${id}`}
          aria-label={label}
          title={label}
          aria-disabled={disabled ? 'true' : 'false'}
          disabled={disabled}
          onClick={onClick}
          className={`flex-1 min-w-12 min-h-12 flex flex-col items-center justify-center gap-0.5 rounded-2xl focus-ring disabled:opacity-35 ${
            id === 'undo' || id === 'redo' ? 'text-ink' : 'text-ink-2'
          }`}
          style={{ color: id === 'undo' || id === 'redo' ? ink : undefined }}
        >
          <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
          <ToolWordCanvas
            word={label}
            theme={theme}
            width={wordWidth}
            height={14}
            fontSize={10}
            fontWeight={650}
            radius={18}
            data-testid={`thumb-bar-${id}-word`}
          />
        </button>
      ))}
    </div>
  );
};

export interface MobileSelectionRowProps {
  canGroup: boolean;
  canUngroup: boolean;
  onEdit(): void;
  onDuplicate(): void;
  onDelete(): void;
  onGroup(): void;
  onUngroup(): void;
  onOpenLayers(): void;
  onOpenFrame(): void;
  variantChip?: { label: string; idx: number; count: number } | null;
  onCycleVariant?: (dir: 1 | -1) => void;
}

export const MobileSelectionRow: React.FC<MobileSelectionRowProps> = ({
  canGroup,
  canUngroup,
  onEdit,
  onDuplicate,
  onDelete,
  onGroup,
  onUngroup,
  onOpenLayers,
  onOpenFrame,
  variantChip,
  onCycleVariant,
}) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const ghostGuard = useGhostClickGuard();

  useEffect(() => {
    if (!moreOpen) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moreOpen]);

  const rowButton =
    'w-12 h-12 shrink-0 flex flex-col items-center justify-center gap-0.5 rounded-2xl focus-ring';
  const menuButton =
    'w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring';

  return (
    <>
      {moreOpen && (
        <div
          className="fixed inset-0 z-40"
          aria-hidden="true"
          onPointerDown={() => setMoreOpen(false)}
        />
      )}
      <div
        {...ghostGuard}
        data-testid="mobile-selection-row"
        className="fixed left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-1.5"
        style={{ bottom: aboveBarBottom }}
      >
        {variantChip && (
          <div className="flex items-center gap-0.5 rounded-full bg-surface/95 border border-line shadow-lg" style={{ padding: '0 2px' }}>
            <button
              type="button"
              onClick={() => onCycleVariant?.(-1)}
              aria-label="Previous variant"
              className="min-w-[44px] min-h-[44px] rounded-full text-ink flex items-center justify-center focus-ring"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-ink-muted" style={{ minWidth: 74, textAlign: 'center' }}>
              {variantChip.label}
            </span>
            <span className="text-[9px] font-mono-tabular font-bold text-[#18181B] bg-[var(--wheel-accent)] rounded-full px-1.5 py-0.5">
              {variantChip.idx + 1}/{variantChip.count}
            </span>
            <button
              type="button"
              onClick={() => onCycleVariant?.(1)}
              aria-label="Next variant"
              className="min-w-[44px] min-h-[44px] rounded-full text-ink flex items-center justify-center focus-ring"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        )}
        <div className="relative flex items-center gap-1 rounded-3xl border border-line bg-surface/95 backdrop-blur-md px-1.5 py-1 shadow-lg">
          <button
            type="button"
            data-testid="sel-action-edit"
            aria-label="Edit selection"
            title="Edit"
            onClick={onEdit}
            className={`${rowButton} bg-[var(--wheel-accent)] text-[#18181B]`}
          >
            <Pencil size={16} strokeWidth={2.1} aria-hidden="true" />
            <span className="text-[9px] font-semibold leading-none">Edit</span>
          </button>
          <button
            type="button"
            data-testid="sel-action-duplicate"
            aria-label="Duplicate selection"
            title="Duplicate"
            onClick={onDuplicate}
            className={`${rowButton} bg-surface text-ink`}
          >
            <Copy size={16} strokeWidth={1.9} aria-hidden="true" />
            <span className="text-[9px] font-semibold leading-none">Duplicate</span>
          </button>
          <button
            type="button"
            data-testid="sel-action-delete"
            aria-label="Delete selection"
            title="Delete"
            onClick={onDelete}
            className={`${rowButton} bg-surface text-rose-400`}
          >
            <Trash2 size={16} strokeWidth={1.9} aria-hidden="true" />
            <span className="text-[9px] font-semibold leading-none">Delete</span>
          </button>
          <button
            type="button"
            data-testid="sel-action-more"
            aria-label="More selection actions"
            title="More"
            aria-haspopup="menu"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((v) => !v)}
            className={`${rowButton} bg-surface text-ink`}
          >
            <MoreHorizontal size={17} strokeWidth={1.9} aria-hidden="true" />
            <span className="text-[9px] font-semibold leading-none">More</span>
          </button>

          {moreOpen && (
            <div
              role="menu"
              aria-label="Selection actions"
              className="absolute right-0 bottom-[calc(100%+8px)] w-52 rounded-2xl p-1.5 z-50 space-y-1 border border-line bg-surface/95 backdrop-blur-md shadow-lg"
            >
              {canGroup && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    onGroup();
                  }}
                  className={menuButton}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="3" width="11" height="11" rx="1.5" />
                    <rect x="10" y="10" width="11" height="11" rx="1.5" />
                  </svg>
                  Group
                </button>
              )}
              {canUngroup && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    onUngroup();
                  }}
                  className={menuButton}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="10" width="11" height="11" rx="1.5" />
                    <path d="M14 3h7v7" />
                    <path d="M21 3l-7 7" />
                  </svg>
                  Ungroup
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenLayers();
                }}
                className={menuButton}
              >
                <Layers size={14} aria-hidden="true" /> Arrange in Layers
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenFrame();
                }}
                className={menuButton}
              >
                <Smartphone size={14} aria-hidden="true" /> Frame options
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
};
