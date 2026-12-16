import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';

export function Breadcrumbs() {
  const location = useLocation();
  const parts = location.pathname.split('/').filter(Boolean);

  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-cv-text-muted truncate">
      <Link to="/" className="p-1 rounded-md hover:text-cv-primary transition-colors">
        <Home size={14} />
      </Link>
      {parts.length === 0 ? (
        <>
          <ChevronRight size={12} />
          <span className="font-medium text-cv-text-primary">Pulse</span>
        </>
      ) : (
        parts.map((part, idx) => {
          const to = `/${parts.slice(0, idx + 1).join('/')}`;
          const label = part.replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
          const isLast = idx === parts.length - 1;
          return (
            <span key={to} className="inline-flex items-center gap-1.5 truncate">
              <ChevronRight size={12} />
              {isLast ? (
                <span className="font-medium text-cv-text-primary truncate">{label}</span>
              ) : (
                <Link to={to} className="hover:text-cv-primary transition-colors truncate">
                  {label}
                </Link>
              )}
            </span>
          );
        })
      )}
    </nav>
  );
}
