import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Briefcase,
  Calendar,
  Check,
  CheckSquare,
  FileText,
  GitCommitHorizontal,
  MessageSquare,
  SlidersHorizontal,
  UserCheck,
} from 'lucide-react';
import { api } from '@/lib/api';
import { formatRelativeTime } from '@/lib/formatters';
import { useAuthStore } from '@/store/auth';
import { resolveRole } from '@/lib/permissions';
import { useNotificationStore, type AppNotification } from '@/store/notifications';
import { PageHeader } from '@/components/layout';
import { Badge, Button, Modal, Switch, useToastStore, type BadgeVariant } from '@/components/ui';
import { ErrorState } from '@/components/feedback';

interface NotifPrefs {
  in_app: boolean;
  email_digest: boolean;
  deal_alerts: boolean;
  invoice_alerts: boolean;
}

function getCategoryMeta(category?: string): {
  label: string;
  variant: BadgeVariant;
  icon: React.ReactNode;
} {
  switch ((category || 'system').toLowerCase()) {
    case 'task':
      return { label: 'Task', variant: 'primary', icon: <CheckSquare size={15} /> };
    case 'standup':
      return { label: 'Standup', variant: 'success', icon: <GitCommitHorizontal size={15} /> };
    case 'hr':
    case 'leave':
      return { label: 'HR / Leave', variant: 'warning', icon: <UserCheck size={15} /> };
    case 'project':
      return { label: 'Project', variant: 'primary', icon: <Briefcase size={15} /> };
    case 'calendar':
      return { label: 'Calendar', variant: 'neutral', icon: <Calendar size={15} /> };
    case 'file':
      return { label: 'File', variant: 'neutral', icon: <FileText size={15} /> };
    case 'message':
      return { label: 'Message', variant: 'success', icon: <MessageSquare size={15} /> };
    default:
      return { label: 'System', variant: 'neutral', icon: <Bell size={15} /> };
  }
}

export function NotificationsPage() {
  const navigate = useNavigate();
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
            items.map((n) => {
              const meta = getCategoryMeta(n.category);
              return (
                <div
                  key={n.id}
                  onClick={async () => {
                    if (!n.is_read) {
                      markRead(n.id);
                      await api.patch(`/notifications/${n.id}/read`).catch(() => undefined);
                    }
                    if (n.link) {
                      navigate(n.link);
                    }
                  }}
                  className={`cv-card p-4 flex items-start justify-between gap-4 cursor-pointer hover:border-cv-primary/50 transition-colors${!n.is_read ? ' border-cv-primary/40' : ''}`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="p-2 rounded-xl bg-cv-primary-light text-cv-primary shrink-0">
                      {meta.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-cv-text-primary">{n.title}</p>
                        <Badge variant={meta.variant}>{meta.label}</Badge>
                        {!n.is_read && (
                          <span className="w-2 h-2 rounded-full bg-cv-primary shrink-0" aria-label="Unread" />
                        )}
                      </div>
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
                      onClick={async (e) => {
                        e.stopPropagation();
                        markRead(n.id);
                        await api.patch(`/notifications/${n.id}/read`);
                      }}
                    >
                      Read
                    </Button>
                  )}
                </div>
              );
            })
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
          <div className="flex flex-col divide-y divide-cv-border">
            <div className="flex items-center justify-between gap-4 py-3.5">
              <div className="min-w-0">
                <p className="font-medium text-sm text-cv-text-primary">In-App Alerts</p>
                <p className="text-xs text-cv-text-muted">
                  Show real-time alerts in the bell menu and Notifications Center.
                </p>
              </div>
              <div className="shrink-0">
                <Switch
                  checked={prefs.in_app}
                  onChange={(v) => void updatePref('in_app', v)}
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 py-3.5">
              <div className="min-w-0">
                <p className="font-medium text-sm text-cv-text-primary">Daily Email Digest</p>
                <p className="text-xs text-cv-text-muted">
                  Receive a daily summary of pending tasks and updates.
                </p>
              </div>
              <div className="shrink-0">
                <Switch
                  checked={prefs.email_digest}
                  onChange={(v) => void updatePref('email_digest', v)}
                />
              </div>
            </div>

            {canSeeBusinessAlerts && (
              <>
                <div className="flex items-center justify-between gap-4 py-3.5">
                  <div className="min-w-0">
                    <p className="font-medium text-sm text-cv-text-primary">Deal At-Risk Alerts</p>
                    <p className="text-xs text-cv-text-muted">
                      Notify when a pipeline deal has no recent activity.
                    </p>
                  </div>
                  <div className="shrink-0">
                    <Switch
                      checked={prefs.deal_alerts}
                      onChange={(v) => void updatePref('deal_alerts', v)}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 py-3.5">
                  <div className="min-w-0">
                    <p className="font-medium text-sm text-cv-text-primary">Invoice Due Alerts</p>
                    <p className="text-xs text-cv-text-muted">
                      Notify ahead of upcoming or overdue client invoices.
                    </p>
                  </div>
                  <div className="shrink-0">
                    <Switch
                      checked={prefs.invoice_alerts}
                      onChange={(v) => void updatePref('invoice_alerts', v)}
                    />
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="flex justify-end pt-2 border-t border-cv-border">
            <Button type="button" variant="outline" size="sm" onClick={() => setPrefsOpen(false)}>
              Done
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
