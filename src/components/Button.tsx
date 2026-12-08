import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'

import { cx } from '../lib/cx'

export type ButtonVariant = 'primary' | 'secondary'
export type ButtonSize = 'sm' | 'md'

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-ink text-canvas hover:bg-ink/85 active:bg-ink/75 shadow-[0_1px_2px_rgb(0_0_0/0.2)]',
  secondary: 'bg-surface text-ink ring-1 ring-inset ring-line-strong hover:bg-surface-2 active:bg-surface-3',
}

const sizes: Record<ButtonSize, string> = {
  sm: 'h-10 sm:h-8 px-3 text-[13px] gap-1.5',
  md: 'h-10 px-4 text-[14px] gap-2',
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
  iconRight?: ReactNode
}

function buttonClasses({ variant = 'primary', size = 'md', className }: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}) {
  return cx(
    'inline-flex select-none items-center justify-center whitespace-nowrap rounded-[var(--radius-control)] font-medium tracking-[-0.005em]',
    'transition-[background-color,transform,box-shadow,opacity] duration-150 ease-out active:scale-[0.97]',
    'disabled:pointer-events-none disabled:opacity-45',
    variants[variant],
    sizes[size],
    className,
  )
}

/** The one button. Primary is the ink fill; secondary is the quiet outline. */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', iconRight, className, children, disabled, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled}
      className={buttonClasses({ variant, size, className })}
      {...rest}
    >
      {children}
      {iconRight}
    </button>
  )
})
