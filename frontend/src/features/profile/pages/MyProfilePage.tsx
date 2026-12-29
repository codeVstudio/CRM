import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  Calendar,
  FolderGit2,
  GitBranch,
  Lock,
  Save,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { getRoleDisplayLabel, resolveRole } from '@/lib/permissions';
import type { User } from '@/types/crm';
import { PageHeader } from '@/components/layout';
import { Avatar, Badge, Button, Input, useToastStore } from '@/components/ui';
import { ErrorState } from '@/components/feedback';

interface OwnHrProfile {
  id: number;
  person_type: string;
  department?: string | null;
  designation?: string | null;
  mentor_name?: string | null;
  assigned_project?: string | null;
  github_username?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  status: string;
}

function formatDateLabel(value?: string | null): string {
  if (!value) return '—';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return value;
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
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
  const roleLabel = getRoleDisplayLabel(profile);
  const githubUsername = hrProfile?.github_username || profile?.github_username || null;
  const assignedProject = hrProfile?.assigned_project || null;

  const hrDetailRows: Array<{ label: string; value: React.ReactNode }> = hrProfile
    ? [
        { label: 'Assigned Project', value: hrProfile.assigned_project || '—' },
        { label: 'Department', value: hrProfile.department || '—' },
        { label: 'Designation', value: hrProfile.designation || '—' },
        { label: 'Assigned Mentor', value: hrProfile.mentor_name || '—' },
        { label: 'Start Date', value: formatDateLabel(hrProfile.start_date) },
        { label: 'End Date', value: formatDateLabel(hrProfile.end_date) },
        {
          label: 'Status',
          value: (
            <Badge variant={hrProfile.status === 'active' ? 'success' : 'neutral'}>
              {hrProfile.status}
            </Badge>
          ),
        },
      ]
    : [];

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6 pb-10">
      <PageHeader
        title="My Profile"
        subtitle="Manage your personal information, role details, and account security."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Top Profile Banner Card */}
        <section className="lg:col-span-12 cv-card rounded-2xl p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
              <Avatar
                name={profile?.name || 'User'}
                src={profile?.avatar_url}
                size="lg"
                className="h-16 w-16 text-xl shadow-sm"
              />
              <div className="min-w-0 space-y-1.5">
                <h2 className="text-xl font-semibold text-cv-text-primary tracking-tight truncate">
                  {profile?.name || '—'}
                </h2>
                <p className="text-sm text-cv-text-muted truncate">{profile?.email || '—'}</p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Badge
                    variant={
                      role === 'super_admin' ? 'primary' : role === 'hr' ? 'warning' : 'neutral'
                    }
                  >
                    {roleLabel}
                  </Badge>
                  <Badge variant={profile?.status === 'active' ? 'success' : 'neutral'}>
                    {profile?.status || 'active'}
                  </Badge>
                  {profile?.created_at && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-cv-text-muted ml-1">
                      <Calendar size={12} />
                      Joined {formatDateLabel(profile.created_at)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {(assignedProject || githubUsername) && (
              <div className="flex flex-wrap items-center md:justify-end gap-2.5 shrink-0">
                {assignedProject && (
                  <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-cv-surface-subtle border border-cv-border text-xs">
                    <FolderGit2 size={14} className="text-cv-primary shrink-0" />
                    <div className="leading-tight">
                      <span className="block text-[10px] uppercase tracking-wider text-cv-text-muted">
                        Project
                      </span>
                      <span className="font-semibold text-cv-text-primary">{assignedProject}</span>
                    </div>
                  </div>
                )}
                {githubUsername && (
                  <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-cv-surface-subtle border border-cv-border text-xs">
                    <GitBranch size={14} className="text-cv-primary shrink-0" />
                    <div className="leading-tight">
                      <span className="block text-[10px] uppercase tracking-wider text-cv-text-muted">
                        GitHub
                      </span>
                      <span className="font-mono font-semibold text-cv-text-primary">
                        @{githubUsername.replace(/^@/, '')}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Left Column — Personal Information */}
        <section className="lg:col-span-7 cv-card rounded-2xl p-6 flex flex-col">
          <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-cv-border/60">
            <span className="w-8 h-8 rounded-xl bg-cv-primary-light text-cv-primary flex items-center justify-center shrink-0">
              <UserIcon size={15} />
            </span>
            <div>
              <h3 className="text-base font-semibold text-cv-text-primary">Personal Information</h3>
              <p className="text-xs text-cv-text-muted">
                Update your display name and contact number across the workspace.
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="flex flex-col flex-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Full Name"
                required
                disabled={loading}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Input label="Email Address" disabled value={profile?.email || ''} />
              <Input
                label="Phone Number"
                disabled={loading}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
              />
              <Input label="Account Role" disabled value={roleLabel} />

              <div className="sm:col-span-2 space-y-1.5 pt-1">
                <span className="block text-xs font-medium text-cv-text-secondary">
                  GitHub Username
                </span>
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-cv-border bg-cv-surface-subtle">
                  <div className="flex items-center gap-2 min-w-0">
                    <GitBranch size={14} className="text-cv-text-muted shrink-0" />
                    {githubUsername ? (
                      <span className="text-sm font-mono font-medium text-cv-text-primary truncate">
                        @{githubUsername.replace(/^@/, '')}
                      </span>
                    ) : (
                      <span className="text-xs text-cv-text-muted truncate">
                        Not assigned yet — contact HR or a Co-Founder
                      </span>
                    )}
                  </div>
                  <Badge variant={githubUsername ? 'success' : 'neutral'}>
                    {githubUsername ? 'Linked' : 'Read-only'}
                  </Badge>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-5 mt-6 border-t border-cv-border/60">
              <Button type="submit" loading={saving} icon={<Save size={14} />}>
                Save Profile
              </Button>
            </div>
          </form>
        </section>

        {/* Right Column — Internship/Employment Details + Security & Password */}
        <div className="lg:col-span-5 space-y-6">
          {hrProfile && (
            <section className="cv-card rounded-2xl p-6">
              <div className="flex items-center gap-2.5 pb-4 mb-2 border-b border-cv-border/60">
                <span className="w-8 h-8 rounded-xl bg-cv-primary-light text-cv-primary flex items-center justify-center shrink-0">
                  <Briefcase size={15} />
                </span>
                <div>
                  <h3 className="text-base font-semibold text-cv-text-primary">
                    {hrProfile.person_type === 'intern'
                      ? 'Internship Details'
                      : 'Employment Details'}
                  </h3>
                  <p className="text-xs text-cv-text-muted">
                    Managed by HR and workspace administrators.
                  </p>
                </div>
              </div>

              <div className="flex flex-col divide-y divide-cv-border/60">
                {hrDetailRows.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-4 py-2.5 text-sm"
                  >
                    <span className="text-cv-text-muted shrink-0">{row.label}</span>
                    <span className="font-medium text-cv-text-primary text-right truncate">
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="cv-card rounded-2xl p-6">
            <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-cv-border/60">
              <span className="w-8 h-8 rounded-xl bg-cv-primary-light text-cv-primary flex items-center justify-center shrink-0">
                <Lock size={15} />
              </span>
              <div>
                <h3 className="text-base font-semibold text-cv-text-primary">
                  Security &amp; Password
                </h3>
                <p className="text-xs text-cv-text-muted">
                  Choose a strong password with at least 8 characters.
                </p>
              </div>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-4">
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

              <div className="flex justify-end pt-3 border-t border-cv-border/60">
                <Button type="submit" loading={changingPwd} icon={<Lock size={14} />}>
                  Update Password
                </Button>
              </div>
            </form>

            <Link
              to="/settings"
              className="mt-4 flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-cv-surface-subtle border border-cv-border hover:border-cv-primary/60 transition-colors text-xs"
            >
              <span className="inline-flex items-center gap-2 text-cv-text-secondary font-medium">
                <ShieldCheck size={14} className="text-cv-primary shrink-0" />
                Manage Google Authenticator (2FA)
              </span>
              <ArrowRight size={13} className="text-cv-text-muted shrink-0" />
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
