/**
 * Base API URL configuration for backend communication.
 * - In Vercel deployment, client requests to /api/v1 route through top-level service rewrites.
 * - In local development with Vite, vite.config.ts proxies /api to http://localhost:8000.
 * - Can be overridden via VITE_API_URL environment variable.
 */
export const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/+$/, '');

export function apiUrl(path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (clean.startsWith('/api/v1')) {
    return `${API_BASE_URL}${clean.slice(7)}`;
  }
  return `${API_BASE_URL}${clean}`;
}
