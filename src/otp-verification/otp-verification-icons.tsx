import { forwardRef, type ComponentType, type ReactNode, type SVGProps } from 'react'

/**
 * The line icons this component uses, drawn inline as SVG (24-unit grid, round caps), so no icon package is needed.
 *
 * Icon shapes: Lucide (https://lucide.dev), ISC License. Copyright (c) Lucide Icons and Contributors.
 * Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby
 * granted, provided that the above copyright notice and this permission notice appear in all copies.
 */

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'ref'> {
  size?: number | string
  color?: string
  strokeWidth?: number | string
  /** Keep the same on-screen stroke width at any size. */
  absoluteStrokeWidth?: boolean
}

export type IconComponent = ComponentType<IconProps>

function icon(name: string, shapes: ReactNode) {
  const Icon = forwardRef<SVGSVGElement, IconProps>(function Icon(
    { size = 24, color = 'currentColor', strokeWidth = 2, absoluteStrokeWidth, children, ...rest },
    ref,
  ) {
    const scaled = (Number(strokeWidth) * 24) / Number(size)
    const labelled = 'aria-label' in rest || 'aria-labelledby' in rest || rest.role === 'img'
    return (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={color}
        strokeWidth={absoluteStrokeWidth && Number.isFinite(scaled) ? scaled : strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden={labelled ? undefined : true}
        {...rest}
      >
        {shapes}
        {children}
      </svg>
    )
  })
  Icon.displayName = name
  return Icon
}

export const ArrowRight = icon('ArrowRight', <><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></>)
export const CircleAlert = icon('CircleAlert', <><circle cx="12" cy="12" r="10" /><line x1="12" x2="12" y1="8" y2="12" /><line x1="12" x2="12.01" y1="16" y2="16" /></>)
export const ShieldCheck = icon('ShieldCheck', <><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /><path d="m9 12 2 2 4-4" /></>)
export const X = icon('X', <><path d="M18 6 6 18" /><path d="m6 6 12 12" /></>)
