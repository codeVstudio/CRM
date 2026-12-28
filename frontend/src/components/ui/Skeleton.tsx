import { cn } from '@/lib/utils';

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('cv-skeleton h-4 w-full', className)} aria-hidden="true" />;
}
