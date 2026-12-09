# Third-party notices for vendored components

`src/vendor` holds source copied from public component projects. Each project
keeps its own licence. This file records the origin and the terms. File counts
are from 2026-12-09.

## beUI

- Files: 270 under `src/vendor/beui`.
- Origin: https://beui.dev, source at https://github.com/starc007/ui-components
- Licence: MIT. The package and repository state MIT.
- Use here: the editor renders these components and ships their source as part
  of the Motion Lab codebase.

## blocks.so

- Files: 25 under `src/vendor/blocksso`.
- Origin: https://blocks.so, source at https://github.com/ephraimduncan/blocks
- Licence: MIT. Copyright (c) 2025 Ephraim Duncan. The upstream `LICENSE.md`
  holds the full text.
- Use here: the same as beUI.

## React Bits

- Files: 12 under `src/vendor/reactbits` (`aeroshards`, `fallingtext`,
  `flexcarousel`, `folderfloat`, `foldtext`, `magnetlines`, `masonry`,
  `morphslider`, `pixelswap`, `scrollvelocity`, `shapewaves`, `tearticket`).
- Origin: https://reactbits.dev, source at
  https://github.com/DavidHDev/react-bits
- Licence: MIT + Commons Clause License Condition v1.0. Copyright (c) 2026
  David Haz. The upstream `LICENSE.md` holds the full text.
- Extra condition: you may use the components in an app, site or product,
  including a paid one. You may not sell, sublicense or redistribute the
  components themselves, alone, in a bundle, or as a port. This project uses
  them inside its own product, which the licence allows.
- The paid React Bits Pro library is not part of this tree.

## MIT text (beUI and blocks.so)

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Pro check

`find src/vendor -type d -iname "*pro*"` returns only
`beui/components/charts/volume-profile`, which is a free chart. A search for
`beui-pro`, `react-bits-pro`, "beUI Pro" and "React Bits Pro" finds no file.
No paid component is vendored here.
