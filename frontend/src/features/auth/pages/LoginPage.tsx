import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { api, API_BASE_URL } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { Wallpaper, Logo } from '@/components/brand';
import { Button, Input } from '@/components/ui';
import type { User } from '@/types/crm';

interface LoginTokenResponse {
  access_token?: string | null;
  refresh_token?: string | null;
  requires_2fa?: boolean;
  mfa_token?: string | null;
}

export function LoginPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const completeLogin = async (accessToken: string, refreshToken?: string | null) => {
    localStorage.setItem('token', accessToken);
    if (refreshToken) localStorage.setItem('refresh_token', refreshToken);
    const me = await api.get<User>('/auth/me');
    setAuth(accessToken, me, refreshToken);
    navigate('/');
  };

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
      const data = (await res.json()) as LoginTokenResponse;
      if (data.requires_2fa && data.mfa_token) {
        localStorage.removeItem('token');
        localStorage.removeItem('refresh_token');
        setMfaToken(data.mfa_token);
        setTotpCode('');
        return;
      }
      if (!data.access_token) {
        throw new Error('Authentication did not return an access token.');
      }
      await completeLogin(data.access_token, data.refresh_token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaToken) return;
    setError('');
    setLoading(true);
    try {
      const data = await api.post<LoginTokenResponse>(
        '/auth/login/verify-code',
        { mfa_token: mfaToken, code: totpCode },
        { skipAuth: true }
      );
      if (!data.access_token) {
        throw new Error('Verification did not return an access token.');
      }
      await completeLogin(data.access_token, data.refresh_token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid Google Authenticator code');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center p-4">
      <Wallpaper />
      <div className="relative z-10 w-full max-w-md cv-glass-strong rounded-3xl p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <Logo variant="full" size="lg" />
          </div>
          <h1 className="text-2xl font-editorial font-semibold text-cv-text-primary pt-2">
            {mfaToken ? 'Google Authenticator' : 'Welcome back'}
          </h1>
          <p className="text-sm text-cv-text-secondary">
            {mfaToken
              ? `Enter the 6-digit code from Google Authenticator for ${email}`
              : 'Sign in to your codeVstudio workspace'}
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-cv-danger-light text-cv-danger text-xs font-medium">
            {error}
          </div>
        )}

        {mfaToken ? (
          <form onSubmit={handleVerifyCode} className="space-y-4">
            <div className="flex items-center gap-2 p-3 rounded-2xl bg-cv-primary-light border border-cv-primary-border text-xs text-cv-primary">
              <ShieldCheck size={16} className="shrink-0" />
              <span>Open your Google Authenticator app and enter the current 6-digit code.</span>
            </div>
            <Input
              label="6-Digit Authenticator Code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              autoFocus
              required
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              className="text-center font-mono text-xl tracking-[0.35em]"
            />
            <Button type="submit" className="w-full" loading={loading} disabled={totpCode.length !== 6}>
              Verify & Sign in
            </Button>
            <button
              type="button"
              onClick={() => {
                setMfaToken(null);
                setTotpCode('');
                setError('');
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 text-xs text-cv-text-secondary hover:text-cv-text-primary py-1 cursor-pointer"
            >
              <ArrowLeft size={13} />
              Back to password
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Work Email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@codevstudio.in"
            />
            <div className="relative">
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                title={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 bottom-2.5 text-cv-text-muted hover:text-cv-text-primary transition-colors cursor-pointer"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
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
        )}
      </div>
    </div>
  );
}
