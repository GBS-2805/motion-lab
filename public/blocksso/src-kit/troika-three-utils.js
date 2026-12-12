/**
 * Bundled by jsDelivr using Rollup v4.62.2 and esbuild v0.28.1.
 * Original file: /npm/troika-three-utils@0.52.5/dist/troika-three-utils.esm.js
 *
 * Do NOT use SRI with dynamically generated files! More information: https://www.jsdelivr.com/using-sri-with-dynamic-files
 */
import{Matrix4 as E,ShaderLib as P,Mesh as R,CylinderGeometry as U,MeshStandardMaterial as S,Vector3 as d,Vector2 as I,ShaderChunk as N,DoubleSide as H,MeshDistanceMaterial as K,MeshDepthMaterial as L,RGBADepthPacking as j,UniformsUtils as k}from"./three.js";const w=/\bvoid\s+main\s*\(\s*\)\s*{/g;function _(t){const e=/^[ \t]*#include +<([\w\d./]+)>/gm;function r(o,n){let c=N[n];return c?_(c):o}return t.replace(e,r)}const s=[];for(let t=0;t<256;t++)s[t]=(t<16?"0":"")+t.toString(16);function G(){const t=Math.random()*4294967295|0,e=Math.random()*4294967295|0,r=Math.random()*4294967295|0,o=Math.random()*4294967295|0;return(s[t&255]+s[t>>8&255]+s[t>>16&255]+s[t>>24&255]+"-"+s[e&255]+s[e>>8&255]+"-"+s[e>>16&15|64]+s[e>>24&255]+"-"+s[r&63|128]+s[r>>8&255]+"-"+s[r>>16&255]+s[r>>24&255]+s[o&255]+s[o>>8&255]+s[o>>16&255]+s[o>>24&255]).toUpperCase()}const v=Object.assign||function(){let t=arguments[0];for(let e=1,r=arguments.length;e<r;e++){let o=arguments[e];if(o)for(let n in o)Object.prototype.hasOwnProperty.call(o,n)&&(t[n]=o[n])}return t},F=Date.now(),y=new WeakMap,A=new Map;let V=1e10;function D(t,e){const r=Z(e);let o=y.get(t);if(o||y.set(t,o=Object.create(null)),o[r])return new o[r];const n=`_onBeforeCompile${r}`,c=function(i,a){t.onBeforeCompile.call(this,i,a);const p=this.customProgramCacheKey()+"|"+i.vertexShader+"|"+i.fragmentShader;let m=A[p];if(!m){const M=J(this,i,e,r);m=A[p]=M}i.vertexShader=m.vertexShader,i.fragmentShader=m.fragmentShader,v(i.uniforms,this.uniforms),e.timeUniform&&(i.uniforms[e.timeUniform]={get value(){return Date.now()-F}}),this[n]&&this[n](i)},l=function(){return f(e.chained?t:t.clone())},f=function(i){const a=Object.create(i,h);return Object.defineProperty(a,"baseMaterial",{value:t}),Object.defineProperty(a,"id",{value:V++}),a.uuid=G(),a.uniforms=v({},i.uniforms,e.uniforms),a.defines=v({},i.defines,e.defines),a.defines[`TROIKA_DERIVED_MATERIAL_${r}`]="",a.extensions=v({},i.extensions,e.extensions),a._listeners=void 0,a},h={constructor:{value:l},isDerivedMaterial:{value:!0},type:{get:()=>t.type,set:i=>{t.type=i}},isDerivedFrom:{writable:!0,configurable:!0,value:function(i){const a=this.baseMaterial;return i===a||a.isDerivedMaterial&&a.isDerivedFrom(i)||!1}},customProgramCacheKey:{writable:!0,configurable:!0,value:function(){return t.customProgramCacheKey()+"|"+r}},onBeforeCompile:{get(){return c},set(i){this[n]=i}},copy:{writable:!0,configurable:!0,value:function(i){return t.copy.call(this,i),!t.isShaderMaterial&&!t.isDerivedMaterial&&(v(this.extensions,i.extensions),v(this.defines,i.defines),v(this.uniforms,k.clone(i.uniforms))),this}},clone:{writable:!0,configurable:!0,value:function(){const i=new t.constructor;return f(i).copy(this)}},getDepthMaterial:{writable:!0,configurable:!0,value:function(){let i=this._depthMaterial;return i||(i=this._depthMaterial=D(t.isDerivedMaterial?t.getDepthMaterial():new L({depthPacking:j}),e),i.defines.IS_DEPTH_MATERIAL="",i.uniforms=this.uniforms),i}},getDistanceMaterial:{writable:!0,configurable:!0,value:function(){let i=this._distanceMaterial;return i||(i=this._distanceMaterial=D(t.isDerivedMaterial?t.getDistanceMaterial():new K,e),i.defines.IS_DISTANCE_MATERIAL="",i.uniforms=this.uniforms),i}},dispose:{writable:!0,configurable:!0,value(){const{_depthMaterial:i,_distanceMaterial:a}=this;i&&i.dispose(),a&&a.dispose(),t.dispose.call(this)}}};return o[r]=l,new l}function J(t,{vertexShader:e,fragmentShader:r},o,n){let{vertexDefs:c,vertexMainIntro:l,vertexMainOutro:f,vertexTransform:h,fragmentDefs:i,fragmentMainIntro:a,fragmentMainOutro:p,fragmentColorTransform:m,customRewriter:M,timeUniform:b}=o;if(c=c||"",l=l||"",f=f||"",i=i||"",a=a||"",p=p||"",(h||M)&&(e=_(e)),(m||M)&&(r=r.replace(/^[ \t]*#include <((?:tonemapping|encodings|colorspace|fog|premultiplied_alpha|dithering)_fragment)>/gm,`
//!BEGIN_POST_CHUNK $1
$&
//!END_POST_CHUNK
`),r=_(r)),M){let u=M({vertexShader:e,fragmentShader:r});e=u.vertexShader,r=u.fragmentShader}if(m){let u=[];r=r.replace(/^\/\/!BEGIN_POST_CHUNK[^]+?^\/\/!END_POST_CHUNK/gm,g=>(u.push(g),"")),p=`${m}
${u.join(`
`)}
${p}`}if(b){const u=`
uniform float ${b};
`;c=u+c,i=u+i}return h&&(e=`vec3 troika_position_${n};
vec3 troika_normal_${n};
vec2 troika_uv_${n};
${e}
`,c=`${c}
void troikaVertexTransform${n}() {
  vec3 position = troika_position_${n};
  vec3 normal = troika_normal_${n};
  vec2 uv = troika_uv_${n};
  ${h}
  troika_position_${n} = position;
  troika_normal_${n} = normal;
  troika_uv_${n} = uv;
}
`,l=`
troika_position_${n} = vec3(position);
troika_normal_${n} = vec3(normal);
troika_uv_${n} = vec2(uv);
troikaVertexTransform${n}();
${l}
`,e=e.replace(/\b(position|normal|uv)\b/g,(u,g,C,O)=>/\battribute\s+vec[23]\s+$/.test(O.substr(0,C))?g:`troika_${g}_${n}`),t.map&&t.map.channel>0||(e=e.replace(/\bMAP_UV\b/g,`troika_uv_${n}`))),e=B(e,n,c,l,f),r=B(r,n,i,a,p),{vertexShader:e,fragmentShader:r}}function B(t,e,r,o,n){return(o||n||r)&&(t=t.replace(w,`
${r}
void troikaOrigMain${e}() {`),t+=`
void main() {
  ${o}
  troikaOrigMain${e}();
  ${n}
}`),t}function W(t,e){return t==="uniforms"?void 0:typeof e=="function"?e.toString():e}let Y=0;const T=new Map;function Z(t){const e=JSON.stringify(t,W);let r=T.get(e);return r==null&&T.set(e,r=++Y),r}const q={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distanceRGBA",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function Q(t){let e=q[t.type];return e?P[e]:t}function X(t){let e=/\buniform\s+(int|float|vec[234]|mat[34])\s+([A-Za-z_][\w]*)/g,r=Object.create(null),o;for(;(o=e.exec(t))!==null;)r[o[2]]=o[1];return r}function ee(t,e=new E){return typeof e.invert=="function"?e.copy(t).invert():e.getInverse(t),e}const te=`
uniform vec3 pointA;
uniform vec3 controlA;
uniform vec3 controlB;
uniform vec3 pointB;
uniform float radius;
varying float bezierT;

vec3 cubicBezier(vec3 p1, vec3 c1, vec3 c2, vec3 p2, float t) {
  float t2 = 1.0 - t;
  float b0 = t2 * t2 * t2;
  float b1 = 3.0 * t * t2 * t2;
  float b2 = 3.0 * t * t * t2;
  float b3 = t * t * t;
  return b0 * p1 + b1 * c1 + b2 * c2 + b3 * p2;
}

vec3 cubicBezierDerivative(vec3 p1, vec3 c1, vec3 c2, vec3 p2, float t) {
  float t2 = 1.0 - t;
  return -3.0 * p1 * t2 * t2 +
    c1 * (3.0 * t2 * t2 - 6.0 * t2 * t) +
    c2 * (6.0 * t2 * t - 3.0 * t * t) +
    3.0 * p2 * t * t;
}
`,ie=`
float t = position.y;
bezierT = t;
vec3 bezierCenterPos = cubicBezier(pointA, controlA, controlB, pointB, t);
vec3 bezierDir = normalize(cubicBezierDerivative(pointA, controlA, controlB, pointB, t));

// Make "sideways" always perpendicular to the camera ray; this ensures that any twists
// in the cylinder occur where you won't see them: 
vec3 viewDirection = normalMatrix * vec3(0.0, 0.0, 1.0);
if (bezierDir == viewDirection) {
  bezierDir = normalize(cubicBezierDerivative(pointA, controlA, controlB, pointB, t == 1.0 ? t - 0.0001 : t + 0.0001));
}
vec3 sideways = normalize(cross(bezierDir, viewDirection));
vec3 upish = normalize(cross(sideways, bezierDir));

// Build a matrix for transforming this disc in the cylinder:
mat4 discTx;
discTx[0].xyz = sideways * radius;
discTx[1].xyz = bezierDir * radius;
discTx[2].xyz = upish * radius;
discTx[3].xyz = bezierCenterPos;
discTx[3][3] = 1.0;

// Apply transform, ignoring original y
position = (discTx * vec4(position.x, 0.0, position.z, 1.0)).xyz;
normal = normalize(mat3(discTx) * normal);
`,re=`
uniform vec3 dashing;
varying float bezierT;
`,ne=`
if (dashing.x + dashing.y > 0.0) {
  float dashFrac = mod(bezierT - dashing.z, dashing.x + dashing.y);
  if (dashFrac > dashing.x) {
    discard;
  }
}
`;function oe(t){return D(t,{chained:!0,uniforms:{pointA:{value:new d},controlA:{value:new d},controlB:{value:new d},pointB:{value:new d},radius:{value:.01},dashing:{value:new d}},vertexDefs:te,vertexTransform:ie,fragmentDefs:re,fragmentMainIntro:ne})}let $=null;const z=new S({color:16777215,side:H});class x extends R{static getGeometry(){return $||($=new U(1,1,1,6,64).translate(0,.5,0))}constructor(){super(x.getGeometry(),z),this.pointA=new d,this.controlA=new d,this.controlB=new d,this.pointB=new d,this.radius=.01,this.dashArray=new I,this.dashOffset=0,this.frustumCulled=!1}get material(){let e=this._derivedMaterial;const r=this._baseMaterial||this._defaultMaterial||(this._defaultMaterial=z.clone());return(!e||e.baseMaterial!==r)&&(e=this._derivedMaterial=oe(r),r.addEventListener("dispose",function o(){r.removeEventListener("dispose",o),e.dispose()})),e}set material(e){this._baseMaterial=e}get customDepthMaterial(){return this.material.getDepthMaterial()}set customDepthMaterial(e){}get customDistanceMaterial(){return this.material.getDistanceMaterial()}set customDistanceMaterial(e){}onBeforeRender(){const{uniforms:e}=this.material,{pointA:r,controlA:o,controlB:n,pointB:c,radius:l,dashArray:f,dashOffset:h}=this;e.pointA.value.copy(r),e.controlA.value.copy(o),e.controlB.value.copy(n),e.pointB.value.copy(c),e.radius.value=l,e.dashing.value.set(f.x,f.y,h||0)}raycast(){}}export{x as BezierMesh,D as createDerivedMaterial,_ as expandShaderIncludes,X as getShaderUniformTypes,Q as getShadersForMaterial,ee as invertMatrix4,w as voidMainRegExp};
//# sourceMappingURL=/sm/b63cc9328e1a18a8d5352a705c06b76900594ac6760e333bcc3630d328b599da.map