import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '../ui/Button';

export interface CalendarEventItem {
  id: string | number;
  title: string;
  date: string; // YYYY-MM-DD
  type?: 'meeting' | 'task' | 'deadline' | 'renewal';
  meta?: string;
}

const typeColors: Record<NonNullable<CalendarEventItem['type']>, string> = {
  meeting: 'bg-cv-primary-light text-cv-primary border-cv-primary-border',
  task: 'bg-cv-info-light text-cv-info border-cv-info/30',
  deadline: 'bg-cv-danger-light text-cv-danger border-cv-danger/30',
  renewal: 'bg-cv-success-light text-cv-success border-cv-success/30',
};

export function CalendarView({
  events,
  onEventClick,
  onDateClick,
  className,
}: {
  events: CalendarEventItem[];
  onEventClick?: (ev: CalendarEventItem) => void;
  onDateClick?: (dateStr: string) => void;
  className?: string;
}) {
  const [cursor, setCursor] = useState(() => new Date());
  const [mode, setMode] = useState<'month' | 'week'>('month');

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const days = useMemo(() => {
    const first = new Date(year, month, 1);
    const startOffset = first.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateStr: string; day: number; inMonth: boolean }> = [];

    for (let i = startOffset - 1; i >= 0; i--) {
      const d = new Date(year, month, -i);
      cells.push({
        dateStr: d.toISOString().slice(0, 10),
        day: d.getDate(),
        inMonth: false,
      });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(year, month, d);
      cells.push({
        dateStr: dt.toISOString().slice(0, 10),
        day: d,
        inMonth: true,
      });
    }
    while (cells.length % 7 !== 0) {
      const nextIdx = cells.length - (startOffset + daysInMonth) + 1;
      const dt = new Date(year, month + 1, nextIdx);
      cells.push({
        dateStr: dt.toISOString().slice(0, 10),
        day: dt.getDate(),
        inMonth: false,
      });
    }
    if (mode === 'week') {
      return cells.slice(0, 7);
    }
    return cells;
  }, [year, month, mode]);

  const monthLabel = cursor.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const weekRows = Math.max(1, Math.ceil(days.length / 7));

  return (
    <div className={cn('cv-card overflow-hidden flex flex-col min-h-0', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-cv-border shrink-0">
        <div className="flex items-center gap-2">
          <Button
            size="icon"
            variant="ghost"
            aria-label="Previous month"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            icon={<ChevronLeft size={16} />}
          />
          <h3 className="text-base font-editorial font-semibold text-cv-text-primary min-w-[150px] text-center">
            {monthLabel}
          </h3>
          <Button
            size="icon"
            variant="ghost"
            aria-label="Next month"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            icon={<ChevronRight size={16} />}
          />
        </div>
        <div className="flex items-center gap-1.5">
          {(['month', 'week'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={cn(
                'px-3 py-1 rounded-full text-xs font-medium capitalize cursor-pointer',
                mode === m ? 'bg-cv-btn-primary text-white' : 'text-cv-text-secondary hover:bg-cv-surface-hover'
              )}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-7 border-b border-cv-border bg-cv-surface-subtle text-[10px] font-semibold uppercase tracking-wider text-cv-text-muted shrink-0">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <div key={d} className="px-2 py-1.5 text-center">
            {d}
          </div>
        ))}
      </div>

      <div
        className="flex-1 min-h-0 grid grid-cols-7 divide-x divide-y divide-cv-border"
        style={{ gridTemplateRows: `repeat(${weekRows}, minmax(0, 1fr))` }}
      >
        {days.map((cell) => {
          const dayEvents = events.filter((e) => e.date.slice(0, 10) === cell.dateStr);
          return (
            <div
              key={cell.dateStr}
              onClick={() => onDateClick?.(cell.dateStr)}
              className={cn(
                'p-1.5 space-y-0.5 overflow-hidden min-h-0 flex flex-col',
                onDateClick && 'cursor-pointer hover:bg-cv-surface-hover/40 transition-colors',
                !cell.inMonth && 'opacity-45 bg-cv-surface-subtle/50'
              )}
            >
              <div className="text-[11px] font-mono text-cv-text-muted leading-none shrink-0">{cell.day}</div>
              <div className="space-y-0.5 overflow-hidden min-h-0">
                {dayEvents.slice(0, 2).map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEventClick?.(ev);
                    }}
                    className={cn(
                      'w-full text-left px-1 py-0.5 rounded text-[10px] leading-tight font-medium truncate border cursor-pointer',
                      typeColors[ev.type || 'meeting']
                    )}
                  >
                    {ev.title}
                  </button>
                ))}
                {dayEvents.length > 2 && (
                  <span className="block text-[9px] text-cv-text-muted leading-none">+{dayEvents.length - 2} more</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
