import { cn } from '@/lib/utils';
import { useUiStore } from '@/store/ui';

interface LogoProps {
  variant?: 'full' | 'mark';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const sizes = {
  sm: { img: 'h-7 w-7', text: 'text-sm' },
  md: { img: 'h-8 w-8', text: 'text-base' },
  lg: { img: 'h-11 w-11', text: 'text-xl' },
};

export function Logo({ variant = 'full', size = 'md', className }: LogoProps) {
  const companyName = useUiStore((s) => s.companyName);
  const s = sizes[size];

  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none shrink-0', className)}>
      <img
        src={variant === 'mark' ? '/brand/logo-mark.svg' : '/brand/logo.png'}
        alt={`${companyName} logo`}
        className={cn(s.img, 'object-contain shrink-0')}
      />
      {variant === 'full' && (
        <span className={cn('font-semibold tracking-tight text-cv-text-primary', s.text)}>
          {companyName}
        </span>
      )}
    </div>
  );
}
