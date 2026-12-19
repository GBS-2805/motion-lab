/** Bad #board= payloads must fall back to the same boot as a normal visit. */
import { readFileSync } from 'node:fs';
import { decodeBoard, encodeBoard } from '../src/ink/services/boardLink.ts';

const normal = {
  artboard: { id: 'default', name: 'My first board' },
  artboards: [{ id: 'default' }],
  nodes: [{ id: 'seed' }],
  tokens: { primary: '#F59E0B' },
};
const boot = (hash: string) => decodeBoard(hash) ?? normal;

let failures = 0;
const ok = (name: string, pass: boolean, detail = '') => {
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!pass) failures += 1;
};

const b64 = (s: string) => Buffer.from(s).toString('base64url');
const cases: Array<[string, string]> = [
  ['no hash', ''],
  ['empty value', '#board='],
  ['bad base64', '#board=!!!!'],
  ['bad percent escape', '#board=%ZZ'],
  ['base64 of "hello"', `#board=${b64('hello')}`],
  ['JSON null', `#board=${encodeBoard(null)}`],
  ['JSON array', `#board=${encodeBoard([1, 2])}`],
  ['JSON number', `#board=${encodeBoard(123)}`],
  ['JSON string', `#board=${encodeBoard('hi')}`],
  ['truncated JSON', `#board=${b64('{"nodes":[')}`],
  ['empty object', `#board=${encodeBoard({})}`],
];

for (const [name, hash] of cases) {
  const decoded = decodeBoard(hash);
  ok(name, decoded === null && boot(hash) === normal, decoded === null ? 'null → normal boot' : `decoded ${JSON.stringify(decoded)}`);
}

const validHash = `#board=${encodeBoard(normal)}`;
const validBoot = boot(validHash);
ok('valid board still decodes and boots', JSON.stringify(decodeBoard(validHash)) === JSON.stringify(normal) && JSON.stringify(validBoot) === JSON.stringify(normal), 'round trip');

const app = readFileSync(new URL('../src/ink/App.tsx', import.meta.url), 'utf8');
ok('boot line falls back to the local snapshot', /const shared = .*decodeBoard\(location\.hash\)[\s\S]{0,200}shared \?\? boardCloud\.localSnapshot/.test(app));
ok('home is the first screen on a normal visit', /useState<'boards' \| 'canvas'>\(\(\) => \{[\s\S]{0,200}nav: 'boards' \| 'canvas' = 'boards'/.test(app));

console.log(failures === 0 ? 'RESULT PASS' : `RESULT FAIL (${failures})`);
process.exit(failures === 0 ? 0 : 1);
