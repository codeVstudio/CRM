import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { MailCheck, Eye, EyeOff } from 'lucide-react';
import { api } from '@/lib/api';
import { Wallpaper, Logo } from '@/components/brand';
import { Button, Input, useToastStore } from '@/components/ui';

export function ForgotPasswordPage() {
  const pushToast = useToastStore((s) => s.push);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlToken = searchParams.get('token')?.trim() || '';

  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const requestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post<{ message: string }>('/auth/forgot-password', { email });
      setSent(true);
      pushToast({ title: res.message || 'Email sent successfully', variant: 'success' });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No active CRM account found with this email address.'
      );
    } finally {
      setLoading(false);
    }
  };

  const confirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token: urlToken, new_password: newPassword });
      pushToast({ title: 'Password updated! You can now sign in.', variant: 'success' });
      navigate('/login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid or expired reset link.');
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
            <Logo variant="full" size="md" />
          </div>
          <h1 className="text-2xl font-editorial font-semibold text-cv-text-primary pt-2">
            {urlToken ? 'Set new password' : sent ? 'Check your email' : 'Reset password'}
          </h1>
          {!urlToken && !sent && (
            <p className="text-sm text-cv-text-secondary">
              Enter your registered work email and we&apos;ll send you a reset link.
            </p>
          )}
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-cv-danger-light text-cv-danger text-xs font-medium">
            {error}
          </div>
        )}

        {urlToken ? (
          <form onSubmit={confirmReset} className="space-y-4">
            <div className="relative">
              <Input
                label="New Password"
                type={showNewPassword ? 'text' : 'password'}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((prev) => !prev)}
                aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 bottom-2.5 text-cv-text-muted hover:text-cv-text-primary transition-colors cursor-pointer"
              >
                {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            <div className="relative">
              <Input
                label="Confirm Password"
                type={showConfirmPassword ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 bottom-2.5 text-cv-text-muted hover:text-cv-text-primary transition-colors cursor-pointer"
              >
                {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            <Button type="submit" className="w-full" loading={loading}>
              Update password
            </Button>
          </form>
        ) : sent ? (
          <div className="text-center space-y-4 py-2">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-cv-success-light text-cv-success flex items-center justify-center">
              <MailCheck size={24} />
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-cv-text-primary">
                Email sent successfully
              </p>
              <p className="text-xs text-cv-text-secondary leading-relaxed">
                We&apos;ve sent a password reset link to{' '}
                <span className="font-medium text-cv-text-primary">{email}</span>.
                Please check your inbox (and spam folder) and click the link to set a new password.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => {
                setSent(false);
                setError('');
              }}
            >
              Send to a different email
            </Button>
          </div>
        ) : (
          <form onSubmit={requestReset} className="space-y-4">
            <Input
              label="Work Email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@codevstudio.in"
            />
            <Button type="submit" className="w-full" loading={loading}>
              Send reset link
            </Button>
          </form>
        )}

        <p className="text-center text-xs text-cv-text-secondary">
          <Link to="/login" className="text-cv-primary hover:underline">
            Back to Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
