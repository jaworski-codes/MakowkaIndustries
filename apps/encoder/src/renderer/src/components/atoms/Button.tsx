import type { ButtonHTMLAttributes, ReactNode } from 'react';
import type { IconName } from '@fala/tokens';
import { Icon } from './Icon';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary';
  size?: 'sm' | 'md' | 'lg';
  icon?: IconName;
  children: ReactNode;
};

export function Button({ variant = 'primary', size = 'md', icon, children, className, ...rest }: Props) {
  const iconSize = size === 'sm' ? 16 : 18;
  return (
    <button type="button" className={`btn ${variant} ${size === 'md' ? '' : size} ${className ?? ''}`} {...rest}>
      {icon && <Icon name={icon} size={iconSize} />}
      <span>{children}</span>
    </button>
  );
}

export function IconButton({
  icon,
  label,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string }) {
  return (
    <button type="button" className="icon-btn" aria-label={label} title={label} {...rest}>
      <Icon name={icon} size={18} />
    </button>
  );
}
