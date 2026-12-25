import { useState } from 'react';
import { ShieldCheck, Copy, CheckCircle2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { Button, Input, Badge, useToastStore } from '@/components/ui';

interface TotpSetupPayload {
  secret: string;
  otpauth_uri: string;
  qr_svg_data_uri: string;
}

interface GoogleAuthenticatorCardProps {
  onStatusChange?: (enabled: boolean) => void;
}

export function GoogleAuthenticatorCard({ onStatusChange }: GoogleAuthenticatorCardProps) {
  const pushToast = useToastStore((s) => s.push);
  const { user, updateUser } = useAuthStore();

  const [setupData, setSetupData] = useState<TotpSetupPayload | null>(null);
  const [setupCode, setSetupCode] = useState('');
  const [disablePassword, setDisablePassword] = useState('');
  const [disableCode, setDisableCode] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const isEnabled = Boolean(user?.two_factor_enabled);

  return (
    <div className="cv-card p-6 space-y-5 max-w-2xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="p-2.5 rounded-2xl bg-cv-primary-light text-cv-primary">
            <ShieldCheck size={20} />
          </span>
          <div>
            <p className="text-sm font-semibold text-cv-text-primary">
              Google Authenticator (6-Digit App Code)
            </p>
            <p className="text-xs text-cv-text-muted">
              Once enabled, every future sign-in requires your 6-digit code after password verification. Works with any email.
            </p>
          </div>
        </div>
        <Badge variant={isEnabled ? 'success' : 'neutral'}>
          {isEnabled ? 'Enabled' : 'Not Enabled'}
        </Badge>
      </div>

      {!isEnabled ? (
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
                pushToast({
                  title: err instanceof Error ? err.message : 'Could not start setup',
                  variant: 'error',
                });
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
                onStatusChange?.(true);
                setSetupData(null);
                setSetupCode('');
                pushToast({
                  title: 'Google Authenticator enabled! Your next login will require a 6-digit code.',
                  variant: 'success',
                });
              } catch (err) {
                pushToast({
                  title: err instanceof Error ? err.message : 'Invalid 6-digit code',
                  variant: 'error',
                });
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
                  Open the <strong>Google Authenticator</strong> app on your phone, tap <strong>+</strong> →{' '}
                  <strong>Scan a QR code</strong>.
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
              onStatusChange?.(false);
              setDisablePassword('');
              setDisableCode('');
              pushToast({ title: 'Google Authenticator disabled', variant: 'info' });
            } catch (err) {
              pushToast({
                title: err instanceof Error ? err.message : 'Could not disable 2FA',
                variant: 'error',
              });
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
          <p className="text-xs text-cv-text-muted">
            To disable Google Authenticator, confirm your password and current 6-digit code:
          </p>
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
  );
}
