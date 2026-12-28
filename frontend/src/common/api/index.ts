import { api, apiFetch, apiUrl, API_BASE_URL, ApiError, type RequestOptions } from '@/lib/api';

export { api, apiFetch, apiUrl, API_BASE_URL, ApiError, type RequestOptions };

/**
 * Creates a typed, prefix-scoped API client for a module.
 * Example:
 *   const timesheetsApi = createModuleApi('/timesheets');
 *   const rows = await timesheetsApi.list<Timesheet[]>();
 */
export function createModuleApi(basePath: string) {
  const prefix = basePath.startsWith('/') ? basePath.replace(/\/+$/, '') : `/${basePath.replace(/\/+$/, '')}`;
  const join = (sub?: string | number) => {
    if (sub === undefined || sub === '') return prefix;
    const clean = String(sub).startsWith('/') ? String(sub) : `/${String(sub)}`;
    return `${prefix}${clean}`;
  };

  return {
    basePath: prefix,
    list: <T>(query?: Record<string, string | number | boolean | undefined | null>, opts?: RequestOptions) => {
      const qs = new URLSearchParams();
      if (query) {
        for (const [k, v] of Object.entries(query)) {
          if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
        }
      }
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      return api.get<T>(`${prefix}${suffix}`, opts);
    },
    get: <T>(path: string | number = '', opts?: RequestOptions) => api.get<T>(join(path), opts),
    create: <T>(body: unknown, path: string | number = '', opts?: RequestOptions) =>
      api.post<T>(join(path), body, opts),
    update: <T>(id: string | number, body: unknown, opts?: RequestOptions) =>
      api.patch<T>(join(id), body, opts),
    put: <T>(path: string | number, body: unknown, opts?: RequestOptions) =>
      api.put<T>(join(path), body, opts),
    remove: <T>(id: string | number, opts?: RequestOptions) =>
      api.delete<T>(join(id), opts),
    raw: <T>(path: string, opts?: RequestOptions) => apiFetch<T>(join(path), opts),
  };
}
