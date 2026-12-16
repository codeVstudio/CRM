import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface TabItem {
  id: string;
  label: string;
  badge?: string | number;
  icon?: ReactNode;
}

export function Tabs({
  tabs,
  activeTab,
  onChange,
  className,
}: {
  tabs: TabItem[];
  activeTab: string;
  onChange: (id: string) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn('flex items-center gap-1 border-b border-cv-border overflow-x-auto', className)}
    >
      {tabs.map((tab) => {
        const active = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={cn(
              'relative inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition-colors cursor-pointer',
              active
                ? 'text-cv-primary'
                : 'text-cv-text-secondary hover:text-cv-text-primary'
            )}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span className="px-1.5 py-0.5 text-[11px] font-mono rounded-full bg-cv-primary-light text-cv-primary">
                {tab.badge}
              </span>
            )}
            {active && (
              <span className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-cv-primary" />
            )}
          </button>
        );
      })}
    </div>
  );
}
