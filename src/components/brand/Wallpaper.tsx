import { useState } from 'react';

export function Wallpaper() {
  const [loaded, setLoaded] = useState(false);

  return (
    <div
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none"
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
      {/* Dynamic dimmed lighting overlay controlled by --wallpaper-dim */}
      <div
        className="absolute inset-0 transition-colors duration-300"
        style={{
          backgroundColor: 'rgba(var(--wallpaper-tint), var(--wallpaper-dim))',
        }}
      />
    </div>
  );
}
