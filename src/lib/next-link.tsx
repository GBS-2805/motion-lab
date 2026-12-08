import type { AnchorHTMLAttributes, ReactNode } from 'react'

/* A registry block's `next/link` becomes a normal anchor in this Vite app. */
type NextLinkProps = {
  href?: string | { pathname?: string }
  children?: ReactNode
  className?: string
  prefetch?: boolean
  replace?: boolean
  scroll?: boolean
  shallow?: boolean
  passHref?: boolean
  legacyBehavior?: boolean
  locale?: string | false
} & Record<string, unknown>

export default function NextLink({
  href,
  children,
  prefetch: _prefetch,
  replace: _replace,
  scroll: _scroll,
  shallow: _shallow,
  passHref: _passHref,
  legacyBehavior: _legacyBehavior,
  locale: _locale,
  ...rest
}: NextLinkProps) {
  const anchorProps = rest as AnchorHTMLAttributes<HTMLAnchorElement>
  return (
    <a
      {...anchorProps}
      href={typeof href === 'string' ? href : (href?.pathname ?? '#')}
    >
      {children}
    </a>
  )
}
