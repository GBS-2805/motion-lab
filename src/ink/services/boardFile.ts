/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Board file: the board as one portable JSON file.
 *
 * This is the backup path while cloud sync is off. A board file carries the
 * whole snapshot (nodes, artboards, tokens, motion) inside a small envelope so
 * a reader can tell a Motion Lab board from any other JSON before it touches
 * the current board. Nothing here imports the studio, so the self-test page can
 * round-trip a file without booting the editor.
 */
import type { BoardSnapshot } from './boardCloud';

export const BOARD_FILE_FORMAT = 'motion-lab-board';
export const BOARD_FILE_VERSION = 1;
/** A board with heavy inline sources is big; 60 MB of text is far past sane. */
export const BOARD_FILE_MAX_CHARS = 60 * 1024 * 1024;

export interface BoardFileEnvelope {
  format: typeof BOARD_FILE_FORMAT;
  version: number;
  savedAt: number;
  name: string;
  board: BoardSnapshot;
}

export interface ParsedBoardFile {
  name: string;
  savedAt: number;
  board: BoardSnapshot;
}

/** Builds the envelope. Pure: no DOM, no clock unless you pass one. */
export function buildBoardEnvelope(
  board: BoardSnapshot,
  name: string,
  savedAt: number = Date.now(),
): BoardFileEnvelope {
  return {
    format: BOARD_FILE_FORMAT,
    version: BOARD_FILE_VERSION,
    savedAt,
    name: (name || 'Board').slice(0, 80),
    board,
  };
}

/** Turns a board into the text that gets written to disk. */
export function serializeBoardFile(board: BoardSnapshot, name: string): string {
  return JSON.stringify(buildBoardEnvelope(board, name));
}

/**
 * Reads board text. Every failure throws a sentence a person can act on;
 * the caller shows it as-is.
 */
export function parseBoardEnvelope(text: string): ParsedBoardFile {
  if (!text || !text.trim()) throw new Error('That file is empty.');
  if (text.length > BOARD_FILE_MAX_CHARS) throw new Error('That file is too large for a board file.');

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  if (!raw || typeof raw !== 'object') throw new Error('That file does not hold a board.');

  const env = raw as Partial<BoardFileEnvelope>;
  if (env.format !== BOARD_FILE_FORMAT) {
    throw new Error('That is not a Motion Lab board file.');
  }
  if (typeof env.version === 'number' && env.version > BOARD_FILE_VERSION) {
    throw new Error('That board file comes from a newer version of Motion Lab.');
  }
  const board = env.board;
  if (!board || typeof board !== 'object' || Array.isArray(board)) {
    throw new Error('That board file has no board data.');
  }
  const nodes = (board as BoardSnapshot).nodes;
  if (nodes !== undefined && !Array.isArray(nodes)) {
    throw new Error('That board file has damaged layers.');
  }
  const artboards = (board as { artboards?: unknown }).artboards;
  if (artboards !== undefined && !Array.isArray(artboards)) {
    throw new Error('That board file has damaged artboards.');
  }

  return {
    name: typeof env.name === 'string' && env.name.trim() ? env.name.trim() : 'Board',
    savedAt: typeof env.savedAt === 'number' ? env.savedAt : Date.now(),
    board: board as BoardSnapshot,
  };
}

/** A file-system-safe name: no slashes, no quotes, no trailing dots. */
export function boardFileName(name: string): string {
  const base = (name || 'board')
    .replace(/[^\w\-. ]+/g, '')
    .replace(/\s+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 60) || 'board';
  return `${base}.motionlab.json`;
}

/**
 * Saves the board to the device. Returns the file name so the caller can say
 * what was written. Never throws for a missing snapshot; it just writes.
 */
export function downloadBoardFile(board: BoardSnapshot, name: string): string {
  const fileName = boardFileName(name);
  const blob = new Blob([serializeBoardFile(board, name)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return fileName;
}
