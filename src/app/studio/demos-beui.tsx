import { lazy, type ComponentType } from 'react'

/*
  Demos for the beUI blocks that draw nothing without a caller's content: an
  alert with a message, a select with options, a sidebar with folders. Each one
  is the block's own documented usage, so the catalogue card shows the installed
  component at work instead of an empty surface.
*/

/*
  A whole-app block (a sidebar, a chat workspace, a card deck) is documented as a
  full page. On a phone card it gets its own bounded viewport: the block lays out
  at its real size and the frame scrolls, instead of the card growing to a page.
*/
function framed(Demo: ComponentType) {
  return function FramedDemo() {
    return (
      <div className="relative min-h-[360px] w-full overflow-auto overscroll-contain rounded-[10px] ring-1 ring-[var(--border)] [&_p]:break-words">
        <Demo />
      </div>
    )
  }
}

export const BEUI_USAGE_DEMOS: Record<string, ComponentType> = {
  'beui-adaptive-stepper': lazy(() => import('./beui-demos/beui-adaptive-stepper')),
  'beui-ai-sidebar': framed(lazy(() => import('./beui-demos/beui-ai-sidebar'))),
  'beui-alert': lazy(() => import('./beui-demos/beui-alert')),
  'beui-animated-number': lazy(() => import('./beui-demos/beui-animated-number')),
  'beui-animated-sidebar': framed(lazy(() => import('./beui-demos/beui-animated-sidebar'))),
  'beui-aspect-ratio': lazy(() => import('./beui-demos/beui-aspect-ratio')),
  'beui-bottom-sheet': lazy(() => import('./beui-demos/beui-bottom-sheet')),
  'beui-breadcrumb': lazy(() => import('./beui-demos/beui-breadcrumb')),
  'beui-button-magnetic': lazy(() => import('./beui-demos/beui-button-magnetic')),
  'beui-button-metallic': lazy(() => import('./beui-demos/beui-button-metallic')),
  'beui-button-stateful': lazy(() => import('./beui-demos/beui-button-stateful')),
  'beui-card': framed(lazy(() => import('./beui-demos/beui-card'))),
  'beui-center-morph-modal': lazy(() => import('./beui-demos/beui-center-morph-modal')),
  'beui-chat-app': framed(lazy(() => import('./beui-demos/beui-chat-app'))),
  'beui-checkbox': lazy(() => import('./beui-demos/beui-checkbox')),
  'beui-click-burst': lazy(() => import('./beui-demos/beui-click-burst')),
  'beui-collapsible': lazy(() => import('./beui-demos/beui-collapsible')),
  'beui-color-picker': framed(lazy(() => import('./beui-demos/beui-color-picker'))),
  'beui-color-selector': lazy(() => import('./beui-demos/beui-color-selector')),
  'beui-combobox': lazy(() => import('./beui-demos/beui-combobox')),
  'beui-context-menu': lazy(() => import('./beui-demos/beui-context-menu')),
  'beui-cylinder-carousel': framed(lazy(() => import('./beui-demos/beui-cylinder-carousel'))),
  'beui-dock': lazy(() => import('./beui-demos/beui-dock')),
  'beui-drawer': lazy(() => import('./beui-demos/beui-drawer')),
  'beui-dropdown-menu': lazy(() => import('./beui-demos/beui-dropdown-menu')),
  'beui-dynamic-island': lazy(() => import('./beui-demos/beui-dynamic-island')),
  'beui-expandable-control': lazy(() => import('./beui-demos/beui-expandable-control')),
  'beui-file-tree': lazy(() => import('./beui-demos/beui-file-tree')),
  'beui-input': lazy(() => import('./beui-demos/beui-input')),
  'beui-marquee': lazy(() => import('./beui-demos/beui-marquee')),
  'beui-message': lazy(() => import('./beui-demos/beui-message')),
  'beui-message-bubble': lazy(() => import('./beui-demos/beui-message-bubble')),
  'beui-message-scroller': lazy(() => import('./beui-demos/beui-message-scroller')),
  'beui-morphing-modal': lazy(() => import('./beui-demos/beui-morphing-modal')),
  'beui-multi-select': lazy(() => import('./beui-demos/beui-multi-select')),
  'beui-otp-input': lazy(() => import('./beui-demos/beui-otp-input')),
  'beui-parallax': framed(lazy(() => import('./beui-demos/beui-parallax'))),
  'beui-popover': lazy(() => import('./beui-demos/beui-popover')),
  'beui-popover-morph': lazy(() => import('./beui-demos/beui-popover-morph')),
  'beui-preview-rail': framed(lazy(() => import('./beui-demos/beui-preview-rail'))),
  'beui-pull-to-refresh': framed(lazy(() => import('./beui-demos/beui-pull-to-refresh'))),
  'beui-qr-code': framed(lazy(() => import('./beui-demos/beui-qr-code'))),
  'beui-radio': lazy(() => import('./beui-demos/beui-radio')),
  'beui-range-slider': lazy(() => import('./beui-demos/beui-range-slider')),
  'beui-range-slider-bubble': lazy(() => import('./beui-demos/beui-range-slider-bubble')),
  'beui-range-slider-inline': lazy(() => import('./beui-demos/beui-range-slider-inline')),
  'beui-range-slider-wave': lazy(() => import('./beui-demos/beui-range-slider-wave')),
  'beui-scroll-progress': lazy(() => import('./beui-demos/beui-scroll-progress')),
  'beui-scroll-reveal': lazy(() => import('./beui-demos/beui-scroll-reveal')),
  'beui-scroll-to': lazy(() => import('./beui-demos/beui-scroll-to')),
  'beui-select': lazy(() => import('./beui-demos/beui-select')),
  'beui-select-morph': lazy(() => import('./beui-demos/beui-select-morph')),
  'beui-shared-layout-bg': lazy(() => import('./beui-demos/beui-shared-layout-bg')),
  'beui-smooth-scroll': lazy(() => import('./beui-demos/beui-smooth-scroll')),
  'beui-streaming-response': framed(lazy(() => import('./beui-demos/beui-streaming-response'))),
  'beui-switch': lazy(() => import('./beui-demos/beui-switch')),
  'beui-text-cascade': lazy(() => import('./beui-demos/beui-text-cascade')),
  'beui-text-shimmer': lazy(() => import('./beui-demos/beui-text-shimmer')),
  'beui-tilt-card': lazy(() => import('./beui-demos/beui-tilt-card')),
  'beui-tooltip': lazy(() => import('./beui-demos/beui-tooltip')),
  'beui-wave-reveal': lazy(() => import('./beui-demos/beui-wave-reveal')),
}
