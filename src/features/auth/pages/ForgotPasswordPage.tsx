import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '@/lib/api';
import { Wallpaper, Logo } from '@/components/brand';
import { Button, Input } from '@/components/ui';
import { useToastStore } from '@/components/ui';

export function ForgotPasswordPage() {
  const pushToast = useToastStore((s) => s.push);
  const [email, setEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [loading, setLoading] = useState(false);

  const requestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post<{ message: string; dev_reset_token?: string }>('/auth/forgot-password', { email });
      if (res.dev_reset_token) setResetToken(res.dev_reset_token);
      setStep('reset');
      pushToast({ title: res.message, variant: 'info' });
    } finally {
      setLoading(false);
    }
  };

  const confirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token: resetToken, new_password: newPassword });
      pushToast({ title: 'Password updated! You can now sign in.', variant: 'success' });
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
            <Logo variant="full" size="md" />
          </div>
          <h1 className="text-2xl font-editorial font-semibold text-cv-text-primary pt-2">
            Reset password
          </h1>
        </div>

        {step === 'request' ? (
          <form onSubmit={requestReset} className="space-y-4">
            <Input label="Work Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <Button type="submit" className="w-full" loading={loading}>
              Send reset token
            </Button>
          </form>
        ) : (
          <form onSubmit={confirmReset} className="space-y-4">
            <Input label="Reset Token" required value={resetToken} onChange={(e) => setResetToken(e.target.value)} />
            <Input label="New Password" type="password" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            <Button type="submit" className="w-full" loading={loading}>
              Update password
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
