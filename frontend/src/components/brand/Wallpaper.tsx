import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import {
  useUiStore,
  USER_DEFAULT_WALLPAPER_DIM,
  getWallpaperDimStorageKey,
} from '@/store/ui';
import { resolveRole } from '@/lib/permissions';

export function Wallpaper() {
  const [loaded, setLoaded] = useState(false);
  const user = useAuthStore((s) => s.user);
  const wallpaperDim = useUiStore((s) => s.wallpaperDim);
  const setWallpaperDim = useUiStore((s) => s.setWallpaperDim);
  const hydratedUserIdRef = useRef<number | null>(null);

  const isSuperAdmin = Boolean(user && resolveRole(user) === 'super_admin');
  const effectiveDim = isSuperAdmin
    ? Math.min(100, Math.max(0, wallpaperDim))
    : USER_DEFAULT_WALLPAPER_DIM;

  useEffect(() => {
    if (!user) {
      hydratedUserIdRef.current = null;
      return;
    }
    if (!isSuperAdmin) {
      hydratedUserIdRef.current = user.id;
      return;
    }
    if (hydratedUserIdRef.current === user.id) {
      return;
    }
    hydratedUserIdRef.current = user.id;

    const raw =
      typeof window !== 'undefined'
        ? localStorage.getItem(getWallpaperDimStorageKey(user.id))
        : null;
    const parsed = raw !== null && raw.trim() !== '' ? Number(raw) : NaN;
    if (Number.isFinite(parsed)) {
      setWallpaperDim(Math.min(100, Math.max(0, parsed)));
      return;
    }

    let cancelled = false;
    api
      .get<Record<string, unknown>>('/settings-v2/system')
      .then((sys) => {
        if (cancelled) return;
        const remote = sys.wallpaper_dim;
        if (typeof remote === 'number' && Number.isFinite(remote)) {
          setWallpaperDim(Math.min(100, Math.max(0, remote)));
        } else {
          setWallpaperDim(USER_DEFAULT_WALLPAPER_DIM);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setWallpaperDim(USER_DEFAULT_WALLPAPER_DIM);
        }
      });

    return () => {
      cancelled = true;
      hydratedUserIdRef.current = null;
    };
  }, [user, isSuperAdmin, setWallpaperDim]);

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
