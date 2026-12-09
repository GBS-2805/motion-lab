# Study: motion-dom spring to CSS `linear()`

Date: 2026-12-09
Status: method accepted and built in `src/ink/services/htmlExport.ts`.

## Source

- Package: `motion-dom@13.5.1`, licence MIT. It is already installed as a
  dependency of `framer-motion` and `motion`.
- Files read:
  - `node_modules/motion-dom/dist/es/animation/generators/spring.mjs`
  - `node_modules/motion-dom/dist/es/animation/waapi/utils/linear.mjs`
  - `node_modules/motion-dom/dist/index.d.ts` (`spring`, `SpringOptions`)
- The package has no `LICENSE` file inside `dist`, but its `package.json` says
  `"license": "MIT"`. The repository is `github.com/motiondivision/motion`.

## Can we mine it?

Yes. MIT allows reuse and modification when the notice travels with the code.
We do not copy the files. We take the method: the spring equation, the meaning
of stiffness, damping and mass, and the idea to turn a generator into a
`linear()` easing. The implementation below is our own, so no notice is needed
in the shipped block. The package stays a normal dependency of the editor.

## Method

A spring moves one value from 0 to 1:

```
m·x'' = −k·(x − 1) − c·x'
x(0) = 0, x'(0) = 0
```

`k` is stiffness, `c` is damping and `m` is mass. motion-dom resolves a
duration from the same physics. We do not need that duration: the exported
animation already has a duration set by the person.

1. Integrate the equation at `dt = 1/600 s` with semi-implicit Euler.
2. Stop when `|1 − x| < 0.002` and `|x'| < 0.002` for 50 ms. If it never
   settles, stop at 8 s.
3. Sample 20 points at even times across the settle window. Force the last
   point to 1.
4. Emit `linear(p0, p1, … p19)`. Points can pass 1, which keeps the overshoot.
5. The canvas plays the same `linear()` string through WAAPI. The export writes
   the same string into `animation-timing-function`. One curve, two places.

Defaults: stiffness 170, damping 16, mass 1. That is a damping ratio of about
0.61, so the piece moves past its rest point and settles with no bounce loop.

## Bar

- The CSS file has a `linear()` curve and no script.
- The curve starts at 0 and ends at 1.
- A reduced-motion block stops the animation.
- The canvas and the export use the same function, so they cannot drift.
- The CSS animation rule for a spring has no `cubic-bezier`.

The self-test checks the first, the shape and the reduced-motion rule on every
export run.

## Not taken

- motion-dom's duration and bounce argument resolver. We keep the physics
  parameters visible to the person.
- Its `generateLinearEasing` function. It works from a normalised easing; a
  spring is a generator over seconds, so sampling the settle window is simpler.
- Any motion runtime in the exported block. `linear()` runs in CSS alone.
