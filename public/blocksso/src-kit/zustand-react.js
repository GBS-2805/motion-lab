/**
 * Bundled by jsDelivr using Rollup v4.62.2 and esbuild v0.28.1.
 * Original file: /npm/zustand@5.0.15/esm/react.mjs
 *
 * Do NOT use SRI with dynamically generated files! More information: https://www.jsdelivr.com/using-sri-with-dynamic-files
 */
import o from"./react-named.js";import{createStore as u}from"./zustand-vanilla.js";const a=t=>t;function r(t,e=a){const n=o.useSyncExternalStore(t.subscribe,o.useCallback(()=>e(t.getState()),[t,e]),o.useCallback(()=>e(t.getInitialState()),[t,e]));return o.useDebugValue(n),n}const s=t=>{const e=u(t),n=c=>r(e,c);return Object.assign(n,e),n},i=(t=>t?s(t):s);export{i as create,r as useStore};
//# sourceMappingURL=/sm/3e08b1e219696b445949a417a3055fd036ead28d606c9088daa84a494490546c.map