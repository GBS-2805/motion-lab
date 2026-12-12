/**
 * Bundled by jsDelivr using Rollup v4.62.2 and esbuild v0.28.1.
 * Original file: /npm/@hugeicons/react@1.1.10/dist/esm/index.js
 *
 * Do NOT use SRI with dynamically generated files! More information: https://www.jsdelivr.com/using-sri-with-dynamic-files
 */
import{forwardRef as x,createElement as p}from"./react-named.js";const B={xmlns:"http://www.w3.org/2000/svg",width:24,height:24,viewBox:"0 0 24 24",fill:"none"},h=x(({color:t="currentColor",size:c=24,strokeWidth:o,absoluteStrokeWidth:l=!1,className:y="",altIcon:u,showAlt:g=!1,icon:w,primaryColor:i,secondaryColor:s,disableSecondaryOpacity:m=!1,...k},v)=>{const r=o!==void 0?l?Number(o)*24/Number(c):o:void 0,f=r!==void 0?{strokeWidth:r,stroke:"currentColor"}:{},O={ref:v,...B,width:c,height:c,color:i||t,className:y,...f,...k},P=[...g&&u?u:w].sort(([,d],[,e])=>{const n=d.opacity!==void 0;return e.opacity!==void 0?1:n?-1:0}).map(([d,e])=>{const n=e.opacity!==void 0,a=n&&!m?e.opacity:void 0,b=s?{...e.stroke!==void 0?{stroke:n?s:i||t}:{fill:n?s:i||t}}:{};return p(d,{...e,...f,...b,opacity:a,key:e.key})});return p("svg",O,P)});h.displayName="HugeiconsIcon";export{h as HugeiconsIcon};
//# sourceMappingURL=/sm/9599ace79a5d2f8ca54a56ba150631b1749ff45d258fc50fe3b28ba0c9ab20d9.map