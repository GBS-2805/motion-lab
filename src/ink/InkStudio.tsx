/*
  Spike: Ink Studio (GBS-2805/ink-studio) mounted unchanged inside Motion Lab.
  Its own screen is src/ink/App.tsx; this wrapper carries its stylesheet, which
  in the original project lived on the page entry, and the height contract the
  original index.html gave it (`html, body, #root { height: 100% }`). Motion
  Lab's root is `min-h-dvh` with no fixed height, so the studio's `h-full`
  container collapsed to 0 and clipped everything.
*/
import { App as InkStudioApp } from './App'
import './ink.css'

export function InkStudio() {
  return (
    /*
      The site bar is 56px above this, so the studio fills what is left. The
      transform makes this element the containing block for the studio's own
      `fixed` chrome (top bar, wheels, undo/redo, tester tab), which otherwise
      anchors to the viewport and slides under the site bar.
    */
    <div
      className="relative h-[calc(100dvh-56px)] w-full overflow-hidden"
      style={{ transform: 'translateZ(0)' }}
    >
      <InkStudioApp />
    </div>
  )
}
