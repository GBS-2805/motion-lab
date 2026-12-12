/**
 * Bundled by jsDelivr using Rollup v4.62.2 and esbuild v0.28.1.
 * Original file: /npm/zustand@5.0.15/esm/traditional.mjs
 *
 * Do NOT use SRI with dynamically generated files! More information: https://www.jsdelivr.com/using-sri-with-dynamic-files
 */
import u from"./react-named.js";import a from"./use-sync-external-store.js";import{createStore as l}from"./zustand-vanilla.js";const{useSyncExternalStoreWithSelector:S}=a,m=t=>t;function r(t,e=m,o){const n=S(t.subscribe,t.getState,t.getInitialState,e,o);return u.useDebugValue(n),n}const i=(t,e)=>{const o=l(t),n=(s,c=e)=>r(o,s,c);return Object.assign(n,o),n},y=((t,e)=>t?i(t,e):i);export{y as createWithEqualityFn,r as useStoreWithEqualityFn};
//# sourceMappingURL=/sm/c118545eed860372115f6803c7d942d56915a75a0fabb1ab31994024be66b0e5.map