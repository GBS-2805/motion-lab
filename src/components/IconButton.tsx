import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'

import { cx } from '../lib/cx'

export type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Accessible name. */
  label: string
  children: ReactNode
}

/** Square icon button with an accessible name. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      className={cx(
        'inline-flex size-10 shrink-0 items-center justify-center rounded-[8px] text-ink-2 transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.92]',
        'hover:bg-black/[0.06] hover:text-ink disabled:pointer-events-none disabled:opacity-35 sm:size-8',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
})
