import { useEffect, useState, useCallback } from 'react';
import { Save, Plus, ShieldCheck, Copy, CheckCircle2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useThemeStore } from '@/store/theme';
import { useUiStore } from '@/store/ui';
import { useAuthStore } from '@/store/auth';
import type { PipelineStage } from '@/types/crm';
import { PageHeader } from '@/components/layout';
import { Button, Input, Tabs, Switch, Badge, useToastStore } from '@/components/ui';

interface TotpSetupPayload {
  secret: string;
  otpauth_uri: string;
  qr_svg_data_uri: string;
}

export function SettingsV2Page() {
  const pushToast = useToastStore((s) => s.push);
  const { theme, toggleTheme } = useThemeStore();
  const { wallpaperDim, setWallpaperDim, companyName, accentColor, setBranding } = useUiStore();
  const { user, updateUser } = useAuthStore();

  const [tab, setTab] = useState('appearance');
  const [nameDraft, setNameDraft] = useState(companyName);
  const [accentDraft, setAccentDraft] = useState(accentColor);
  const [taxRate, setTaxRate] = useState('18');
  const [currency, setCurrency] = useState('INR');
  const [stages, setStages] = useState<PipelineStage[]>([]);
  const [newStageName, setNewStageName] = useState('');

  // Google Authenticator state
  const [setupData, setSetupData] = useState<TotpSetupPayload | null>(null);
  const [setupCode, setSetupCode] = useState('');
  const [disablePassword, setDisablePassword] = useState('');
  const [disableCode, setDisableCode] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const loadSettings = useCallback(async () => {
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
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const saveAppearance = async () => {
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
        title="Workspace Settings"
        subtitle="Configure appearance (wallpaper dim level, theme, accent), pipeline stages, scoring rules, and tax defaults."
        actions={
          <Button size="sm" icon={<Save size={14} />} onClick={() => void saveAppearance()}>
            Save Changes
          </Button>
        }
      />

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'appearance', label: 'Appearance & Brand' },
          { id: 'security', label: 'Security (Google Authenticator)' },
          { id: 'pipeline', label: 'Pipeline Stages' },
          { id: 'finance', label: 'Tax & Currency' },
        ]}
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
              onChange={(e) => setWallpaperDim(Number(e.target.value))}
              className="w-full accent-[var(--cv-accent)] cursor-pointer"
            />
            <p className="text-xs text-cv-text-muted">
              Controls the frosted dim overlay over the codeVstudio wallpaper (recommended 78–88%).
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Workspace Name" value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} />
            <Input label="Primary Accent Hex" type="color" value={accentDraft} onChange={(e) => setAccentDraft(e.target.value)} />
          </div>
        </div>
      )}

      {tab === 'security' && (
        <div className="cv-card p-6 space-y-5 max-w-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="p-2.5 rounded-2xl bg-cv-primary-light text-cv-primary">
                <ShieldCheck size={20} />
              </span>
              <div>
                <p className="text-sm font-semibold text-cv-text-primary">Google Authenticator (6-Digit App Code)</p>
                <p className="text-xs text-cv-text-muted">
                  Works with any account email—no Gmail login required.
                </p>
              </div>
            </div>
            <Badge variant={user?.two_factor_enabled ? 'success' : 'neutral'}>
              {user?.two_factor_enabled ? 'Enabled' : 'Not Enabled'}
            </Badge>
          </div>

          {!user?.two_factor_enabled ? (
            !setupData ? (
              <Button
                size="sm"
                loading={authLoading}
                onClick={async () => {
                  setAuthLoading(true);
                  try {
                    const res = await api.post<TotpSetupPayload>('/auth/google-authenticator/setup');
                    setSetupData(res);
                    setSetupCode('');
                  } catch (err) {
                    pushToast({ title: err instanceof Error ? err.message : 'Could not start setup', variant: 'error' });
                  } finally {
                    setAuthLoading(false);
                  }
                }}
              >
                Set Up Google Authenticator
              </Button>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setAuthLoading(true);
                  try {
                    await api.post('/auth/google-authenticator/verify-setup', { code: setupCode });
                    if (user) updateUser({ ...user, two_factor_enabled: true });
                    setSetupData(null);
                    setSetupCode('');
                    pushToast({ title: 'Google Authenticator enabled!', variant: 'success' });
                  } catch (err) {
                    pushToast({ title: err instanceof Error ? err.message : 'Invalid 6-digit code', variant: 'error' });
                  } finally {
                    setAuthLoading(false);
                  }
                }}
                className="space-y-4 pt-2 border-t border-cv-border"
              >
                <div className="flex flex-col sm:flex-row items-center gap-5">
                  <div className="p-3 rounded-2xl bg-white border border-cv-border shrink-0">
                    <img
                      src={setupData.qr_svg_data_uri}
                      alt="Google Authenticator QR Code"
                      className="w-40 h-40"
                    />
                  </div>
                  <div className="space-y-2.5 text-xs text-cv-text-secondary">
                    <p className="font-semibold text-cv-text-primary text-sm">
                      1. Scan this QR code in Google Authenticator
                    </p>
                    <p>
                      Open the <strong>Google Authenticator</strong> app on your phone, tap <strong>+</strong> → <strong>Scan a QR code</strong>.
                    </p>
                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-cv-surface-subtle border border-cv-border">
                      <span className="font-mono text-[11px] break-all flex-1">{setupData.secret}</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        icon={<Copy size={12} />}
                        onClick={() => {
                          void navigator.clipboard.writeText(setupData.secret);
                          pushToast({ title: 'Setup key copied', variant: 'info' });
                        }}
                      >
                        Copy
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <Input
                    label="2. Enter 6-digit code from app"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={setupCode}
                    onChange={(e) => setSetupCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="font-mono tracking-[0.25em]"
                  />
                  <div className="flex gap-2">
                    <Button type="button" variant="ghost" onClick={() => setSetupData(null)}>
                      Cancel
                    </Button>
                    <Button type="submit" loading={authLoading} disabled={setupCode.length !== 6}>
                      Verify & Enable
                    </Button>
                  </div>
                </div>
              </form>
            )
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setAuthLoading(true);
                try {
                  await api.post('/auth/google-authenticator/disable', {
                    password: disablePassword,
                    code: disableCode,
                  });
                  if (user) updateUser({ ...user, two_factor_enabled: false });
                  setDisablePassword('');
                  setDisableCode('');
                  pushToast({ title: 'Google Authenticator disabled', variant: 'info' });
                } catch (err) {
                  pushToast({ title: err instanceof Error ? err.message : 'Could not disable 2FA', variant: 'error' });
                } finally {
                  setAuthLoading(false);
                }
              }}
              className="space-y-4 pt-3 border-t border-cv-border"
            >
              <div className="flex items-center gap-2 text-xs text-cv-success font-medium">
                <CheckCircle2 size={15} />
                <span>Your account is protected with Google Authenticator 6-digit verification.</span>
              </div>
              <p className="text-xs text-cv-text-muted">To disable Google Authenticator, confirm your password and current 6-digit code:</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Current Password"
                  type="password"
                  required
                  value={disablePassword}
                  onChange={(e) => setDisablePassword(e.target.value)}
                />
                <Input
                  label="Current 6-Digit Code"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={disableCode}
                  onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="font-mono tracking-[0.25em]"
                />
              </div>
              <Button type="submit" variant="danger" size="sm" loading={authLoading}>
                Disable Google Authenticator
              </Button>
            </form>
          )}
        </div>
      )}

      {tab === 'pipeline' && (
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

      {tab === 'finance' && (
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
