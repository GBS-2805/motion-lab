/**
 * Bundled by jsDelivr using Rollup v4.62.2 and esbuild v0.28.1.
 * Original file: /npm/zustand@5.0.15/esm/vanilla.mjs
 *
 * Do NOT use SRI with dynamically generated files! More information: https://www.jsdelivr.com/using-sri-with-dynamic-files
 */
const S=s=>{let t;const o=new Set,c=(e,r)=>{const n=typeof e=="function"?e(t):e;if(!Object.is(n,t)){const b=t;t=r??(typeof n!="object"||n===null)?n:Object.assign({},t,n),o.forEach(l=>l(t,b))}},i=()=>t,a={setState:c,getState:i,getInitialState:()=>u,subscribe:e=>(o.add(e),()=>o.delete(e))},u=t=s(c,i,a);return a},f=(s=>s?S(s):S);export{f as createStore};
//# sourceMappingURL=/sm/3389ffdbe5012b73d8cbb0c87f2500fab01bcd6687c6c1ea8f672c52d0df2021.map