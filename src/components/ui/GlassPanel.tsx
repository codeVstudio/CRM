import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function GlassPanel({
  children,
  strong = false,
  className,
  ...props
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode; strong?: boolean }) {
  return (
    <div
      className={cn(
        strong ? 'cv-glass-strong' : 'cv-glass',
        'rounded-2xl',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
