import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { Wallpaper, Logo } from '@/components/brand';
import { Button } from '@/components/ui';

export function NotFound() {
  return (
    <div className="relative min-h-screen flex items-center justify-center p-4">
      <Wallpaper />
      <div className="relative z-10 w-full max-w-md cv-glass-strong rounded-3xl p-8 text-center space-y-5">
        <div className="flex justify-center">
          <Logo variant="full" size="md" />
        </div>
        <div className="w-12 h-12 rounded-2xl bg-cv-primary-light text-cv-primary flex items-center justify-center mx-auto">
          <Compass size={24} />
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-mono uppercase tracking-widest text-cv-primary">404</p>
          <h1 className="text-2xl font-editorial font-semibold text-cv-text-primary">
            Page not found
          </h1>
          <p className="text-sm text-cv-text-secondary">
            The page you are looking for does not exist or may have been moved.
          </p>
        </div>
        <div className="flex justify-center pt-1">
          <Link to="/">
            <Button size="sm" icon={<ArrowLeft size={14} />}>
              Back to Pulse
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
