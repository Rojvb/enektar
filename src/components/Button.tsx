import type { ButtonHTMLAttributes } from 'react';
import './components.css';

export type ButtonVariant = 'primary' | 'secondary' | 'danger';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

/**
 * Button with the shared styles. For links styled as buttons use the same classes:
 * `className="btn btn--primary"` (or `btn--secondary`, `btn--danger`).
 */
export function Button({ variant = 'secondary', className, type = 'button', ...rest }: ButtonProps) {
  const cls = `btn btn--${variant}${className ? ` ${className}` : ''}`;
  return <button type={type} className={cls} {...rest} />;
}
