import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, API_BASE_URL } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { Wallpaper, Logo } from '@/components/brand';
import { Button, Input } from '@/components/ui';
import type { User } from '@/types/crm';

export function LoginPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const form = new URLSearchParams();
      form.append('username', email);
      form.append('password', password);
      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form,
      });
      if (!res.ok) {
        const rawText = await res.text().catch(() => '');
        let detail = '';
        try {
          const parsed = JSON.parse(rawText) as { detail?: string };
          detail = typeof parsed.detail === 'string' ? parsed.detail : '';
        } catch {
          detail = rawText.slice(0, 160);
        }
        if (res.status >= 500) {
          throw new Error(`Server error (${res.status}): ${detail || res.statusText || 'Backend database or service error'}`);
        }
        if (res.status === 400 || res.status === 401) {
          throw new Error(detail || 'Invalid email or password');
        }
        throw new Error(detail || `Sign in failed (HTTP ${res.status})`);
      }
      const tokens = (await res.json()) as { access_token: string; refresh_token?: string };
      localStorage.setItem('token', tokens.access_token);
      if (tokens.refresh_token) localStorage.setItem('refresh_token', tokens.refresh_token);
      const me = await api.get<User>('/auth/me');
      setAuth(tokens.access_token, me, tokens.refresh_token);
      navigate(me.role === 'client' && !me.is_admin ? '/portal' : '/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center p-4">
      <Wallpaper />
      <div className="w-full max-w-md cv-glass-strong rounded-3xl p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <Logo variant="full" size="lg" />
          </div>
          <h1 className="text-2xl font-editorial font-semibold text-cv-text-primary pt-2">
            Welcome back
          </h1>
          <p className="text-sm text-cv-text-secondary">
            Sign in to your codeVstudio workspace
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-cv-danger-light text-cv-danger text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Work Email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@codevstudio.in"
          />
          <Input
            label="Password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
          <div className="flex items-center justify-between text-xs">
            <Link to="/forgot-password" className="text-cv-primary hover:underline">
              Forgot password?
            </Link>
            <Link to="/register" className="text-cv-text-secondary hover:text-cv-text-primary">
              Create account
            </Link>
          </div>
          <Button type="submit" className="w-full" loading={loading}>
            Sign in
          </Button>
        </form>
      </div>
    </div>
  );
}
