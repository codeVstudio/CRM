import { cn } from '@/lib/utils';

const sizes = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
};

export function Avatar({
  name,
  src,
  size = 'sm',
  className,
}: {
  name: string;
  src?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={cn('rounded-full object-cover border border-cv-border shrink-0', sizes[size], className)}
      />
    );
  }

  return (
    <span
      className={cn(
        'rounded-full bg-gradient-to-br from-[#0066FF] to-[#002868] text-white font-semibold inline-flex items-center justify-center shrink-0 select-none',
        sizes[size],
        className
      )}
      aria-label={name}
    >
      {initials || 'CV'}
    </span>
  );
}
