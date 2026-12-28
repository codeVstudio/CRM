import { Logo } from '../brand/Logo';

export function LoadingScreen({ message = 'Loading workspace...' }: { message?: string }) {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4">
      <div className="cv-glass-strong rounded-2xl p-6 flex flex-col items-center gap-3">
        <Logo variant="mark" size="lg" className="animate-pulse" />
        <p className="text-xs font-medium text-cv-text-muted">{message}</p>
      </div>
    </div>
  );
}
