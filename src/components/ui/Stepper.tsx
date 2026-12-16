import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Stepper({
  steps,
  currentStep,
}: {
  steps: string[];
  currentStep: number;
}) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto py-1">
      {steps.map((step, idx) => {
        const done = idx < currentStep;
        const active = idx === currentStep;
        return (
          <div key={step} className="flex items-center gap-2 shrink-0">
            <div
              className={cn(
                'inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors',
                done && 'bg-cv-success-light text-cv-success border-cv-success/30',
                active && 'bg-cv-primary-light text-cv-primary border-cv-primary-border',
                !done && !active && 'bg-cv-surface-subtle text-cv-text-muted border-cv-border'
              )}
            >
              <span className="h-4 w-4 rounded-full flex items-center justify-center text-[10px] font-mono border border-current">
                {done ? <Check size={10} /> : idx + 1}
              </span>
              <span>{step}</span>
            </div>
            {idx < steps.length - 1 && <span className="h-px w-5 bg-cv-border" />}
          </div>
        );
      })}
    </div>
  );
}
