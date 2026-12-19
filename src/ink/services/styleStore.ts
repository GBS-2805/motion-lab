import type { DesignTokens } from '../types';

export interface StyleSet {
  id: string;
  name: string;
  tokens: DesignTokens;
  savedAt: number;
}

const KEY = 'ink-style-sets-v1';

export function loadStyleSets(): StyleSet[] {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((s) => s && typeof s.id === 'string' && typeof s.name === 'string' && s.tokens && typeof s.tokens === 'object');
  } catch {
    return [];
  }
}

function persist(sets: StyleSet[]): StyleSet[] {
  try {
    localStorage.setItem(KEY, JSON.stringify(sets));
  } catch {
    /* ignore quota */
  }
  return sets;
}

/** Save the board's current tokens as a named set. Same name replaces that set. */
export function saveStyleSet(name: string, tokens: DesignTokens): StyleSet[] {
  const clean = name.trim() || tokens.name;
  const existing = loadStyleSets();
  const set: StyleSet = { id: `set-${Date.now()}`, name: clean, tokens: JSON.parse(JSON.stringify(tokens)), savedAt: Date.now() };
  const next = [set, ...existing.filter((s) => s.name.toLowerCase() !== clean.toLowerCase())];
  return persist(next);
}

export function deleteStyleSet(id: string): StyleSet[] {
  return persist(loadStyleSets().filter((s) => s.id !== id));
}
