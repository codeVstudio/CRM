import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

export interface TimelineItem {
  id: string;
  type:
    | 'email'
    | 'call'
    | 'note'
    | 'meeting'
    | 'file'
    | 'proposal'
    | 'milestone'
    | 'invoice'
    | 'payment';
  title: string;
  description?: string;
  timestamp: string;
  actor?: string;
  meta?: string;
  icon?: ReactNode;
  badge?: string;
}

const typeColors: Record<TimelineItem['type'], string> = {
  email: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30',
  call: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30',
  note: 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border-zinc-500/30',
  meeting: 'bg-violet-500/15 text-violet-600 dark:text-violet-400 border-violet-500/30',
  file: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
  proposal: 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30',
  milestone: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
  invoice: 'bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30',
  payment: 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border-emerald-600/30',
};

export function Timeline({
  items,
  emptyMessage = 'No timeline activity yet.',
}: {
  items: TimelineItem[];
  emptyMessage?: string;
}) {
  if (items.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-cv-text-muted border border-dashed border-cv-border rounded-xl">
        {emptyMessage}
      </div>
    );
  }

  return (
    <ol className="relative border-l border-cv-border ml-3.5 space-y-6">
      {items.map((item) => (
        <li key={item.id} className="ml-6 relative">
          <span
            className={cn(
              'absolute -left-[37px] top-0.5 flex h-7 w-7 items-center justify-center rounded-full border bg-cv-surface',
              typeColors[item.type]
            )}
          >
            {item.icon}
          </span>
          <div className="cv-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm font-semibold text-cv-text-primary truncate">
                  {item.title}
                </span>
                {item.badge && (
                  <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-cv-primary-light text-cv-primary border border-cv-primary-border">
                    {item.badge}
                  </span>
                )}
              </div>
              <time className="text-xs font-mono text-cv-text-muted shrink-0">
                {item.timestamp}
              </time>
            </div>
            {item.description && (
              <p className="mt-1.5 text-sm text-cv-text-secondary leading-relaxed">
                {item.description}
              </p>
            )}
            {(item.actor || item.meta) && (
              <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-cv-text-muted">
                {item.actor && <span>By {item.actor}</span>}
                {item.meta && <span className="font-mono">{item.meta}</span>}
              </div>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
