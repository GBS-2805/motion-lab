/**
 * blockAtoms: the shared engine that makes every block brand fully editable.
 *
 * A block stays LIVE (an iframe page for Landkit/beui/blocks.so, or an inline
 * React mount for bencho/reactbits). This engine reads the live DOM, tags the
 * meaningful elements as atoms, and applies edits (CSS overrides + text swaps)
 * back into the same DOM. Edits are stored on the scene node as atomEdits and
 * re-applied on every load, so edited blocks survive reload and cloud sync.
 *
 * @license SPDX-License-Identifier: Apache-2.0
 */

export interface BlockAtom {
  /** Stable atom id ('a0'...), assigned in DOM order; edits key off it. */
  id: string;
  /** Rect in the block's natural coordinates. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Bounding rect of the text run inside the atom, natural coords. */
  trx?: number;
  tryy?: number;
  trw?: number;
  trh?: number;
  kind: 'box' | 'text' | 'icon' | 'image';
  tag: string;
  text: string;
  bg: string;
  bgAlpha: number;
  color: string;
  radius: number;
  stroke: string;
  strokeW: number;
  fontSize: number;
  fontWeight: string;
  fontFamily: string;
  /** Line height as a multiple of the font size; letter spacing in px. */
  lineHeight?: number;
  letterSpacing?: number;
  opacity: number;
  src?: string;
  /** True when the element's own background is a gradient or image (not flat). */
  gradient?: boolean;
}

/** One saved edit for an atom: CSS overrides and/or a text replacement. */
export interface AtomEdit {
  css?: Record<string, string>;
  text?: string;
  icon?: string;
  src?: string;
  /** Fingerprint of the element this edit was made on: ids are re-assigned
   * on every collect (by area), so after a reload the same id can point at a
   * different piece. tag+original text pins the edit to the right element. */
  fp?: { tag: string; text: string; kind?: string };
  /** CSS animation for this piece, written by the exporter as keyframes. */
  motion?: import('./htmlExport').PieceMotion;
}

export type AtomEdits = Record<string, AtomEdit>;

const TEXTY = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'span', 'a', 'button', 'label', 'li', 'td', 'th', 'strong', 'em', 'small', 'code', 'blockquote', 'figcaption', 'summary', 'div']);

/**
 * Walk the block's live DOM and return its selectable atoms. Elements are
 * tagged with data-ink-atom so edits can find them again after a reload.
 * Inner-most pieces win: a candidate fully containing another kept candidate
 * is dropped, so buttons and headlines surface instead of their wrappers.
 */
export function collectBlockAtoms(win: Window, root: Element, baseHref: string, natW: number, natH: number): BlockAtom[] {
  // Stale tags from earlier collects (partial layout, different roots) would
  // otherwise misdirect saved edits: strip them so every run tags fresh.
  // Strip only inside this root: a same-document block (a catalogue block
  // mounted inline) must not wipe the tags of the block next to it.
  try {
    root.querySelectorAll('[data-ink-atom]').forEach((el) => el.removeAttribute('data-ink-atom'));
  } catch { /* ignore */ }
  const inlineKids = (el: Element) =>
    Array.prototype.every.call(el.children, (c: Element) => {
      const ccs = win.getComputedStyle(c);
      return ccs.display.startsWith('inline') || c.tagName.toLowerCase() === 'svg' || c.tagName.toLowerCase() === 'br';
    });
  /* An element fully outside a clipping scroll ancestor (overflow hidden/clip/
     auto/scroll) is not visible: drop it so a scrolled-out tab does not leave
     an empty dashed box over the empty canvas. */
  const isClippedByScrollAncestor = (el: Element, r: DOMRect): boolean => {
    let cur: Element | null = el.parentElement;
    while (cur) {
      const cs = win.getComputedStyle(cur);
      const ox = cs.overflowX;
      const oy = cs.overflowY;
      const clips = ox !== 'visible' || oy !== 'visible';
      if (clips) {
        const ar = cur.getBoundingClientRect();
        if (r.right <= ar.left + 1 || r.left >= ar.right - 1 || r.bottom <= ar.top + 1 || r.top >= ar.bottom - 1) {
          return true;
        }
        // Also drop an element whose centre falls outside the visible part
        // of a scrolling/clipping ancestor: it is not really on screen (e.g.
        // a tab scrolled out of an overflow-x-auto row).
        const cx = (r.left + r.right) / 2;
        const cy = (r.top + r.bottom) / 2;
        if (cx < ar.left || cx > ar.right || cy < ar.top || cy > ar.bottom) {
          return true;
        }
      }
      if (cur === root) break;
      cur = cur.parentElement;
    }
    return false;
  };
  /* pass 1 keeps the strict, long-standing gates. pass 2 (only when pass 1
     finds nothing, e.g. animated split-text blocks whose per-char spans are
     too small to stand alone) relaxes the page-root gate for full-bleed text
     runs and lets inline-block char wrappers count as one text atom */
  let rootCand: Element | null = null;
  const rootCands: Element[] = [];
  const scan = (relaxed: boolean) => {
    const cands: { el: Element; r: DOMRect; textRun?: boolean }[] = [];
    root.querySelectorAll('*').forEach((el) => {
      const tag = el.tagName.toLowerCase();
      const cs = win.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return;
      const r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 6) return;
      if (isClippedByScrollAncestor(el, r)) return;
      const isTextRun = (el.textContent || '').trim().length > 0 && el.childElementCount > 0 && inlineKids(el);
      if (r.width > natW * 0.98 && r.height > natH * 0.9 && !(relaxed && isTextRun)) { if (!relaxed) rootCands.push(el); return; // page root: kept as the block's own Background atom
      }
      if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'br' || tag === 'path' || tag === 'circle' || tag === 'rect' || tag === 'line' || tag === 'g') return;
      if (tag === 'button' && (el.textContent || '').trim().toLowerCase() === 'atoms') return; // the app's own badge
      const kids = el.childElementCount;
      let keep = false;
      let textRun = false;
      if (tag === 'img' || tag === 'input' || tag === 'textarea' || tag === 'select') keep = true;
      else if (tag === 'svg') keep = r.width >= 10 && r.height >= 10;
      else if (tag === 'button') keep = true; // a button is always a selectable control: its own label span must not gate it out of the collect
      else if (kids === 0) keep = (el.textContent || '').trim().length > 0 || cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || (parseFloat(cs.borderTopWidth) || 0) > 0.5;
      else if (TEXTY.has(tag)) {
        // keep containers whose children are all inline/text/svg (a styled
        // heading, pill or link) but not layout wrappers
        keep = inlineKids(el);
      } else if (relaxed && kids >= 2 && isTextRun) {
        keep = true;
        textRun = true;
      }
      if (!keep) return;
      cands.push({ el, r, textRun });
    });
    return cands;
  };
  let cands = scan(false);
  if (!cands.length) cands = scan(true);
  // inner-most wins
  const within = (big: DOMRect, small: DOMRect) => big.left <= small.left + 1 && big.top <= small.top + 1 && big.right >= small.right - 1 && big.bottom >= small.bottom - 1;
  // Buttons surface first: the button is the control the user taps and fills,
  // and a thin texty wrapper around one (button-group's fieldset>span>button)
  // must not swallow it whole. Everything else keeps the inner-most pass.
  const kept: typeof cands = [];
  for (const c of cands) { if (c.el.tagName.toLowerCase() === 'button') kept.push(c); }
  const others = cands.filter((c) => c.el.tagName.toLowerCase() !== 'button');
  /* Smallest first: the label inside a card is the piece a person means to
     edit. Largest first used to keep the wrapper and drop its labels, so a
     text edit landed on a container holding two labels and the words merged. */
  others.sort((a, b) => a.r.width * a.r.height - b.r.width * b.r.height);
  const normT = (t: string | null) => (t || '').replace(/\s+/g, ' ').trim();
  /* A button often holds its visible label twice: one text node of its own and
     one span (the tab pill measures itself with the copy). Promote that inner
     label to its own piece and demote the button to a box, so each tab label
     is edited on its own instead of through a wrapper. */
  const labelInside = (el: Element): Element | null => {
    const all = normT(el.textContent);
    if (!all) return null;
    let found: Element | null = null;
    let foundLen = 0;
    el.querySelectorAll('*').forEach((d) => {
      if (d.children.length) return;
      const own = normT(d.textContent);
      if (!own || own.length < 2) return;
      if (!all.includes(own)) return;
      if (own.length >= foundLen) {
        found = d;
        foundLen = own.length;
      }
    });
    return found;
  };
  for (const k of [...kept]) {
    const tag = k.el.tagName.toLowerCase();
    if (tag !== 'button' && tag !== 'a') continue;
    const lab = labelInside(k.el);
    if (!lab) continue;
    if (kept.some((o) => o.el === lab)) continue;
    (k as { boxOnly?: boolean }).boxOnly = true;
    kept.push({ el: lab, r: lab.getBoundingClientRect(), textRun: false });
  }
  for (const c of others) {
    if (kept.some((k) => within(k.r, c.r))) continue; // contained by a kept button
    // A link whose label is a raw text node next to an icon (for example the
    // crumb <a><svg/>Workspace</a>) is the label atom itself, so keep it even
    // when the icon inside it is kept too.
    const ownLabel = c.el.tagName.toLowerCase() === 'a' && Array.prototype.some.call(c.el.childNodes, (n: Node) => n.nodeType === 3 && (n.textContent || '').trim().length > 0);
    if (!ownLabel && TEXTY.has(c.el.tagName.toLowerCase()) && kept.some((k) => within(c.r, k.r))) continue; // wraps a kept button
    if (kept.some((k) => within(k.r, c.r))) continue;
    kept.push(c);
  }
  const atoms: BlockAtom[] = [];
  const paintedRoot = (el: Element) => {
    try {
      const cs = win.getComputedStyle(el);
      return (cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') || !!(cs.backgroundImage && cs.backgroundImage !== 'none');
    } catch { return false; }
  };
  rootCand = rootCands.find(paintedRoot) || rootCands[0] || (root.ownerDocument ? root.ownerDocument.body : null) || null;
  if (rootCand) {
    try { rootCand.setAttribute('data-ink-atom', 'bg'); } catch { /* ignore */ }
    const cs = win.getComputedStyle(rootCand);
    const r = rootCand.getBoundingClientRect();
    const bgm2 = (cs.backgroundColor || '').match(/rgba?\(([^)]+)\)/);
    let bg2 = 'transparent'; let al2 = 0;
    if (bgm2) { const p = bgm2[1].split(',').map((x: string) => parseFloat(x.trim())); al2 = p.length > 3 ? p[3] : 1; bg2 = 'rgb(' + Math.round(p[0]) + ',' + Math.round(p[1]) + ',' + Math.round(p[2]) + ')'; }
    atoms.push({
      id: 'bg', x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height),
      kind: 'box', tag: (rootCand.tagName || 'div').toLowerCase(), text: '',
      bg: bg2, bgAlpha: al2, gradient: !!(cs.backgroundImage && cs.backgroundImage !== 'none'),
      color: cs.color, radius: 0, stroke: 'transparent', strokeW: 0,
      fontSize: 0, fontWeight: '', fontFamily: '', opacity: parseFloat(cs.opacity) || 1,
    } as BlockAtom);
  }
  kept.forEach((c, i) => {
    const id = 'a' + i;
    try { c.el.setAttribute('data-ink-atom', id); } catch { /* ignore */ }
    const tag = c.el.tagName.toLowerCase();
    const cs = win.getComputedStyle(c.el);
    const bgRaw = cs.backgroundColor;
    const bgm = bgRaw.match(/rgba?\(([^)]+)\)/);
    let bg = 'transparent';
    let bgAlpha = 0;
    if (bgm) {
      const parts = bgm[1].split(',').map((s: string) => parseFloat(s.trim()));
      bgAlpha = parts.length > 3 ? parts[3] : 1;
      bg = 'rgb(' + Math.round(parts[0]) + ',' + Math.round(parts[1]) + ',' + Math.round(parts[2]) + ')';
    }
    const bgImage = cs.backgroundImage;
    const gradient = !!bgImage && bgImage !== 'none';
    const strokeW = parseFloat(cs.borderTopWidth) || 0;
    const radius = Math.min(...[cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map((v: string) => parseFloat(v) || 0));
    const rawText = (c as { boxOnly?: boolean }).boxOnly ? '' : (c.el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 140);
    // A tab draws its label twice (once in the button, once in the clipped
    // copy span). Collapse an exact doubled label to a single copy.
    const half = rawText.length / 2;
    const text = half > 0 && rawText.length % 2 === 0 && rawText.slice(0, half) === rawText.slice(half) ? rawText.slice(0, half) : rawText;
    let kind: BlockAtom['kind'] = 'box';
    let src: string | undefined;
    if (tag === 'img') {
      kind = 'image';
      const raw = c.el.getAttribute('src') || c.el.getAttribute('data-src') || '';
      try { src = raw ? new URL(raw, baseHref).href : undefined; } catch { src = raw || undefined; }
    } else if (!text) {
      const svgEl = tag === 'svg' ? c.el : (c.el.querySelector('svg') as SVGSVGElement | null);
      if (svgEl) kind = 'icon';
    } else if (TEXTY.has(tag) || tag === 'svg' || c.textRun) {
      kind = 'text';
    }
    /* The wrapper button of a promoted label is the pill, not the words. */
    if ((c as { boxOnly?: boolean }).boxOnly) kind = 'box';
    const atom: BlockAtom = {
      id,
      x: Math.round(c.r.left), y: Math.round(c.r.top), w: Math.round(c.r.width), h: Math.round(c.r.height),
      kind, tag, text,
      bg, bgAlpha, gradient,
      color: cs.color,
      radius, stroke: strokeW > 0.5 ? cs.borderTopColor : 'transparent', strokeW,
      fontSize: parseFloat(cs.fontSize) || 12, fontWeight: cs.fontWeight,
      fontFamily: (cs.fontFamily.split(',')[0] || 'sans-serif').replace(/["']/g, ''),
      lineHeight: (() => {
        const lh = parseFloat(cs.lineHeight);
        const fs = parseFloat(cs.fontSize) || 12;
        return Number.isFinite(lh) ? Math.round((lh / fs) * 100) / 100 : 1.5;
      })(),
      letterSpacing: Number.isFinite(parseFloat(cs.letterSpacing)) ? parseFloat(cs.letterSpacing) : 0,
      opacity: parseFloat(cs.opacity) || 1,
      src,
    };
    // text run rect
    let tr: DOMRect | null = null;
    c.el.querySelectorAll('*').forEach((d) => {
      if (d.childElementCount === 0 && (d.textContent || '').trim()) {
        const dr = d.getBoundingClientRect();
        tr = tr
          ? new DOMRect(Math.min(tr.left, dr.left), Math.min(tr.top, dr.top), Math.max(tr.right, dr.right) - Math.min(tr.left, dr.left), Math.max(tr.bottom, dr.bottom) - Math.min(tr.top, dr.top))
          : dr;
      }
    });
    const t = tr as DOMRect | null;
    if (t) { atom.trx = Math.round(t.left); atom.tryy = Math.round(t.top); atom.trw = Math.round(t.width); atom.trh = Math.round(t.height); }
    atoms.push(atom);
  });
  return atoms;
}

/** CSS rules for one node's edits, scoped by scopePrefix (may be empty). */
export function editsToCssRules(edits: AtomEdits | undefined, scopePrefix: string): string {
  if (!edits) return '';
  const out: string[] = [];
  for (const [id, e] of Object.entries(edits)) {
    if (!e.css) continue;
    const decls = Object.entries(e.css).map(([k, v]) => `${k}: ${v} !important;`).join(' ');
    if (decls) out.push(`${scopePrefix} [data-ink-atom="${id}"] { ${decls} }`);
  }
  return out.join('\n');
}

/** Remap saved edits onto the current collect's atom ids. Atom ids are
 * assigned per collect by element area, so late-loading fonts can shuffle
 * which element an id points at between the edit and a reload. An edit that
 * carries a fingerprint re-attaches to the element whose tag+text matches;
 * an edit whose result text is already on screen (a retry pass re-collecting
 * after the text landed) is skipped so retries cannot smear it elsewhere. */
export function remapEdits(edits: AtomEdits | undefined, atoms: BlockAtom[] | undefined): { eff: AtomEdits; skip: Set<string> } {
  if (!edits || !atoms || !atoms.length) return { eff: edits || {}, skip: new Set<string>() };
  const norm = (t: string) => (t || '').replace(/\s+/g, ' ').trim();
  const eff: AtomEdits = {};
  const skip = new Set<string>();
  for (const [id, e] of Object.entries(edits)) {
    let targetId = id;
    if (e.fp && e.fp.text) {
      const key = (a: BlockAtom) => a.tag + '|' + norm(a.text);
      const fk = e.fp.tag + '|' + norm(e.fp.text);
      const cur = atoms.find((a) => a.id === id);
      /* `e.text` is optional; copy it to a const so the checks and the
         callbacks below all read one narrowed value. */
      const nextText = e.text;
      if (!cur || key(cur) !== fk) {
        const match = atoms.find((a) => key(a) === fk)
          || atoms.find((a) => norm(a.text) === norm(e.fp!.text));
        if (match) targetId = match.id;
        else if (typeof nextText === 'string' && atoms.some((a) => norm(a.text) === norm(nextText))) {
          // The text half already landed (an earlier pass wrote it). Keep the
          // css/icon/src halves keyed to the element that now carries the
          // edited text, so a later pass cannot wipe the style tag empty and
          // un-paint the fill colors.
          const landed = (e.fp ? atoms.find((a) => a.tag === e.fp!.tag && norm(a.text) === norm(nextText)) : undefined)
            || atoms.find((a) => norm(a.text) === norm(nextText));
          if (landed && (e.css || e.icon || e.src)) eff[landed.id] = { css: e.css, icon: e.icon, src: e.src };
          skip.add(id); continue;
        }
      }
    }
    eff[targetId] = e;
  }
  return { eff, skip };
}

/** Apply text/icon/image edits directly to the live DOM. */
export function applyDirectEdits(root: Element, edits: AtomEdits | undefined, iconPaths?: Record<string, string>): void {
  if (!edits) return;
  for (const [id, e] of Object.entries(edits)) {
    const el = root.querySelector(`[data-ink-atom="${id}"]`);
    if (!el) continue;
    const iconVal = e.icon && iconPaths ? iconPaths[e.icon] : undefined;
    if (e.icon && iconVal) {
      const svg = el.tagName.toLowerCase() === 'svg' ? el : el.querySelector('svg');
      if (svg) {
        if (typeof iconVal === 'object' && (iconVal as { body?: string }).body) {
          const b = iconVal as { body: string; vb: string };
          svg.innerHTML = b.body;
          if (b.vb) svg.setAttribute('viewBox', b.vb);
        } else {
          // Catalog paths are authored in a 96x96 viewbox; the block's own svg
          // is usually lucide's 24x24, so the swap must bring the viewbox and
          // stroke weight along or the glyph draws at quarter scale (invisible).
          svg.setAttribute('viewBox', '0 0 96 96');
          svg.innerHTML = `<path d="${iconVal}" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`;
        }
      }
    }
    if (e.src && el.tagName.toLowerCase() === 'img') {
      (el as HTMLImageElement).src = e.src;
    }
    if (e.text !== undefined) {
      /* Edit the piece itself. A promoted label piece is the span; the pill
         that owns it is edited through its own piece. */
      const target = el;
      const norm = (t: string | null) => (t || '').replace(/\s+/g, ' ').trim();
      if (norm(target.textContent) !== norm(e.text)) {
        // Swap only text nodes, never structure: the atom may wrap buttons,
        // icon dots or nested spans and a textContent write would erase them.
        const walker = target.ownerDocument!.createTreeWalker(target, NodeFilter.SHOW_TEXT);
        const tns: Text[] = [];
        let tn: Node | null;
        while ((tn = walker.nextNode())) { if ((tn.nodeValue || '').trim()) tns.push(tn as Text); }
        if (tns.length) {
          /* Pin the edit to the label it was made on, not to whichever text
             node comes first: a wrapper with two labels must rename one and
             leave the other alone. */
          const want = norm(e.fp?.text ?? null);
          const hit = want ? tns.find((t) => norm(t.nodeValue) === want) : undefined;
          const chosen = hit || tns[0];
          const oldValue = norm(chosen.nodeValue);
          if (hit) {
            /* A label can be drawn twice inside one control (a copy for the
               sliding pill's width). Update every copy of THAT label, and
               leave a neighbour with a different label alone. */
            const nextText = e.text ?? '';
            tns.forEach((t) => {
              if (norm(t.nodeValue) === oldValue) t.nodeValue = nextText;
            });
          } else {
            chosen.nodeValue = e.text;
            tns.forEach((t) => {
              if (t !== chosen && norm(t.nodeValue) === oldValue) t.nodeValue = '';
            });
          }
          /* A tab draws its label twice: once in the button's own text and
             once in the span the piece points at. Keep that copy in step, or
             the visible tab keeps the old word. */
          const owner = target.closest('button, a');
          if (owner && owner !== target) {
            const nextText = e.text ?? '';
            Array.prototype.forEach.call(owner.childNodes, (n: Node) => {
              if (n.nodeType === 3 && norm(n.nodeValue) === oldValue) n.nodeValue = nextText;
            });
          }
        } else if (!target.children.length) target.textContent = e.text;
      }
    }
  }
}

/** A stable address for one element inside the block: its tag and position at
 *  every level. A text edit does not change it, so a piece keeps its id after
 *  its label is rewritten. */
export function domPath(root: Element, el: Element): string {
  const parts: string[] = [];
  let cur: Element | null = el;
  while (cur && cur !== root) {
    const parent: Element | null = cur.parentElement;
    if (!parent) break;
    const index = Array.prototype.indexOf.call(parent.children, cur) + 1;
    parts.unshift(`${cur.tagName.toLowerCase()}:${index}`);
    cur = parent;
  }
  return parts.join('>');
}

export interface PieceIdNode {
  pieceIds?: Record<string, string>;
  atomEdits?: AtomEdits;
}

/**
 * Gives every piece a stable id (p1, p2, …) instead of the collect-order id
 * (a0, a1, …). The map lives on the node, keyed by the element's path, with
 * the collected text as a second chance. An edit made today still finds its
 * piece after a reload. Pure DOM work, so the self-test can exercise it.
 */
export function assignPieceIds(
  node: PieceIdNode,
  atoms: BlockAtom[],
  root: Element,
): { atoms: BlockAtom[]; map: Record<string, string> } {
  const norm = (t: string) => (t || '').replace(/\s+/g, ' ').trim();
  const saved = node.pieceIds || {};
  const edits = node.atomEdits || {};
  const byEditText: Record<string, string> = {};
  const byFpText: Record<string, string> = {};
  for (const [pid, e] of Object.entries(edits)) {
    if (e.text) byEditText[norm(e.text)] = pid;
    if (e.fp?.text) byFpText[norm(e.fp.text)] = pid;
  }
  let seq = 0;
  for (const v of Object.values(saved)) seq = Math.max(seq, Number.parseInt(String(v).replace(/\D+/g, ''), 10) || 0);
  const used = new Set<string>();
  const map: Record<string, string> = {};
  /* A text edit changes the atom's text, so the exact text key stops matching.
     Fold the edited and original text into the current one to keep the id. */
  const loose = (text: string): string => {
    for (const [pid, t] of Object.entries(byEditText)) {
      if (!used.has(pid) && t && (text.includes(t) || t.includes(text))) return pid;
    }
    for (const [pid, t] of Object.entries(byFpText)) {
      if (!used.has(pid) && t && (text.includes(t) || t.includes(text))) return pid;
    }
    return '';
  };
  const out = atoms.map((a) => {
    if (a.id === 'bg') return a;
    const el = root.querySelector(`[data-ink-atom="${a.id}"]`);
    const text = norm(a.text);
    const textKey = `${a.tag}|${a.kind}|${text}`;
    const key = el ? domPath(root, el) || textKey : textKey;
    let pid = saved[key] || saved[textKey] || byEditText[text] || byFpText[text] || loose(text) || '';
    if (!pid || used.has(pid)) {
      do {
        seq += 1;
        pid = `p${seq}`;
      } while (used.has(pid));
    }
    used.add(pid);
    map[key] = pid;
    if (el) el.setAttribute('data-ink-atom', pid);
    return { ...a, id: pid };
  });
  return { atoms: out, map };
}
