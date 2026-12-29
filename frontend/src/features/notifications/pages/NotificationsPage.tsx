import { useEffect, useState, useCallback } from 'react';
import { Bell, Check, SlidersHorizontal } from 'lucide-react';
import { api } from '@/lib/api';
import { formatRelativeTime } from '@/lib/formatters';
import { useAuthStore } from '@/store/auth';
import { resolveRole } from '@/lib/permissions';
import { useNotificationStore, type AppNotification } from '@/store/notifications';
import { PageHeader } from '@/components/layout';
import { Button, Modal, Switch, useToastStore } from '@/components/ui';
import { ErrorState } from '@/components/feedback';

interface NotifPrefs {
  in_app: boolean;
  email_digest: boolean;
  deal_alerts: boolean;
  invoice_alerts: boolean;
}

export function NotificationsPage() {
  const user = useAuthStore((s) => s.user);
  const canSeeBusinessAlerts = resolveRole(user) !== 'user';
  const pushToast = useToastStore((s) => s.push);
  const { items, setNotifications, markRead } = useNotificationStore();

  const [prefsOpen, setPrefsOpen] = useState(false);
  const [prefs, setPrefs] = useState<NotifPrefs>({
    in_app: true,
    email_digest: true,
    deal_alerts: true,
    invoice_alerts: true,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nRes, pRes] = await Promise.all([
        api.get<AppNotification[]>('/notifications'),
        api.get<NotifPrefs>('/notifications/preferences'),
      ]);
      setNotifications(nRes);
      setPrefs(pRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  }, [setNotifications]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const updatePref = async (key: keyof NotifPrefs, val: boolean) => {
    const next = { ...prefs, [key]: val };
    setPrefs(next);
    try {
      await api.put('/notifications/preferences', next);
      pushToast({ title: 'Notification preferences saved', variant: 'success' });
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : 'Failed to save preferences',
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications Center"
        subtitle="Real-time workspace alerts and delivery preferences."
        actions={
          <Button
            variant="outline"
            size="sm"
            icon={<SlidersHorizontal size={14} />}
            onClick={() => setPrefsOpen(true)}
          >
            Preferences
          </Button>
        }
      />

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : (
        <div className="space-y-3">
          {loading ? (
            <div className="cv-card p-6 text-sm text-cv-text-muted">Loading notifications...</div>
          ) : items.length === 0 ? (
            <div className="cv-card p-8 text-center text-sm text-cv-text-muted">All caught up!</div>
          ) : (
            items.map((n) => (
              <div key={n.id} className="cv-card p-4 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <span className="p-2 rounded-xl bg-cv-primary-light text-cv-primary">
                    <Bell size={15} />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-cv-text-primary">{n.title}</p>
                    <p className="text-xs text-cv-text-secondary mt-0.5">{n.body}</p>
                    <p className="text-[11px] font-mono text-cv-text-muted mt-1">
                      {formatRelativeTime(n.created_at)}
                    </p>
                  </div>
                </div>
                {!n.is_read && (
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<Check size={13} />}
                    onClick={async () => {
                      markRead(n.id);
                      await api.patch(`/notifications/${n.id}/read`);
                    }}
                  >
                    Read
                  </Button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      <Modal
        isOpen={prefsOpen}
        onClose={() => setPrefsOpen(false)}
        title="Notification Preferences"
        description="Choose how and when you receive workspace alerts."
      >
        <div className="space-y-4">
          <Switch
            label="In-App Alerts"
            checked={prefs.in_app}
            onChange={(v) => void updatePref('in_app', v)}
          />
          <Switch
            label="Daily Email Digest"
            checked={prefs.email_digest}
            onChange={(v) => void updatePref('email_digest', v)}
          />
          {canSeeBusinessAlerts && (
            <>
              <Switch
                label="Deal At-Risk Alerts"
                checked={prefs.deal_alerts}
                onChange={(v) => void updatePref('deal_alerts', v)}
              />
              <Switch
                label="Invoice Due Alerts"
                checked={prefs.invoice_alerts}
                onChange={(v) => void updatePref('invoice_alerts', v)}
              />
            </>
          )}
          <div className="flex justify-end pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setPrefsOpen(false)}>
              Done
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
