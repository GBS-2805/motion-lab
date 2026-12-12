/**
 * Bundled by jsDelivr using Rollup v4.62.2 and esbuild v0.28.1.
 * Original file: /npm/potpack@1.0.2/index.mjs
 *
 * Do NOT use SRI with dynamically generated files! More information: https://www.jsdelivr.com/using-sri-with-dynamic-files
 */
function f(o){let s=0,l=0;for(const t of o)s+=t.w*t.h,l=Math.max(l,t.w);o.sort((t,a)=>a.h-t.h);const e=[{x:0,y:0,w:Math.max(Math.ceil(Math.sqrt(s/.95)),l),h:1/0}];let w=0,i=0;for(const t of o)for(let a=e.length-1;a>=0;a--){const h=e[a];if(!(t.w>h.w||t.h>h.h)){if(t.x=h.x,t.y=h.y,i=Math.max(i,t.y+t.h),w=Math.max(w,t.x+t.w),t.w===h.w&&t.h===h.h){const n=e.pop();a<e.length&&(e[a]=n)}else t.h===h.h?(h.x+=t.w,h.w-=t.w):t.w===h.w?(h.y+=t.h,h.h-=t.h):(e.push({x:h.x+t.w,y:h.y,w:h.w-t.w,h:t.h}),h.y+=t.h,h.h-=t.h);break}}return{w,h:i,fill:s/(w*i)||0}}export{f as default};
//# sourceMappingURL=/sm/b83cc6bf0b333ce3e4f971472138e2c1bbc03160439b9343b43944c064f2b580.map