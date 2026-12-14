import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'success' | 'secondary' | 'ghost' | 'danger'
type Size = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  block?: boolean
  icon?: ReactNode
  iconRight?: ReactNode
  /** Botón de solo ícono: `aria-label` (o, si falta, `title`) es su nombre accesible. */
  'aria-label'?: string
}

export function Button({
  variant = 'primary',
  size = 'md',
  block,
  icon,
  iconRight,
  children,
  className = '',
  ...rest
}: ButtonProps) {
  const iconOnly = !children && (icon || iconRight)
  // Solo ícono: el nombre accesible sale de aria-label o, si falta, del title.
  const nombre = rest['aria-label'] ?? (iconOnly ? rest.title : undefined)
  const cls = [
    'btn',
    `btn--${variant}`,
    `btn--${size}`,
    block ? 'btn--block' : '',
    iconOnly ? 'btn--icon-only' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <button className={cls} {...rest} aria-label={nombre}>
      {icon && <span className="btn__icon" aria-hidden="true">{icon}</span>}
      {children}
      {iconRight && <span className="btn__icon" aria-hidden="true">{iconRight}</span>}
    </button>
  )
}
