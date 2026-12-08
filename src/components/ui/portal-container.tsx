"use client"

import * as React from "react"

/* Where a preview's portals should land.

   Radix renders dialogs, sheets, menus and tooltips into <body> by default, so a
   block that opens one on mount pins a fixed, full-viewport overlay over the
   whole catalogue. A preview frame provides the card itself as the container, so
   each block's overlay stays in its own card. Outside a preview the context is
   null and portals land in <body> as usual. */
export const PortalContainerContext = React.createContext<HTMLElement | null>(null)

export function usePortalContainer() {
  return React.useContext(PortalContainerContext)
}
