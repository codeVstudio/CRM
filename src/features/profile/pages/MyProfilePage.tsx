import { useEffect, useState, useCallback } from 'react';
import { Save, Lock } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { GoogleAuthenticatorCard } from '@/features/auth';
import { resolveRole } from '@/lib/permissions';
import type { User } from '@/types/crm';
import { PageHeader } from '@/components/layout';
import { Avatar, Badge, Button, Card, Input, useToastStore } from '@/components/ui';
import { ErrorState } from '@/components/feedback';

interface OwnHrProfile {
  id: number;
  person_type: string;
  department?: string | null;
  designation?: string | null;
  mentor_name?: string | null;
  assigned_project?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  status: string;
}

export function MyProfilePage() {
  const { user, updateUser } = useAuthStore();
  const pushToast = useToastStore((s) => s.push);
  const [profile, setProfile] = useState<User | null>(user);
  const [hrProfile, setHrProfile] = useState<OwnHrProfile | null>(null);
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPwd, setChangingPwd] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [me, ownHr] = await Promise.all([
        api.get<User>('/users/me/profile'),
        api.get<OwnHrProfile | null>('/users/me/hr-profile'),
      ]);
      setProfile(me);
      setName(me.name || '');
      setPhone(me.phone || '');
      setHrProfile(ownHr);
      updateUser(me);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  }, [updateUser]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await api.patch<User>('/users/me/profile', {
        name: name.trim(),
        phone: phone.trim() || null,
      });
      setProfile(updated);
      updateUser(updated);
      pushToast({ title: 'Profile updated', variant: 'success' });
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : 'Could not update profile',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      pushToast({ title: 'New passwords do not match', variant: 'error' });
      return;
    }
    if (newPassword.length < 8) {
      pushToast({ title: 'New password must be at least 8 characters', variant: 'error' });
      return;
    }
    setChangingPwd(true);
    try {
      await api.post('/users/me/change-password', {
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      pushToast({ title: 'Password updated successfully', variant: 'success' });
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : 'Could not change password',
        variant: 'error',
      });
    } finally {
      setChangingPwd(false);
    }
  };

  if (error) return <ErrorState description={error} onRetry={() => void load()} />;

  const role = resolveRole(profile);
  const roleLabel = role === 'super_admin' ? 'Super Admin' : role === 'hr' ? 'HR' : 'User';

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="My Profile"
        subtitle="Manage your personal information and account password."
      />

      <Card className="p-6">
        <div className="flex flex-wrap items-center gap-4 pb-6 mb-6 border-b border-cv-border">
          <Avatar name={profile?.name || 'User'} size="lg" />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold text-cv-text-primary truncate">{profile?.name || '—'}</h2>
            <p className="text-sm text-cv-text-muted truncate">{profile?.email || '—'}</p>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <Badge variant={role === 'super_admin' ? 'primary' : role === 'hr' ? 'warning' : 'neutral'}>
                {roleLabel}
              </Badge>
              <Badge variant={profile?.status === 'active' ? 'success' : 'neutral'}>
                {profile?.status || 'active'}
              </Badge>
              {profile?.created_at && (
                <span className="text-xs text-cv-text-muted">
                  Joined {new Date(profile.created_at).toLocaleDateString()}
                </span>
              )}
            </div>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Full Name"
              required
              disabled={loading}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              label="Email Address"
              disabled
              value={profile?.email || ''}
            />
            <Input
              label="Phone Number"
              disabled={loading}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
            />
            <Input
              label="Account Role"
              disabled
              value={roleLabel}
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={saving} icon={<Save size={14} />}>
              Save Profile
            </Button>
          </div>
        </form>
      </Card>

      {hrProfile && (
        <Card className="p-6 space-y-3">
          <h3 className="text-base font-semibold text-cv-text-primary">
            {hrProfile.person_type === 'intern' ? 'Internship Details' : 'Employment Details'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div><span className="text-cv-text-muted">Department: </span><span className="text-cv-text-primary">{hrProfile.department || '—'}</span></div>
            <div><span className="text-cv-text-muted">Designation: </span><span className="text-cv-text-primary">{hrProfile.designation || '—'}</span></div>
            <div><span className="text-cv-text-muted">Assigned Mentor: </span><span className="text-cv-text-primary">{hrProfile.mentor_name || '—'}</span></div>
            <div><span className="text-cv-text-muted">Status: </span><Badge variant={hrProfile.status === 'active' ? 'success' : 'neutral'}>{hrProfile.status}</Badge></div>
            <div><span className="text-cv-text-muted">Start Date: </span><span className="text-cv-text-primary">{hrProfile.start_date || '—'}</span></div>
            <div><span className="text-cv-text-muted">End Date: </span><span className="text-cv-text-primary">{hrProfile.end_date || '—'}</span></div>
          </div>
        </Card>
      )}

      <GoogleAuthenticatorCard
        onStatusChange={(enabled) =>
          setProfile((prev) => (prev ? { ...prev, two_factor_enabled: enabled } : prev))
        }
      />

      <Card className="p-6">
        <h3 className="text-base font-semibold text-cv-text-primary mb-4">Change Password</h3>
        <form onSubmit={handleChangePassword} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Current Password"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
            <Input
              label="New Password"
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <Input
              label="Confirm New Password"
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={changingPwd} icon={<Lock size={14} />}>
              Update Password
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
