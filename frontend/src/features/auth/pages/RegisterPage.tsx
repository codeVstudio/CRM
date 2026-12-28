import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { Wallpaper, Logo } from '@/components/brand';
import { Button, Input } from '@/components/ui';

export function RegisterPage() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/register', { name, email, password });
      navigate('/login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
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
            Create your account
          </h1>
          <p className="text-sm text-cv-text-secondary">
            Join your codeVstudio client or agency workspace
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-cv-danger-light text-cv-danger text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Full Name" required value={name} onChange={(e) => setName(e.target.value)} />
          <Input label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input label="Password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          <Button type="submit" className="w-full" loading={loading}>
            Create account
          </Button>
        </form>

        <p className="text-center text-xs text-cv-text-secondary">
          Already have an account?{' '}
          <Link to="/login" className="text-cv-primary font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
