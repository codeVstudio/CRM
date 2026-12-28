import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '../ui/Button';

export function ErrorState({
  title = 'Something went wrong',
  description = 'We could not load this data right now.',
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="cv-card p-8 text-center flex flex-col items-center justify-center gap-3">
      <div className="h-11 w-11 rounded-2xl bg-cv-danger-light text-cv-danger flex items-center justify-center">
        <AlertTriangle size={20} />
      </div>
      <div>
        <h3 className="text-sm font-semibold text-cv-text-primary">{title}</h3>
        <p className="text-xs text-cv-text-muted mt-1 max-w-sm">{description}</p>
      </div>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry} icon={<RefreshCw size={14} />}>
          Try again
        </Button>
      )}
    </div>
  );
}
