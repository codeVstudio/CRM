import { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/auth';
import { useUiStore, USER_DEFAULT_WALLPAPER_DIM } from '@/store/ui';
import { resolveRole } from '@/lib/permissions';

export function Wallpaper() {
  const [loaded, setLoaded] = useState(false);
  const user = useAuthStore((s) => s.user);
  const wallpaperDim = useUiStore((s) => s.wallpaperDim);

  const isLockedRole = Boolean(user && resolveRole(user) !== 'super_admin');
  const effectiveDim = isLockedRole ? USER_DEFAULT_WALLPAPER_DIM : Math.min(100, Math.max(0, wallpaperDim));

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.style.setProperty('--wallpaper-dim', (effectiveDim / 100).toFixed(2));
  }, [effectiveDim]);

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none"
      aria-hidden="true"
    >
      {/* Low-res blurred placeholder for instant first paint */}
      <img
        src="/brand/wallpaper-blur.jpg"
        alt=""
        className="absolute inset-0 w-full h-full object-cover scale-105 blur-xl"
      />
      {/* Lazy-loaded high-res optimized wallpaper */}
      <img
        src="/brand/wallpaper.webp"
        alt=""
        loading="lazy"
        onLoad={() => setLoaded(true)}
        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
      {/* Dynamic dimmed lighting overlay controlled by role & --wallpaper-dim */}
      <div
        className="absolute inset-0 transition-colors duration-300"
        style={{
          backgroundColor: `rgba(var(--wallpaper-tint), ${(effectiveDim / 100).toFixed(2)})`,
        }}
      />
    </div>
  );
}
