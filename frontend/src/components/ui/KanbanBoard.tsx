import { useState, type ReactNode } from 'react';
import { cn } from '../../lib/utils';

export interface KanbanColumn<T> {
  id: string;
  title: string;
  accentColor?: string;
  items: T[];
}

interface KanbanBoardProps<T> {
  columns: KanbanColumn<T>[];
  getItemId: (item: T) => string;
  renderCard: (item: T) => ReactNode;
  onMoveItem?: (itemId: string, toColumnId: string) => void;
  onCardClick?: (item: T) => void;
  columnHeaderExtra?: (col: KanbanColumn<T>) => ReactNode;
}

export function KanbanBoard<T>({
  columns,
  getItemId,
  renderCard,
  onMoveItem,
  onCardClick,
  columnHeaderExtra,
}: KanbanBoardProps<T>) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [overColId, setOverColId] = useState<string | null>(null);

  return (
    <div className="flex gap-4 overflow-x-auto pb-4">
      {columns.map((col) => (
        <div
          key={col.id}
          onDragOver={(e) => {
            if (!onMoveItem) return;
            e.preventDefault();
            setOverColId(col.id);
          }}
          onDragLeave={() => setOverColId(null)}
          onDrop={(e) => {
            e.preventDefault();
            setOverColId(null);
            if (draggedId && onMoveItem) {
              onMoveItem(draggedId, col.id);
            }
            setDraggedId(null);
          }}
          className={cn(
            'flex-shrink-0 w-76 rounded-xl border border-cv-border bg-cv-surface-subtle p-3 flex flex-col gap-3 transition-colors',
            overColId === col.id && 'border-cv-primary bg-cv-primary-light/40'
          )}
        >
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              {col.accentColor && (
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: col.accentColor }}
                />
              )}
              <h3 className="text-xs font-semibold uppercase tracking-wider text-cv-text-secondary">
                {col.title}
              </h3>
              <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-cv-surface border border-cv-border text-cv-text-muted">
                {col.items.length}
              </span>
            </div>
            {columnHeaderExtra?.(col)}
          </div>

          <div className="flex flex-col gap-2.5 min-h-[120px]">
            {col.items.map((item) => {
              const id = getItemId(item);
              return (
                <div
                  key={id}
                  draggable={Boolean(onMoveItem)}
                  onDragStart={() => setDraggedId(id)}
                  onDragEnd={() => {
                    setDraggedId(null);
                    setOverColId(null);
                  }}
                  onClick={() => onCardClick?.(item)}
                  className={cn(
                    'cv-card p-3.5 cursor-pointer',
                    draggedId === id && 'opacity-50'
                  )}
                >
                  {renderCard(item)}
                </div>
              );
            })}
            {col.items.length === 0 && (
              <div className="flex-1 flex items-center justify-center rounded-lg border border-dashed border-cv-border py-8 text-xs text-cv-text-muted">
                Drop items here
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
