"use client"

import { Collapsible as CollapsiblePrimitive } from "radix-ui"
import { renderAs, type RenderProp } from "@/lib/render-prop"

function Collapsible({
  render,
  children,
  ...props
}: React.ComponentProps<typeof CollapsiblePrimitive.Root> & {
  render?: RenderProp
}) {
  if (render) {
    return (
      <CollapsiblePrimitive.Root data-slot="collapsible" {...props} asChild>
        {renderAs(render, children)}
      </CollapsiblePrimitive.Root>
    )
  }
  return (
    <CollapsiblePrimitive.Root data-slot="collapsible" {...props}>
      {children}
    </CollapsiblePrimitive.Root>
  )
}

function CollapsibleTrigger({
  render,
  children,
  ...props
}: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleTrigger> & {
  render?: RenderProp
}) {
  if (render) {
    return (
      <CollapsiblePrimitive.CollapsibleTrigger data-slot="collapsible-trigger" {...props} asChild>
        {renderAs(render, children)}
      </CollapsiblePrimitive.CollapsibleTrigger>
    )
  }
  return (
    <CollapsiblePrimitive.CollapsibleTrigger data-slot="collapsible-trigger" {...props}>
      {children}
    </CollapsiblePrimitive.CollapsibleTrigger>
  )
}

function CollapsibleContent({
  ...props
}: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleContent>) {
  return (
    <CollapsiblePrimitive.CollapsibleContent
      data-slot="collapsible-content"
      {...props}
    />
  )
}

export { Collapsible, CollapsibleTrigger, CollapsibleContent }
