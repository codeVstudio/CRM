import { useEffect, useState, useCallback, useRef } from 'react';
import { Save, Plus, Lock } from 'lucide-react';
import { api } from '@/lib/api';
import { useThemeStore } from '@/store/theme';
import { useUiStore } from '@/store/ui';
import { useAuthStore } from '@/store/auth';
import { resolveRole } from '@/lib/permissions';
import { GoogleAuthenticatorCard } from '@/features/auth';
import type { PipelineStage } from '@/types/crm';
import { PageHeader } from '@/components/layout';
import { Button, Input, Tabs, Switch, useToastStore } from '@/components/ui';

export function SettingsV2Page() {
  const pushToast = useToastStore((s) => s.push);
  const currentUser = useAuthStore((s) => s.user);
  const isSuperAdmin = resolveRole(currentUser) === 'super_admin';
  const { theme, toggleTheme } = useThemeStore();
  const { wallpaperDim, setWallpaperDim, companyName, accentColor, setBranding } = useUiStore();

  const [tab, setTab] = useState('appearance');
  const [nameDraft, setNameDraft] = useState(companyName);
  const [accentDraft, setAccentDraft] = useState(accentColor);
  const [taxRate, setTaxRate] = useState('18');
  const [currency, setCurrency] = useState('INR');
  const [stages, setStages] = useState<PipelineStage[]>([]);
  const [newStageName, setNewStageName] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPwd, setChangingPwd] = useState(false);
  const dimSaveTimerRef = useRef<number | null>(null);
  const pendingDimRef = useRef<number | null>(null);

  const persistDimToBackend = useCallback((nextDim: number) => {
    void api
      .put('/settings-v2/system', {
        category: 'appearance',
        settings: { wallpaper_dim: nextDim },
      })
      .catch(() => {
        // local preference remains persisted in user-scoped localStorage
      });
  }, []);

  useEffect(() => {
    return () => {
      if (dimSaveTimerRef.current !== null) {
        window.clearTimeout(dimSaveTimerRef.current);
        dimSaveTimerRef.current = null;
        if (pendingDimRef.current !== null) {
          persistDimToBackend(pendingDimRef.current);
          pendingDimRef.current = null;
        }
      }
    };
  }, [persistDimToBackend]);

  const handleWallpaperDimChange = (nextDim: number) => {
    if (!isSuperAdmin) return;
    setWallpaperDim(nextDim);
    pendingDimRef.current = nextDim;
    if (dimSaveTimerRef.current !== null) {
      window.clearTimeout(dimSaveTimerRef.current);
    }
    dimSaveTimerRef.current = window.setTimeout(() => {
      dimSaveTimerRef.current = null;
      pendingDimRef.current = null;
      persistDimToBackend(nextDim);
    }, 450);
  };

  const loadSettings = useCallback(async () => {
    if (!isSuperAdmin) return;
    try {
      const [sys, st] = await Promise.all([
        api.get<Record<string, unknown>>('/settings-v2/system'),
        api.get<PipelineStage[]>('/settings-v2/pipeline-stages'),
      ]);
      if (typeof sys.company_name === 'string') setNameDraft(sys.company_name);
      if (typeof sys.accent_color === 'string') setAccentDraft(sys.accent_color);
      if (typeof sys.default_tax_rate === 'number') setTaxRate(String(sys.default_tax_rate));
      if (typeof sys.default_currency === 'string') setCurrency(sys.default_currency);
      setStages(st);
    } catch {
      // ignore initial settings fetch failure
    }
  }, [isSuperAdmin]);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      pushToast({ title: 'New passwords do not match', variant: 'error' });
      return;
    }
    if (newPassword.length < 8) {
      pushToast({ title: 'Password must be at least 8 characters', variant: 'error' });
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
        title: err instanceof Error ? err.message : 'Failed to change password',
        variant: 'error',
      });
    } finally {
      setChangingPwd(false);
    }
  };

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const saveAppearance = async () => {
    if (dimSaveTimerRef.current !== null) {
      window.clearTimeout(dimSaveTimerRef.current);
      dimSaveTimerRef.current = null;
    }
    pendingDimRef.current = null;
    setBranding({ companyName: nameDraft, accentColor: accentDraft, wallpaperDim });
    await api.put('/settings-v2/system', {
      category: 'appearance',
      settings: {
        company_name: nameDraft,
        accent_color: accentDraft,
        wallpaper_dim: wallpaperDim,
        default_currency: currency,
        default_tax_rate: Number(taxRate) || 18,
      },
    });
    pushToast({ title: 'Workspace settings saved', variant: 'success' });
  };

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title={isSuperAdmin ? 'Workspace Settings' : 'Settings'}
        subtitle={
          isSuperAdmin
            ? 'Configure appearance (wallpaper dim level, theme, accent), pipeline stages, scoring rules, and tax defaults.'
            : 'Manage your preferences, password, and Google Authenticator two-factor security.'
        }
        actions={
          isSuperAdmin ? (
            <Button size="sm" icon={<Save size={14} />} onClick={() => void saveAppearance()}>
              Save Changes
            </Button>
          ) : undefined
        }
      />

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={
          isSuperAdmin
            ? [
                { id: 'appearance', label: 'Appearance & Brand' },
                { id: 'security', label: 'Security (Google Authenticator)' },
                { id: 'password', label: 'Password' },
                { id: 'pipeline', label: 'Pipeline Stages' },
                { id: 'finance', label: 'Tax & Currency' },
              ]
            : [
                { id: 'appearance', label: 'Preferences' },
                { id: 'security', label: 'Security (Google Authenticator)' },
                { id: 'password', label: 'Password' },
              ]
        }
      />

      {tab === 'appearance' && (
        <div className="cv-card p-6 space-y-6 max-w-2xl">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-cv-text-primary">Dark Mode</p>
              <p className="text-xs text-cv-text-muted">Switch between crisp white-blue light mode and deep navy dark mode.</p>
            </div>
            <Switch checked={theme === 'dark'} onChange={toggleTheme} />
          </div>

          {isSuperAdmin && (
            <>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="font-medium text-cv-text-primary">Wallpaper Dim Overlay</span>
                  <span className="font-mono text-cv-primary">{wallpaperDim}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={wallpaperDim}
                  onChange={(e) => handleWallpaperDimChange(Number(e.target.value))}
                  className="w-full accent-[var(--cv-accent)] cursor-pointer"
                />
                <p className="text-xs text-cv-text-muted">
                  Controls the frosted dim overlay over the codeVstudio wallpaper (0%–100% in both Dark and Light modes).
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="Workspace Name" value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} />
                <Input label="Primary Accent Hex" type="color" value={accentDraft} onChange={(e) => setAccentDraft(e.target.value)} />
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'security' && <GoogleAuthenticatorCard />}

      {tab === 'password' && (
        <form onSubmit={handleChangePassword} className="cv-card p-6 space-y-4 max-w-2xl">
          <div className="flex items-center gap-2 text-sm font-semibold text-cv-text-primary">
            <Lock size={16} className="text-cv-primary" />
            <span>Change Password</span>
          </div>
          <Input
            label="Current Password"
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="••••••••"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="New Password"
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min. 8 characters"
            />
            <Input
              label="Confirm New Password"
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" size="sm" loading={changingPwd}>
              Update Password
            </Button>
          </div>
        </form>
      )}

      {isSuperAdmin && tab === 'pipeline' && (
        <div className="cv-card p-6 space-y-4 max-w-2xl">
          <div className="flex gap-2">
            <div className="flex-1">
              <Input placeholder="New stage name (e.g. Security Review)" value={newStageName} onChange={(e) => setNewStageName(e.target.value)} />
            </div>
            <Button
              size="sm"
              icon={<Plus size={14} />}
              onClick={async () => {
                if (!newStageName.trim()) return;
                const slug = newStageName.toLowerCase().replace(/\s+/g, '_');
                await api.post('/settings-v2/pipeline-stages', {
                  name: newStageName,
                  slug,
                  order_index: stages.length + 1,
                  probability: 50,
                  color: '#0066FF',
                  max_age_days: 10,
                });
                setNewStageName('');
                pushToast({ title: 'Pipeline stage added', variant: 'success' });
                void loadSettings();
              }}
            >
              Add Stage
            </Button>
          </div>
          <div className="space-y-2">
            {stages.map((st) => (
              <div key={st.id} className="flex items-center justify-between p-3 rounded-xl bg-cv-surface-subtle border border-cv-border text-sm">
                <div className="flex items-center gap-2.5">
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: st.color }} />
                  <span className="font-medium">{st.name}</span>
                </div>
                <span className="font-mono text-xs text-cv-text-muted">{st.probability}% · {st.max_age_days}d warn</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {isSuperAdmin && tab === 'finance' && (
        <div className="cv-card p-6 space-y-4 max-w-2xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Default Currency" value={currency} onChange={(e) => setCurrency(e.target.value)} />
            <Input label="Default GST / Tax Rate (%)" type="number" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} />
          </div>
        </div>
      )}
    </div>
  );
}
