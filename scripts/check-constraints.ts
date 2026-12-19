import assert from 'node:assert/strict';
import { reflowNodes } from '../src/ink/services/constraints.ts';
import type { SceneNode } from '../src/ink/types.ts';

const layer = (id: string, x: number, y: number, constraints?: SceneNode['constraints']): SceneNode => ({ id, name: id, kind: 'rect', x, y, width: 100, height: 50, rotation: 0, opacity: 1, visible: true, locked: false, effects: [], constraints } as SceneNode);
const base = { h: 'left' as const, v: 'fixed' as const, left: 40, right: 250, top: 100, bottom: 550 };
const nodes = [
  layer('pinned-left', 40, 100, base),
  layer('pinned-bottom', 150, 550, { ...base, h: 'fixed', v: 'bottom', left: 150, right: 140, top: 550, bottom: 100 }),
  layer('unpinned', 200, 300),
];
const next = reflowNodes(nodes, 390, 800);
console.log('before:', nodes.map((n) => `${n.id}@${n.x},${n.y}`).join(' '));
console.log('after :', next.map((n) => `${n.id}@${n.x},${n.y}`).join(' '));
assert.equal(next[0].x, 40, 'left pin keeps its left stride');
assert.equal(next[1].y, 800 - 100 - 50, 'bottom pin keeps its bottom margin');
assert.equal(next[2].x, 200, 'unpinned x unchanged');
assert.equal(next[2].y, 300, 'unpinned y unchanged');
const round = JSON.parse(JSON.stringify(next)) as SceneNode[];
assert.deepEqual(round.map((n) => n.constraints), nodes.map((n) => n.constraints));
console.log('serialize: 3/3 constraint sets identical after JSON round trip');
console.log('PASS: left stride, bottom margin, unpinned still, constraints persist');
