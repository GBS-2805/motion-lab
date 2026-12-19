import type { NodeConstraints } from '../types';

export type ConstraintNode = {
  x: number; y: number; width: number; height: number; constraints?: NodeConstraints;
};

/** Reflow one layer against a new board size. Left/top keep their stride,
 *  right/bottom keep their far margin, and center stays centred. */
export function reflowNode<T extends ConstraintNode>(n: T, boardW: number, boardH: number): T {
  const c = n.constraints;
  if (!c) return n;
  let { x, y } = n;
  if (c.h === 'left') x = c.left;
  else if (c.h === 'right') x = boardW - c.right - n.width;
  else if (c.h === 'center') x = boardW / 2 - n.width / 2;
  if (c.v === 'top') y = c.top;
  else if (c.v === 'bottom') y = boardH - c.bottom - n.height;
  else if (c.v === 'center') y = boardH / 2 - n.height / 2;
  return { ...n, x, y };
}

export function reflowNodes<T extends ConstraintNode>(nodes: T[], boardW: number, boardH: number): T[] {
  return nodes.map((n) => reflowNode(n, boardW, boardH));
}
