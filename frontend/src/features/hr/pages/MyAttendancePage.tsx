import { useEffect, useState, useCallback } from 'react';
import { Clock, LogIn, LogOut, RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/layout';
import { DataTable, type DataTableColumn } from '@/components/data';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  EmptyState,
  Input,
  Skeleton,
  StatCard,
  useToastStore,
} from '@/components/ui';
import { ErrorState } from '@/components/feedback';

interface OwnProfileSummary {
  id: number;
  person_type: string;
  full_name: string;
  department?: string | null;
  designation?: string | null;
}

interface AttendanceRecord {
  id: number;
  attendance_date: string;
  status: string;
  check_in?: string | null;
  check_out?: string | null;
  notes?: string | null;
}

interface MyAttendanceResponse {
  profile: OwnProfileSummary | null;
  today_date: string;
  today: AttendanceRecord | null;
  records: AttendanceRecord[];
}

export function MyAttendancePage() {
  const pushToast = useToastStore((s) => s.push);
  const [data, setData] = useState<MyAttendanceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<MyAttendanceResponse>('/hr/my-attendance');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load attendance');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleClock = async (action: 'check-in' | 'check-out') => {
    setSubmitting(true);
    try {
      await api.post(`/hr/my-attendance/${action}`, { notes: notes.trim() || null });
      setNotes('');
      pushToast({
        title: action === 'check-in' ? 'Clocked in for today' : 'Clocked out for today',
        variant: 'success',
      });
      await loadData();
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : `Could not ${action.replace('-', ' ')}`,
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const records = data?.records || [];
  const presentCount = records.filter((r) => r.status === 'present').length;
  const lateCount = records.filter((r) => r.status === 'late').length;
  const absentCount = records.filter((r) => r.status === 'absent').length;
  const today = data?.today;

  const columns: DataTableColumn<AttendanceRecord>[] = [
    {
      key: 'date',
      header: 'Date',
      render: (r) => <span className="font-mono text-xs text-cv-text-primary">{r.attendance_date}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <Badge variant={r.status === 'present' ? 'success' : r.status === 'absent' ? 'danger' : 'warning'}>
          {r.status.replace(/_/g, ' ')}
        </Badge>
      ),
    },
    {
      key: 'check_in',
      header: 'Clock In',
      render: (r) => <span className="font-mono text-xs text-cv-text-secondary">{r.check_in || '—'}</span>,
    },
    {
      key: 'check_out',
      header: 'Clock Out',
      render: (r) => <span className="font-mono text-xs text-cv-text-secondary">{r.check_out || '—'}</span>,
    },
    {
      key: 'notes',
      header: 'Notes',
      render: (r) => <span className="text-xs text-cv-text-muted">{r.notes || '—'}</span>,
    },
  ];

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Attendance"
        subtitle="Clock in and out for today (IST) and review your monthly attendance log."
        actions={
          <Button variant="outline" size="sm" icon={<RefreshCw size={14} />} onClick={() => void loadData()}>
            Refresh
          </Button>
        }
      />

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="cv-card p-5 space-y-2">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-7 w-14" />
              </div>
            ))}
          </div>
          <div className="cv-card p-6"><Skeleton className="h-24 w-full" /></div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Today's Status" value={today ? today.status.toUpperCase() : 'NOT CLOCKED IN'} />
            <StatCard label="Present Days" value={presentCount} />
            <StatCard label="Late Days" value={lateCount} />
            <StatCard label="Absent Days" value={absentCount} />
          </div>

          <Card>
            <CardHeader
              title={`Today's Check-In (${data?.today_date || ''})`}
              subtitle={
                data?.profile
                  ? 'Mark your daily start and end times accurately.'
                  : 'No HR profile is linked to your account yet.'
              }
              icon={<Clock size={18} className="text-cv-primary" />}
              action={
                today?.check_out ? (
                  <Badge variant="success">Completed</Badge>
                ) : today?.check_in ? (
                  <Badge variant="primary">Clocked In</Badge>
                ) : (
                  <Badge variant="neutral">Pending</Badge>
                )
              }
            />
            <CardContent className="space-y-4">
              {!data?.profile ? (
                <div className="flex items-start gap-3 p-4 rounded-2xl bg-cv-warning-light/60 border border-cv-warning/30 text-sm text-cv-text-primary">
                  <AlertCircle size={18} className="text-cv-warning shrink-0 mt-0.5" />
                  <p>Your account does not have an HR profile linked yet. Contact HR to enable daily clock-in.</p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 rounded-2xl bg-cv-surface-subtle border border-cv-border">
                      <p className="text-xs text-cv-text-muted">Clock-In Time</p>
                      <p className="text-xl font-mono font-semibold text-cv-text-primary mt-1">
                        {today?.check_in || '—'}
                      </p>
                    </div>
                    <div className="p-4 rounded-2xl bg-cv-surface-subtle border border-cv-border">
                      <p className="text-xs text-cv-text-muted">Clock-Out Time</p>
                      <p className="text-xl font-mono font-semibold text-cv-text-primary mt-1">
                        {today?.check_out || '—'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
                    <div className="flex-1">
                      <Input
                        label="Optional Note"
                        placeholder="e.g. Working remote / joining afternoon sync"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button
                        icon={<LogIn size={15} />}
                        loading={submitting}
                        disabled={Boolean(today?.check_in)}
                        onClick={() => void handleClock('check-in')}
                      >
                        Clock In
                      </Button>
                      <Button
                        variant="outline"
                        icon={<LogOut size={15} />}
                        loading={submitting}
                        disabled={!today?.check_in || Boolean(today?.check_out)}
                        onClick={() => void handleClock('check-out')}
                      >
                        Clock Out
                      </Button>
                    </div>
                  </div>

                  {today?.check_out && (
                    <p className="inline-flex items-center gap-1.5 text-xs text-cv-success">
                      <CheckCircle2 size={14} />
                      Attendance logged for today ({today.check_in} – {today.check_out}).
                    </p>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Attendance History" icon={<Clock size={16} className="text-cv-primary" />} />
            <CardContent>
              {records.length === 0 ? (
                <EmptyState
                  icon={<Clock size={24} />}
                  title="No attendance records yet"
                  description="Your daily clock-in and clock-out logs will appear here."
                />
              ) : (
                <DataTable data={records} columns={columns} keyField={(r) => r.id} />
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
