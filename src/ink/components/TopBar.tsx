/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  CreditCard,
  FileCode,
  Download,
  Eye,
  EyeOff,
  Flame,
  Grid3X3,
  Layers,
  Maximize2,
  Minus,
  Moon,
  MoreHorizontal,
  Pencil,
  Plus,
  Settings2,
  Smartphone,
  Sun,
  Trash2,
  Save as SaveIcon,
  FilePlus2,
  Upload,
  Bug,
  Check,
  X,
} from 'lucide-react';
import { navigate } from '../../lib/router';
import { Artboard, GridMode, SheetTab } from '../types';
import { ARTBOARD_PRESETS } from '../services/kitsData';
import { loadWheelSettings, subscribeWheelSettings, WHEEL_ACCENTS, type WheelPalette } from '../services/wheelSettings';

interface TopBarProps {
  artboard: Artboard;
  theme: 'dark' | 'light';
  hasSelection: boolean;
  zoom: number;
  gridMode: GridMode;
  onSelectArtboard: (ab: Artboard) => void;
  onToggleTheme: () => void;
  onOpenSheet: (tab: SheetTab) => void;
  onOpenFrame?: (options?: { focusName?: boolean }) => void;
  onZoomFit: () => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onCycleGrid: () => void;
  onOpenWheelSettings?: () => void;
  onExportPoster?: () => void;
  onExportSvg?: () => void;
  user?: { name: string; isGoogle: boolean } | null;
  onSignIn?: () => void;
  onSignOut?: () => void;
  variant?: 'desktop' | 'phone';
  onBack?: () => void;
  onShare?: () => void;
  onImportImage?: () => void;
  onSave?: () => void;
  focusMode?: boolean;
  onToggleFocusMode?: () => void;
  onSaveAs?: (name: string) => void;
  /* Board file: the whole board as one JSON on disk; the backup path while
     cloud sync is off. */
  onSaveFile?: () => void;
  onOpenFile?: () => void;
  /* Kept for the phone header's callers. The bar itself now paints from the
     app tokens (var(--color-ink) and friends), which follow <html data-theme>
     on their own, so no branch on the theme is needed here. */
  boardTheme?: string;
}

export const TopBar: React.FC<TopBarProps> = ({
  artboard,
  theme,
  hasSelection,
  zoom,
  gridMode,
  onSelectArtboard,
  onToggleTheme,
  onOpenSheet,
  onOpenFrame,
  onZoomFit,
  onZoomIn,
  onZoomOut,
  onDelete,
  onCycleGrid,
  onOpenWheelSettings,
  onExportPoster,
  onExportSvg,
  user,
  onSignIn,
  onSignOut,
  variant = 'desktop',
  onBack,
  onShare,
  onImportImage,
  onSave,
  onSaveAs,
  onSaveFile,
  onOpenFile,
  focusMode = false,
  onToggleFocusMode,
}) => {
  const [boardMenuOpen, setBoardMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [saveAsOpen, setSaveAsOpen] = useState(false);
  const [saveAsName, setSaveAsName] = useState('');
  const [importMode, setImportMode] = useState(false);
  const [wheelPal, setWheelPal] = useState<WheelPalette>(loadWheelSettings().palette);
  useEffect(() => subscribeWheelSettings(() => setWheelPal(loadWheelSettings().palette)), []);

  const pillSurface =
    'bg-surface/90 backdrop-blur-md text-ink shadow-lg border border-line';

  // ---- Phone header (approved mock, Dec 3, 2026): back and board name on the
  // left, then theme toggle, the export/import pair with a thin mode tab, and
  // the studio menu dots on the right. The desktop pill cluster is untouched.
  if (variant === 'phone') {
    /* Tokens, not hexes: the same vars the lab's own chrome uses, and they
       follow <html data-theme> without a branch here. */
    const ink = 'var(--color-ink)';
    return (
      <header className="fixed top-0 inset-x-0 z-30 pointer-events-none">
        <div className="relative h-[52px] flex items-center px-[18px]">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to boards"
            className="pointer-events-auto -ml-1.5 w-11 h-11 flex items-center justify-center focus-ring"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5" /><path d="M11 6l-6 6 6 6" /></svg>
          </button>
          <button
            type="button"
            onClick={() => (onOpenFrame ? onOpenFrame({ focusName: true }) : onOpenSheet('frame'))}
            aria-label={`Board name and frame for ${artboard.name}`}
            className="ml-1.5 min-w-0 flex-1 min-h-[44px] pointer-events-auto text-left text-[15px] font-medium focus-ring"
            style={{ color: ink, letterSpacing: '0.01em', maxWidth: '56vw' }}
          >
            <span
              data-testid="phone-board-title"
              className="block break-words text-[15px] font-medium leading-[1.15]"
              style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
            >
              {artboard.name}
            </span>
          </button>
          <div className="relative ml-auto flex shrink-0 items-center gap-2 pointer-events-auto pr-1">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="w-9 h-9 flex items-center justify-center focus-ring"
            >
              {theme === 'dark' ? (
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.2 5.2l1.6 1.6M17.2 17.2l1.6 1.6M18.8 5.2l-1.6 1.6M6.8 17.2l-1.6 1.6" /></svg>
              ) : (
                <svg width="21" height="21" viewBox="0 0 24 24" fill={ink}><path d="M20.2 14.2A8.3 8.3 0 0 1 9.8 3.8 8.5 8.5 0 1 0 20.2 14.2Z" /></svg>
              )}
            </button>
            <button
              type="button"
              onClick={importMode ? onImportImage : onExportPoster}
              aria-label={importMode ? 'Import image onto board' : 'Export poster'}
              className="w-9 h-9 flex items-center justify-center focus-ring"
            >
              {importMode ? (
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15V4" /><path d="M7.5 8.5L12 4l4.5 4.5" /><path d="M5 19.5h14" /></svg>
              ) : (
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v11" /><path d="M7.5 10.5L12 15l4.5-4.5" /><path d="M5 19.5h14" /></svg>
              )}
            </button>
            <button
              type="button"
              onClick={() => setImportMode((v) => !v)}
              aria-label={importMode ? 'Mode: import, tap to switch to export' : 'Mode: export, tap to switch to import'}
              className="w-3.5 h-9 flex items-center justify-center focus-ring"
            >
              <span className="relative block w-[4px] h-[15px] rounded-full" style={{ background: WHEEL_ACCENTS[wheelPal].track }}>
                <span
                  className="absolute left-[-0.5px] w-[5px] h-[5px] rounded-full"
                  style={{ background: WHEEL_ACCENTS[wheelPal].dot, top: importMode ? 9 : -1, transition: 'top 0.18s ease' }}
                />
              </span>
            </button>
            <button
              type="button"
              onClick={onShare}
              aria-label="Share poster"
              className="w-9 h-9 flex items-center justify-center focus-ring"
            >
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M8.5 9.5H7a2 2 0 0 0-2 2V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6.5a2 2 0 0 0-2-2h-1.5" /><path d="M12 14V3.5" /><path d="M8.5 6.5L12 3l3.5 3.5" /></svg>
            </button>
            <button
              type="button"
              onClick={() => { setMoreMenuOpen((v) => !v); setBoardMenuOpen(false); }}
              aria-label="More studio actions"
              className="w-9 h-9 flex items-center justify-center focus-ring"
            >
              <svg width="21" height="21" viewBox="0 0 24 24" fill={ink}><circle cx="5" cy="12" r="1.7" /><circle cx="12" cy="12" r="1.7" /><circle cx="19" cy="12" r="1.7" /></svg>
            </button>
            {/* The phone menu is taller than the screen, and the corner wheels
                sit under it: scroll it inside the viewport so every row stays
                reachable. */}
            {moreMenuOpen && (
              <div className={`absolute right-0 top-10 w-56 rounded-2xl p-1.5 z-50 space-y-1 max-h-[calc(100dvh-116px)] overflow-y-auto overscroll-contain studio-scroll ${pillSurface}`}>
                <button type="button" onClick={() => { onSave?.(); setSavedFlash(true); window.setTimeout(() => setSavedFlash(false), 1400); }} className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring">
                  {savedFlash ? <Check size={15} /> : <SaveIcon size={15} />} {savedFlash ? 'Saved' : 'Save'}
                </button>
                {saveAsOpen ? (
                  <div className="flex items-center gap-1.5 px-2 min-h-[42px]">
                    <input
                      autoFocus
                      value={saveAsName}
                      onChange={(e) => setSaveAsName(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') { onSaveAs?.(saveAsName.trim() || `${artboard.name} copy`); setSaveAsOpen(false); setMoreMenuOpen(false); } }}
                      placeholder="Copy name"
                      className="min-w-0 flex-1 rounded-lg border border-line bg-surface/70 px-2 py-1.5 text-xs text-ink "
                    />
                    <button type="button" aria-label="Save copy" onClick={() => { onSaveAs?.(saveAsName.trim() || `${artboard.name} copy`); setSaveAsOpen(false); setMoreMenuOpen(false); }} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-surface-2 focus-ring"><Check size={15} /></button>
                    <button type="button" aria-label="Cancel" onClick={() => setSaveAsOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-surface-2 focus-ring"><X size={15} /></button>
                  </div>
                ) : (
                  <button type="button" onClick={() => { setSaveAsName(`${artboard.name} copy`); setSaveAsOpen(true); }} className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring">
                    <FilePlus2 size={15} /> Save as…
                  </button>
                )}

                <button type="button" onClick={() => { onZoomFit(); setMoreMenuOpen(false); }} className="w-full min-h-[42px] px-3 rounded-xl text-left text-xs font-semibold flex items-center justify-between hover:bg-surface-2 focus-ring">
                  <span className="flex items-center gap-2.5"><Maximize2 size={15} /> Fit Board</span>
                  <span className="font-mono-tabular opacity-70">{Math.round(zoom * 100)}%</span>
                </button>
                <button type="button" onClick={() => { onZoomOut?.(); setMoreMenuOpen(false); }} className="w-full min-h-[42px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring">
                  <Minus size={15} /> Zoom out
                </button>
                <button type="button" onClick={() => { onZoomIn?.(); setMoreMenuOpen(false); }} className="w-full min-h-[42px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring">
                  <Plus size={15} /> Zoom in
                </button>
                <button type="button" onClick={() => { onCycleGrid(); setMoreMenuOpen(false); }} className="w-full min-h-[42px] px-3 rounded-xl text-left text-xs font-semibold flex items-center justify-between hover:bg-surface-2 focus-ring">
                  <span className="flex items-center gap-2.5"><Grid3X3 size={15} /> Grid Mode</span>
                  <span className="font-mono-tabular opacity-70 capitalize">{gridMode}</span>
                </button>
                <button type="button" onClick={() => { onToggleFocusMode?.(); setMoreMenuOpen(false); }} className="w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring">
                  {focusMode ? <Eye size={15} /> : <EyeOff size={15} />} {focusMode ? 'Show UI' : 'Focus mode'}
                </button>
                <div className="my-1 border-t border-line " />
                <button type="button" onClick={() => { onOpenSheet('layers'); setMoreMenuOpen(false); }} className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring">
                  <Layers size={15} /> Layers
                </button>
                <button type="button" onClick={() => { onOpenSheet('motion'); setMoreMenuOpen(false); }} className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring">
                  <Flame size={15} /> Motion &amp; Export
                </button>
                <button type="button" onClick={() => { onExportPoster?.(); setMoreMenuOpen(false); }} className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring">
                  <Download size={15} /> Export poster
                </button>
                <button type="button" onClick={() => { onExportSvg?.(); setMoreMenuOpen(false); }} className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring">
                  <FileCode size={15} /> Export SVG
                </button>
                <button type="button" onClick={() => { onSaveFile?.(); setMoreMenuOpen(false); }} className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring">
                  <Download size={15} /> Save board file
                </button>
                <button type="button" onClick={() => { onOpenFile?.(); setMoreMenuOpen(false); }} className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring">
                  <Upload size={15} /> Open board file
                </button>
                <button type="button" onClick={() => { onOpenWheelSettings?.(); setMoreMenuOpen(false); }} className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring">
                  <Settings2 size={15} /> Wheel settings
                </button>
                <button type="button" onClick={() => { setMoreMenuOpen(false); navigate('/selftest'); }} className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring">
                  <Bug size={15} /> Self-test
                </button>
                <button type="button" onClick={() => { onToggleTheme(); setMoreMenuOpen(false); }} className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring">
                  {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />} {theme === 'dark' ? 'Light mode' : 'Dark mode'}
                </button>
                {(onSignIn || user) && (
                  <>
                    <div className="my-1 border-t border-line " />
                    <button type="button" onClick={() => { if (user && user.isGoogle) onSignOut?.(); else onSignIn?.(); setMoreMenuOpen(false); }} className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring">
                      {user && user.isGoogle ? (
                        <>
                          <span style={{ display: 'inline-flex', width: 18, height: 18, borderRadius: '50%', background: '#4285F4', color: '#fff', fontWeight: 700, fontSize: 10, alignItems: 'center', justifyContent: 'center', flex: 'none' }}>{user.name.charAt(0).toUpperCase()}</span>
                          {user.name}
                        </>
                      ) : (
                        <>
                          <span style={{ display: 'inline-flex', width: 18, height: 18, borderRadius: 4, background: '#fff', color: '#4285F4', fontWeight: 700, fontSize: 11, alignItems: 'center', justifyContent: 'center', flex: 'none' }}>G</span>
                          Sign in with Google
                        </>
                      )}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="fixed top-2.5 inset-x-0 z-30 pt-safe px-2.5 sm:px-5 pointer-events-none">
      <div className="max-w-3xl mx-auto flex items-center justify-between gap-1.5 sm:gap-2">
        {/* Board Selector Pill */}
        <div className="relative pointer-events-auto min-w-0">
          <button
            type="button"
            onClick={() => {
              setBoardMenuOpen((v) => !v);
              setMoreMenuOpen(false);
            }}
            className={`min-h-[42px] sm:min-h-[44px] px-3 sm:px-4 py-2 rounded-2xl flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-medium focus-ring ${pillSurface}`}
          >
            <span className="truncate max-w-[128px] min-[400px]:max-w-[160px] sm:max-w-[220px]">
              {artboard.name}
            </span>
            <ChevronDown size={15} className="text-ink-muted shrink-0" />
          </button>

          {boardMenuOpen && (
            <div className={`absolute left-0 mt-2 w-52 rounded-2xl p-1.5 z-50 max-h-[calc(100dvh-96px)] overflow-y-auto overscroll-contain studio-scroll ${pillSurface}`}>
              {ARTBOARD_PRESETS.map((ab) => (
                <button
                  key={ab.id}
                  type="button"
                  onClick={() => {
                    onSelectArtboard(ab);
                    setBoardMenuOpen(false);
                  }}
                  className={`w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold flex items-center justify-between focus-ring ${
                    artboard.width === ab.width && artboard.height === ab.height && (artboard.device ?? '') === (ab.device ?? '')
                      ? 'bg-[var(--wheel-accent)] text-ink'
                      : 'hover:bg-surface-2'
                  }`}
                >
                  <span>{ab.name}</span>
                  <span className="font-mono-tabular opacity-75">
                    {ab.width}×{ab.height}
                  </span>
                </button>
              ))}
              <div className="my-1 border-t border-line" />
              <button
                type="button"
                onClick={() => {
                  setBoardMenuOpen(false);
                  if (onOpenFrame) onOpenFrame({ focusName: true });
                  else onOpenSheet('frame');
                }}
                className="w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring"
              >
                <Pencil size={15} /> Rename board...
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenSheet('frame');
                  setBoardMenuOpen(false);
                }}
                className="w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring"
              >
                <Smartphone size={15} /> Frame...
              </button>
            </div>
          )}
        </div>

        {/* Floating Utility Cluster (Delete, Theme, Inspector, Overflow) */}
        <div className="relative flex items-center gap-1.5 shrink-0 pointer-events-auto">
          {/* Delete Selection */}
          <button
            type="button"
            onClick={onDelete}
            disabled={!hasSelection}
            aria-label="Delete selection"
            title="Delete selection"
            className={`min-w-[42px] min-h-[42px] sm:min-w-[44px] sm:min-h-[44px] rounded-full flex items-center justify-center disabled:opacity-35 focus-ring ${pillSurface}`}
          >
            <Trash2 size={16} className={hasSelection ? 'text-rose-500' : ''} />
          </button>

          {/* Light / Dark Mode Toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            className={`min-w-[42px] min-h-[42px] sm:min-w-[44px] sm:min-h-[44px] rounded-full flex items-center justify-center focus-ring ${pillSurface}`}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          {/* Inspector Trigger (desktop inline, mobile inside overflow) */}
          <button
            type="button"
            onClick={() => {
              onOpenSheet('inspector');
              setMoreMenuOpen(false);
            }}
            aria-label="Open design inspector"
            title="Design inspector"
            className={`hidden sm:flex min-w-[44px] min-h-[44px] rounded-full items-center justify-center focus-ring ${pillSurface}`}
          >
            <CreditCard size={16} />
          </button>

          {/* Overflow Menu (...) */}
          <button
            type="button"
            onClick={() => {
              setMoreMenuOpen((v) => !v);
              setBoardMenuOpen(false);
            }}
            aria-label="More studio actions"
            title="More actions"
            className={`min-w-[42px] min-h-[42px] sm:min-w-[44px] sm:min-h-[44px] rounded-full flex items-center justify-center focus-ring ${pillSurface}`}
          >
            <MoreHorizontal size={17} />
          </button>

          {moreMenuOpen && (
            <div className={`absolute right-0 top-12 w-56 rounded-2xl p-1.5 z-50 space-y-1 max-h-[calc(100dvh-96px)] overflow-y-auto overscroll-contain studio-scroll ${pillSurface}`}>
              <button type="button" onClick={() => { onSave?.(); setSavedFlash(true); window.setTimeout(() => setSavedFlash(false), 1400); }} className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring">
                {savedFlash ? <Check size={15} /> : <SaveIcon size={15} />} {savedFlash ? 'Saved' : 'Save'}
              </button>
              {saveAsOpen ? (
                <div className="flex items-center gap-1.5 px-2 min-h-[42px]">
                  <input
                    autoFocus
                    value={saveAsName}
                    onChange={(e) => setSaveAsName(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { onSaveAs?.(saveAsName.trim() || `${artboard.name} copy`); setSaveAsOpen(false); setMoreMenuOpen(false); } }}
                    placeholder="Copy name"
                    className="min-w-0 flex-1 rounded-lg border border-line bg-surface/70 px-2 py-1.5 text-xs text-ink "
                  />
                  <button type="button" aria-label="Save copy" onClick={() => { onSaveAs?.(saveAsName.trim() || `${artboard.name} copy`); setSaveAsOpen(false); setMoreMenuOpen(false); }} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-surface-2 focus-ring"><Check size={15} /></button>
                  <button type="button" aria-label="Cancel" onClick={() => setSaveAsOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-surface-2 focus-ring"><X size={15} /></button>
                </div>
              ) : (
                <button type="button" onClick={() => { setSaveAsName(`${artboard.name} copy`); setSaveAsOpen(true); }} className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring">
                  <FilePlus2 size={15} /> Save as…
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onZoomFit();
                  setMoreMenuOpen(false);
                }}
                className="w-full min-h-[42px] px-3 rounded-xl text-left text-xs font-semibold flex items-center justify-between hover:bg-surface-2 focus-ring"
              >
                <span className="flex items-center gap-2.5">
                  <Maximize2 size={15} /> Fit Board
                </span>
                <span className="font-mono-tabular opacity-70">{Math.round(zoom * 100)}%</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onCycleGrid();
                  setMoreMenuOpen(false);
                }}
                className="w-full min-h-[42px] px-3 rounded-xl text-left text-xs font-semibold flex items-center justify-between hover:bg-surface-2 focus-ring"
              >
                <span className="flex items-center gap-2.5">
                  <Grid3X3 size={15} /> Grid Mode
                </span>
                <span className="font-mono-tabular opacity-70 capitalize">{gridMode}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleFocusMode?.();
                  setMoreMenuOpen(false);
                }}
                className="w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring"
              >
                {focusMode ? <Eye size={15} /> : <EyeOff size={15} />} {focusMode ? 'Show UI' : 'Focus mode'}
              </button>
              <div className="my-1 border-t border-line " />
              <button
                type="button"
                onClick={() => {
                  onOpenSheet('layers');
                  setMoreMenuOpen(false);
                }}
                className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring"
              >
                <Layers size={15} /> Layers
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenSheet('motion');
                  setMoreMenuOpen(false);
                }}
                className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring"
              >
                <Flame size={15} /> Motion &amp; Export
              </button>
              <button
                type="button"
                onClick={() => {
                  onExportPoster?.();
                  setMoreMenuOpen(false);
                }}
                className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring"
              >
                <Download size={15} /> Export poster
              </button>
              <button
                type="button"
                onClick={() => {
                  onExportSvg?.();
                  setMoreMenuOpen(false);
                }}
                className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring"
              >
                <FileCode size={15} /> Export SVG
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveFile?.();
                  setMoreMenuOpen(false);
                }}
                className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring"
              >
                <Download size={15} /> Save board file
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenFile?.();
                  setMoreMenuOpen(false);
                }}
                className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring"
              >
                <Upload size={15} /> Open board file
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenWheelSettings?.();
                  setMoreMenuOpen(false);
                }}
                className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring"
              >
                <Settings2 size={15} /> Wheel settings
              </button>
              <button
                type="button"
                onClick={() => {
                  setMoreMenuOpen(false);
                  navigate('/selftest');
                }}
                className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring"
              >
                <Bug size={15} /> Self-test
              </button>
              {(onSignIn || user) && (
                <>
                  <div className="my-1 border-t border-line " />
                  <button
                    type="button"
                    onClick={() => {
                      if (user && user.isGoogle) onSignOut?.();
                      else onSignIn?.();
                      setMoreMenuOpen(false);
                    }}
                    className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-surface-2 focus-ring"
                  >
                {user && user.isGoogle ? (
                  <>
                    <span
                      style={{
                        display: 'inline-flex',
                        width: 18,
                        height: 18,
                        borderRadius: '50%',
                        background: '#4285F4',
                        color: '#fff',
                        fontWeight: 700,
                        fontSize: 10,
                        alignItems: 'center',
                        justifyContent: 'center',
                        flex: 'none',
                      }}
                    >
                      {user.name.charAt(0).toUpperCase()}
                    </span>
                    {user.name}
                  </>
                ) : (
                  <>
                    <span
                      style={{
                        display: 'inline-flex',
                        width: 18,
                        height: 18,
                        borderRadius: 4,
                        background: '#fff',
                        color: '#4285F4',
                        fontWeight: 700,
                        fontSize: 11,
                        alignItems: 'center',
                        justifyContent: 'center',
                        flex: 'none',
                      }}
                    >
                      G
                    </span>
                    Sign in with Google
                  </>
                )}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
