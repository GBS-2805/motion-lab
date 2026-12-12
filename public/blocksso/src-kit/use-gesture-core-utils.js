/**
 * Bundled by jsDelivr using Rollup v4.62.2 and esbuild v0.28.1.
 * Original file: /npm/@use-gesture/core@10.3.1/utils/dist/use-gesture-core-utils.esm.js
 *
 * Do NOT use SRI with dynamically generated files! More information: https://www.jsdelivr.com/using-sri-with-dynamic-files
 */
function h(u,r,f){return Math.max(r,Math.min(u,f))}function e(u,r,f){return r===0||Math.abs(r)===1/0?Math.pow(u,f*5):u*r*f/(r+f*u)}function M(u,r,f,b=.15){return b===0?h(u,r,f):u<r?-e(r-u,f-r,b)+r:u>f?+e(u-f,f-r,b)+f:u}export{M as rubberbandIfOutOfBounds};
//# sourceMappingURL=/sm/cff7870f90dc9719820889a4de48e2b49370a5ba4530e6d2aad0ccf0893409ac.map