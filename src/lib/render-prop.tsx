import { cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react'

/*
  blocks.so is generated against the newer Base UI shadcn primitives, which
  render a trigger through a `render` element. This project's kit is Radix,
  where the same idea is `asChild`. Translate the one into the other so the
  installed registry files stay exactly as the registry wrote them.
*/
export type RenderProp = ReactElement<{ children?: ReactNode }>

export function renderAs(render: RenderProp | undefined, children: ReactNode) {
  if (!render || !isValidElement(render)) return children
  return cloneElement(render, undefined, children ?? render.props.children)
}
