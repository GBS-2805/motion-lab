/**
 * Bundled by jsDelivr using Rollup v4.62.2 and esbuild v0.28.1.
 * Original file: /npm/@gsap/react@2.1.2/src/index.js
 *
 * Do NOT use SRI with dynamically generated files! More information: https://www.jsdelivr.com/using-sri-with-dynamic-files
 */
import{useRef as u,useLayoutEffect as x,useEffect as A}from"./react-named.js";import h from"./gsap.js";let p=typeof document<"u"?x:A,m=e=>e&&!Array.isArray(e)&&typeof e=="object",o=[],C={},y=h;const f=(e,t=o)=>{let r=C;m(e)?(r=e,e=null,t="dependencies"in r?r.dependencies:o):m(t)&&(r=t,t="dependencies"in r?r.dependencies:o),e&&typeof e!="function"&&console.warn("First parameter must be a function or config object");const{scope:s,revertOnUpdate:d}=r,i=u(!1),n=u(y.context(()=>{},s)),g=u(a=>n.current.add(null,a)),c=t&&t.length&&!d;return c&&p(()=>(i.current=!0,()=>n.current.revert()),o),p(()=>{if(e&&n.current.add(e,s),!c||!i.current)return()=>n.current.revert()},t),{context:n.current,contextSafe:g.current}};f.register=e=>{y=e},f.headless=!0;export{f as useGSAP};
//# sourceMappingURL=/sm/1d8e9f1ab2c458139d7d5b616ac93d77231c09159904551cc8dd6e51ecba5b09.map