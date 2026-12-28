import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: ReactNode;
  label: string;
  variant?: 'ghost' | 'glass' | 'primary';
  size?: 'sm' | 'md';
}

export function IconButton({
  icon,
  label,
  variant = 'ghost',
  size = 'md',
  className,
  ...props
}: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex items-center justify-center rounded-xl transition-all duration-150 cursor-pointer',
        size === 'sm' ? 'h-8 w-8' : 'h-9 w-9',
        variant === 'ghost' && 'text-cv-text-secondary hover:text-cv-text-primary hover:bg-cv-surface-hover',
        variant === 'glass' && 'cv-glass text-cv-text-secondary hover:text-cv-primary',
        variant === 'primary' && 'bg-cv-btn-primary text-white hover:bg-cv-primary-hover',
        className
      )}
      {...props}
    >
      {icon}
    </button>
  );
}
