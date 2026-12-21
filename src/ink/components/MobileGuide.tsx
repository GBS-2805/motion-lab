/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * First-run phone guide. One card, three steps, exact copy from design D8.
 * It is portalled above all chrome and marks the guide done on Skip, Start,
 * or Escape (handled by the App's onDone callback).
 */
import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const STEPS: { title: string; body: string }[] = [
  { title: 'Change the frame', body: 'Tap the title or Frame chip to pick a device frame.' },
  { title: 'One-thumb bar', body: 'Undo, Redo, Fit, Layers and Frame sit at the bottom.' },
  { title: 'Move the board', body: 'Drag empty canvas to pan. Double-tap to fit.' },
];

export const MobileGuide: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const [step, setStep] = useState(0);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const bodyId = useId();
  const current = STEPS[step];
  const last = step === STEPS.length - 1;

  useEffect(() => {
    primaryRef.current?.focus();
  }, [step]);

  useEffect(() => {
    const appRoot = document.getElementById('root');
    if (!appRoot) return undefined;
    const wasInert = appRoot.hasAttribute('inert');
    appRoot.setAttribute('inert', '');
    return () => {
      if (!wasInert) appRoot.removeAttribute('inert');
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onDone();
        return;
      }
      if (e.key === 'Tab') {
        const dialog = dialogRef.current;
        if (!dialog) return;
        const focusable = Array.from(
          dialog.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
        ).filter((el) => el.offsetParent !== null);
        if (focusable.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (e.shiftKey) {
          if (active === first || !dialog.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (active === last || !dialog.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onDone]);

  const next = () => {
    if (last) onDone();
    else setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  return createPortal(
    <div
      data-testid="mobile-guide"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        className="w-full max-w-[340px] rounded-3xl border border-line bg-surface p-5 text-ink shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] font-mono-tabular font-semibold uppercase tracking-[0.16em] text-ink-dim">
            Quick tour
          </span>
          <span data-testid="guide-step" className="text-[11px] font-semibold text-ink-dim">
            Step {step + 1} of {STEPS.length}
          </span>
        </div>
        <div data-testid="guide-progress" aria-hidden="true" className="mt-3 flex items-center gap-1.5">
          {STEPS.map((_, index) => (
            <span
              key={index}
              className={`h-1.5 flex-1 rounded-full ${index <= step ? 'bg-[var(--wheel-accent)]' : 'bg-surface-3'}`}
            />
          ))}
        </div>
        <h2 id={titleId} data-testid="guide-title" className="mt-4 text-xl font-bold leading-tight text-ink">
          {current.title}
        </h2>
        <p id={bodyId} data-testid="guide-body" className="mt-2 min-h-[48px] text-sm leading-relaxed text-ink-2">
          {current.body}
        </p>
        <div className="mt-5 flex items-center justify-between gap-2">
          <button
            type="button"
            data-testid="guide-skip"
            onClick={onDone}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-ink hover:bg-surface-2 focus-ring"
          >
            Skip
          </button>
          <button
            ref={primaryRef}
            type="button"
            data-testid="guide-next"
            onClick={next}
            className="min-h-[44px] min-w-[96px] rounded-xl bg-[var(--wheel-accent)] px-5 text-sm font-bold text-[#18181B] hover:opacity-95 focus-ring"
          >
            {last ? 'Start' : 'Next'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
