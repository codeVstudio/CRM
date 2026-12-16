import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function SplitPane({
  main,
  inspector,
  inspectorOpen = false,
  className,
}: {
  main: ReactNode;
  inspector?: ReactNode;
  inspectorOpen?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('grid grid-cols-1 gap-6', inspectorOpen && 'lg:grid-cols-12', className)}>
      <div className={cn(inspectorOpen ? 'lg:col-span-8' : 'col-span-1')}>{main}</div>
      {inspectorOpen && inspector && (
        <aside className="lg:col-span-4 cv-glass rounded-2xl p-5 h-fit lg:sticky lg:top-20">
          {inspector}
        </aside>
      )}
    </div>
  );
}
