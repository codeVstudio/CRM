import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  AlertTriangle,
  Clock,
  Receipt,
  UserPlus,
  ArrowRight,
  CheckCircle2,
  GitBranch,
} from 'lucide-react';
import { DealHealthRing } from './ui/DealHealthRing';
import { Drawer } from './ui/Drawer';
import { useToastStore } from './ui/Toast';
import { cn } from '../lib/utils';

interface PulseItem {
  id: string;
  category: 'followup' | 'overdue' | 'at_risk' | 'invoice' | 'new_lead';
  title: string;
  client: string;
  clientId: number;
  meta: string;
  nextBestAction: string;
  healthScore?: number;
  actionLabel: string;
  targetPath: string;
}

const initialPulseItems: PulseItem[] = [
  {
    id: 'p-1',
    category: 'at_risk',
    title: 'FinEdge SaaS Portal — Proposal stalled 9 days',
    client: 'FinEdge Technologies',
    clientId: 2,
    meta: '₹8,50,000 · Stage: Proposal',
    nextBestAction: 'Send 15-min Loom walkthrough of Milestone 1 & revised payment split',
    healthScore: 38,
    actionLabel: 'Open Thread',
    targetPath: '/clients/2/thread',
  },
  {
    id: 'p-2',
    category: 'invoice',
    title: 'Invoice INV-2026-039 due today',
    client: 'Acme Corp India',
    clientId: 1,
    meta: '₹2,50,000 · Milestone 2',
    nextBestAction: 'Send polite WhatsApp/email payment reminder with UPI/NEFT link',
    healthScore: 84,
    actionLabel: 'View Finance',
    targetPath: '/finance',
  },
  {
    id: 'p-3',
    category: 'followup',
    title: 'Discovery call follow-up due',
    client: 'Kala Studio',
    clientId: 3,
    meta: 'E-commerce headless build · ₹4,20,000',
    nextBestAction: 'Share Project Brief intake link so client confirms tech stack',
    healthScore: 72,
    actionLabel: 'Send Brief',
    targetPath: '/project-briefs',
  },
  {
    id: 'p-4',
    category: 'new_lead',
    title: 'New inbound lead from codevstudio.in',
    client: 'Veda Health',
    clientId: 4,
    meta: 'UTM: linkedin / organic · Score: 88',
    nextBestAction: 'Assign to PM & book 20-min scoping call within 2 hours',
    healthScore: 91,
    actionLabel: 'View Leads',
    targetPath: '/acquisition/leads',
  },
];

const categoryMeta: Record<
  PulseItem['category'],
  { label: string; icon: React.ReactNode; pillClass: string }
> = {
  at_risk: {
    label: 'Deal at Risk',
    icon: <AlertTriangle size={14} />,
    pillClass: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25',
  },
  overdue: {
    label: 'Overdue Task',
    icon: <Clock size={14} />,
    pillClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25',
  },
  invoice: {
    label: 'Invoice Due',
    icon: <Receipt size={14} />,
    pillClass: 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/25',
  },
  followup: {
    label: 'Follow-up',
    icon: <Clock size={14} />,
    pillClass: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/25',
  },
  new_lead: {
    label: 'New Lead',
    icon: <UserPlus size={14} />,
    pillClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
  },
};

export function PulseFeed() {
  const navigate = useNavigate();
  const pushToast = useToastStore((s) => s.push);
  const [items, setItems] = useState<PulseItem[]>(initialPulseItems);
  const [selected, setSelected] = useState<PulseItem | null>(null);

  const markDone = (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
    setSelected(null);
    pushToast({ title: 'Pulse item completed', variant: 'success' });
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-cv-primary-light text-cv-primary">
            <Sparkles size={16} />
          </span>
          <div>
            <h2 className="text-base font-semibold text-cv-text-primary">
              Today&apos;s Pulse
            </h2>
            <p className="text-xs text-cv-text-muted">
              Daily focus feed · {items.length} actionable items
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/clients/1/thread')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-cv-border bg-cv-surface hover:bg-cv-surface-hover text-cv-text-primary transition-colors"
        >
          <GitBranch size={14} className="text-cv-primary" />
          Open Client Thread
        </button>
      </div>

      {items.length === 0 ? (
        <div className="cv-card p-8 text-center">
          <CheckCircle2 size={28} className="mx-auto text-emerald-500 mb-2" />
          <p className="text-sm font-medium text-cv-text-primary">
            All caught up for today!
          </p>
          <p className="text-xs text-cv-text-muted mt-1">
            Zero overdue follow-ups, at-risk deals, or due invoices.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {items.map((item) => {
            const cat = categoryMeta[item.category];
            return (
              <div
                key={item.id}
                onClick={() => setSelected(item)}
                className="cv-card p-4 cursor-pointer flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border',
                        cat.pillClass
                      )}
                    >
                      {cat.icon}
                      {cat.label}
                    </span>
                    <h3 className="text-sm font-semibold text-cv-text-primary truncate pt-1">
                      {item.title}
                    </h3>
                    <p className="text-xs text-cv-text-muted">
                      {item.client} · <span className="font-mono">{item.meta}</span>
                    </p>
                  </div>
                  {typeof item.healthScore === 'number' && (
                    <DealHealthRing score={item.healthScore} size={38} />
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-cv-border">
                  <p className="text-xs text-cv-text-secondary truncate">
                    <span className="font-medium text-cv-primary">Next:</span>{' '}
                    {item.nextBestAction}
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(item.targetPath);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-cv-primary hover:underline shrink-0"
                  >
                    {item.actionLabel}
                    <ArrowRight size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title}
        subtitle={selected?.client}
      >
        {selected && (
          <div className="space-y-5">
            <div className="p-4 rounded-xl bg-cv-primary-light border border-cv-primary-border">
              <p className="text-xs font-semibold uppercase tracking-wider text-cv-primary mb-1">
                Next Best Action
              </p>
              <p className="text-sm text-cv-text-primary">{selected.nextBestAction}</p>
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between py-2 border-b border-cv-border">
                <span className="text-cv-text-muted">Details</span>
                <span className="font-mono text-cv-text-primary">{selected.meta}</span>
              </div>
              {typeof selected.healthScore === 'number' && (
                <div className="flex justify-between items-center py-2 border-b border-cv-border">
                  <span className="text-cv-text-muted">Deal Health</span>
                  <DealHealthRing score={selected.healthScore} showLabel />
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => navigate(selected.targetPath)}
                className="flex-1 px-4 py-2 text-sm font-medium rounded-lg bg-cv-btn-primary text-white hover:bg-cv-primary-hover transition-colors"
              >
                {selected.actionLabel}
              </button>
              <button
                type="button"
                onClick={() => markDone(selected.id)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-cv-border bg-cv-surface hover:bg-cv-surface-hover text-cv-text-primary transition-colors"
              >
                Mark Done
              </button>
            </div>
          </div>
        )}
      </Drawer>
    </section>
  );
}
