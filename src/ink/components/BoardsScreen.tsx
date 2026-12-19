/**
 * Phone boards list (native home mockup). Real data only: rows come from the
 * boards index, thumbs are real mini-renders, the check ring marks the open
 * board. "New board" starts a blank 1080x1080 board. The overflow menu runs
 * Rename / Share / Delete against the real board store.
 * @license SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { BoardMeta } from '../services/boardCloud';
import { inApp } from '../../lib/shell';

interface BoardsScreenProps {
  boards: BoardMeta[];
  activeId: string;
  onOpenBoard: (id: string) => void;
  onNewBoard: () => void;
  onRenameBoard: (id: string, name: string) => void;
  onShareBoard: (id: string) => void;
  onDeleteBoard: (id: string) => void;
  onToggleTheme?: () => void;
  theme: 'dark' | 'light';
  boardTheme?: string;
}

function relTime(ts: number): string {
  const now = Date.now();
  const d = new Date(ts);
  const nowD = new Date();
  const sameDay =
    d.getFullYear() === nowD.getFullYear() &&
    d.getMonth() === nowD.getMonth() &&
    d.getDate() === nowD.getDate();
  if (sameDay) {
    const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return `Modified today, ${time}`;
  }
  const days = Math.floor((now - ts) / 86400000);
  if (days < 1) return 'Modified 1 day ago';
  if (days < 30) return `Modified ${days} day${days === 1 ? '' : 's'} ago`;
  return `Modified ${d.toLocaleDateString([], { month: 'short', year: 'numeric' })}`;
}

const DotsIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="5" cy="12" r="1.5" />
    <circle cx="12" cy="12" r="1.5" />
    <circle cx="19" cy="12" r="1.5" />
  </svg>
);

const PencilIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3z" />
    <path d="M13.5 6.5l3 3" />
  </svg>
);

const ShareIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3v11" />
    <path d="M8.5 6.5L12 3l3.5 3.5" />
    <path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
  </svg>
);

const TrashIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 7h16" />
    <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    <path d="M6.5 7l1 12a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1l1-12" />
    <path d="M10 11v6" />
    <path d="M14 11v6" />
  </svg>
);

export const BoardsScreen: React.FC<BoardsScreenProps> = ({
  boards,
  activeId,
  onOpenBoard,
  onNewBoard,
  onRenameBoard,
  onShareBoard,
  onDeleteBoard,
  onToggleTheme,
  theme,
  boardTheme,
}) => {
  const sorted = [...boards].sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0));
  const dark = (boardTheme ?? theme) === 'dark';
  /* The portal sits on <body>, outside the studio token scope: carry the
     theme's own values so the home and its menu keep the right colours. */
  const fg = dark ? '#F2EEE6' : '#121211';
  const sub = dark ? '#8E8A93' : '#726E67';
  const hair = dark ? 'rgba(242,238,230,.13)' : 'rgba(18,18,17,.14)';

  /* The app shell is transformed, so a fixed child stays below the site
     header. The home owns the phone viewport: portal it and stop the page
     scrollbar beside it. */
  useEffect(() => {
    const html = document.documentElement.style.overflow;
    const body = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = html;
      document.body.style.overflow = body;
    };
  }, []);

  const [menuId, setMenuId] = useState<string | null>(null);
  const [sheet, setSheet] = useState<'menu' | 'rename' | 'confirm'>('menu');
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const menuBoard = sorted.find((b) => b.id === menuId) || null;

  useEffect(() => {
    if (sheet === 'rename' && inputRef.current) {
      inputRef.current.focus();
      const len = inputRef.current.value.length;
      inputRef.current.setSelectionRange(len, len);
    }
  }, [sheet, menuId]);

  const openMenu = (b: BoardMeta) => {
    setMenuId(b.id);
    setSheet('menu');
    setDraft(b.name);
  };
  const closeMenu = () => {
    setMenuId(null);
    setSheet('menu');
  };
  const submitRename = () => {
    if (menuId && draft.trim()) onRenameBoard(menuId, draft);
    closeMenu();
  };

  const rowBtn = {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    width: '100%',
    padding: '13px 6px',
    background: 'none',
    border: 'none',
    borderBottom: `1px solid ${hair}`,
    color: fg,
    fontSize: 16.5,
    textAlign: 'left' as const,
    cursor: 'pointer',
    fontFamily: 'inherit',
  };
  const actionBtn = {
    flex: 1,
    padding: '13px 0',
    borderRadius: 13,
    fontSize: 16,
    fontWeight: 600,
    cursor: 'pointer',
    border: 'none',
    fontFamily: 'inherit',
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className={`hb-screen ${dark ? 'hb-dark' : 'hb-light'}`}>

      <div className="hb-nav">
        <div className="hb-brand"><span className="hb-branddot" />Motion Lab</div>
        {onToggleTheme && (
          <button
            type="button"
            className="hb-theme"
            onClick={onToggleTheme}
            aria-label={`Switch to ${dark ? 'light' : 'dark'} mode`}
          >
            <svg className="hb-sun" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19" />
            </svg>
            <svg className="hb-moon" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
            </svg>
          </button>
        )}
      </div>

      <div className="hb-head">
        <h1 className="hb-h1">Boards</h1>
        <span className="hb-count">{sorted.length} BOARD{sorted.length === 1 ? '' : 'S'}</span>
      </div>

      <div className="hb-list">
        {sorted.map((b) => (
          <div className="hb-row" key={b.id}>
            <button
              type="button"
              onClick={() => onOpenBoard(b.id)}
              aria-label={`Open board ${b.name}`}
              className="hb-board"
            >
              <div className="hb-thumb">
                {b.thumb ? (
                  <img src={b.thumb} alt="" width={56} height={56} />
                ) : (
                  <span className="hb-thumbdots" />
                )}
              </div>
              <div className="hb-bt">
                <b>{b.name}</b>
                <span>{relTime(b.savedAt ?? Date.now())}</span>
                <em>{b.boards ?? 1} ARTBOARD{(b.boards ?? 1) === 1 ? '' : 'S'}</em>
              </div>
              {b.id === activeId && (
                <div className="hb-sync" aria-hidden="true">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m5 12 4.5 4.5L19 7" />
                  </svg>
                </div>
              )}
            </button>
            <button
              type="button"
              onClick={() => openMenu(b)}
              aria-label={`Board options: ${b.name}`}
              aria-haspopup="menu"
              className="hb-opts"
            >
              <DotsIcon />
            </button>
          </div>
        ))}

        <button type="button" onClick={onNewBoard} className="hb-new">
          <div className="hb-plus">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#24152E" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </div>
          <div>
            <b>New board</b>
            <span>starts a blank 1080 × 1080</span>
          </div>
        </button>
      </div>

      <div className="hb-foot">
        <div className="hb-state"><i />ALL CHANGES SAVED</div>
        <div>{sorted.length} BOARD{sorted.length === 1 ? '' : 'S'} · LOCAL</div>
      </div>
      {!inApp() && <div className="hb-home" aria-hidden="true" />}

      {menuBoard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Options for ${menuBoard.name}`}
          onClick={closeMenu}
          style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'flex-end' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ width: '100%', background: dark ? '#121216' : '#FFFFFF', borderRadius: '22px 22px 0 0', borderTop: `1px solid ${hair}`, padding: '18px 20px calc(env(safe-area-inset-bottom, 0px) + 18px)', boxShadow: '0 -18px 50px rgba(0,0,0,0.45)' }}
          >
            <div style={{ width: 44, height: 4, borderRadius: 2, background: hair, margin: '0 auto 14px' }} />
            {sheet === 'menu' && (
              <div role="menu">
                <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, letterSpacing: '0.14em', color: sub, textTransform: 'uppercase', marginBottom: 10 }}>Board</div>
                <div style={{ fontSize: 18, fontWeight: 600, color: fg, marginBottom: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{menuBoard.name}</div>
                <button type="button" role="menuitem" onClick={() => setSheet('rename')} style={{ ...rowBtn, borderBottom: `1px solid ${hair}` }}>
                  <PencilIcon />
                  <span>Rename</span>
                </button>
                <button type="button" role="menuitem" onClick={() => { onShareBoard(menuBoard.id); closeMenu(); }} style={{ ...rowBtn, borderBottom: `1px solid ${hair}` }}>
                  <ShareIcon />
                  <span>Share</span>
                </button>
                <button type="button" role="menuitem" onClick={() => setSheet('confirm')} style={{ ...rowBtn, borderBottom: 'none', color: '#F28B8B' }}>
                  <TrashIcon />
                  <span>Delete</span>
                </button>
              </div>
            )}
            {sheet === 'rename' && (
              <form onSubmit={(e) => { e.preventDefault(); submitRename(); }}>
                <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, letterSpacing: '0.14em', color: sub, textTransform: 'uppercase', marginBottom: 10 }}>Rename board</div>
                <input
                  ref={inputRef}
                  value={draft}
                  maxLength={60}
                  onChange={(e) => setDraft(e.target.value)}
                  aria-label="Board name"
                  style={{ width: '100%', boxSizing: 'border-box', fontSize: 17, padding: '12px 14px', borderRadius: 12, color: fg, background: dark ? '#0E0E13' : '#F4F4F6', border: `1px solid ${hair}`, outline: 'none', fontFamily: 'inherit', marginBottom: 14 }}
                />
                <div style={{ display: 'flex', gap: 10 }}>
                  <button type="button" onClick={closeMenu} style={{ ...actionBtn, background: 'transparent', border: `1px solid ${hair}`, color: fg }}>Cancel</button>
                  <button type="submit" style={{ ...actionBtn, background: 'var(--wheel-accent)', color: '#3B1F4A' }} disabled={!draft.trim()}>Save name</button>
                </div>
              </form>
            )}
            {sheet === 'confirm' && (
              <div>
                <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, letterSpacing: '0.14em', color: '#F28B8B', textTransform: 'uppercase', marginBottom: 10 }}>Delete board</div>
                <div style={{ fontSize: 15.5, color: fg, lineHeight: 1.45, margin: '2px 0 14px' }}>
                  Delete “{menuBoard.name}”? This can't be undone.
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button type="button" onClick={closeMenu} style={{ ...actionBtn, background: 'transparent', border: `1px solid ${hair}`, color: fg }}>Keep board</button>
                  <button
                    type="button"
                    onClick={() => { const id = menuBoard.id; closeMenu(); onDeleteBoard(id); }}
                    style={{ ...actionBtn, background: '#C9535A', color: '#FFFFFF' }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>,
    document.body
  );
};
