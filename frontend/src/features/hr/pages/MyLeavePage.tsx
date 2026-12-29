import { useEffect, useState, useCallback } from 'react';
import { CalendarOff, Send, RefreshCw, AlertCircle } from 'lucide-react';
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
  Select,
  Skeleton,
  StatCard,
  Textarea,
  useToastStore,
} from '@/components/ui';
import { ErrorState } from '@/components/feedback';

interface LeaveRequestRow {
  id: number;
  leave_type: string;
  start_date: string;
  end_date: string;
  days: number;
  reason?: string | null;
  status: string;
  created_at?: string;
}

interface MyLeaveResponse {
  profile: { id: number; person_type: string; full_name: string } | null;
  requests: LeaveRequestRow[];
}

function getTodayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

const LEAVE_LABELS: Record<string, string> = {
  sick: 'Sick Leave',
  casual: 'Casual Leave',
  exam: 'Exam / College Leave',
  personal: 'Personal Leave',
  paid: 'Paid Leave',
  unpaid: 'Unpaid Leave',
};

export function MyLeavePage() {
  const pushToast = useToastStore((s) => s.push);
  const [data, setData] = useState<MyLeaveResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [leaveType, setLeaveType] = useState('casual');
  const [startDate, setStartDate] = useState(getTodayISO());
  const [endDate, setEndDate] = useState(getTodayISO());
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<MyLeaveResponse>('/hr/my-leave');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load leave requests');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/hr/my-leave', {
        leave_type: leaveType,
        start_date: startDate,
        end_date: endDate,
        reason: reason.trim() || null,
      });
      setReason('');
      pushToast({ title: 'Leave request submitted for HR review', variant: 'success' });
      await loadData();
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : 'Could not submit leave request',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const requests = data?.requests || [];
  const pendingCount = requests.filter((r) => r.status === 'pending').length;
  const approvedCount = requests.filter((r) => r.status === 'approved').length;
  const rejectedCount = requests.filter((r) => r.status === 'rejected').length;

  const columns: DataTableColumn<LeaveRequestRow>[] = [
    {
      key: 'type',
      header: 'Leave Type',
      render: (r) => (
        <span className="text-sm font-medium text-cv-text-primary">
          {LEAVE_LABELS[r.leave_type] || r.leave_type}
        </span>
      ),
    },
    {
      key: 'dates',
      header: 'Dates',
      render: (r) => (
        <span className="font-mono text-xs text-cv-text-secondary">
          {r.start_date} → {r.end_date} ({r.days}d)
        </span>
      ),
    },
    {
      key: 'reason',
      header: 'Reason',
      render: (r) => <span className="text-xs text-cv-text-muted">{r.reason || '—'}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <Badge
          variant={
            r.status === 'approved' ? 'success' : r.status === 'rejected' ? 'danger' : 'warning'
          }
        >
          {r.status.charAt(0).toUpperCase() + r.status.slice(1)}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Leave Requests"
        subtitle="Apply for time off and track approval status from HR."
        actions={
          <Button variant="outline" size="sm" icon={<RefreshCw size={14} />} onClick={() => void loadData()}>
            Refresh
          </Button>
        }
      />

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : loading ? (
        <div className="cv-card p-6 space-y-3">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-4">
            <StatCard label="Pending" value={pendingCount} />
            <StatCard label="Approved" value={approvedCount} />
            <StatCard label="Rejected" value={rejectedCount} />
          </div>

          <Card>
            <CardHeader
              title="Apply for Leave"
              subtitle="Leave requests start as Pending until reviewed by HR."
              icon={<CalendarOff size={18} className="text-cv-primary" />}
            />
            <CardContent>
              {!data?.profile ? (
                <div className="flex items-start gap-3 p-4 rounded-2xl bg-cv-warning-light/60 border border-cv-warning/30 text-sm text-cv-text-primary">
                  <AlertCircle size={18} className="text-cv-warning shrink-0 mt-0.5" />
                  <p>Your account does not have an HR profile linked yet. Contact HR to enable leave requests.</p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Select
                      label="Leave Type"
                      value={leaveType}
                      onChange={(e) => setLeaveType(e.target.value)}
                      options={[
                        { value: 'sick', label: 'Sick Leave' },
                        { value: 'casual', label: 'Casual Leave' },
                        { value: 'exam', label: 'Exam / College Leave' },
                        { value: 'personal', label: 'Personal Leave' },
                      ]}
                    />
                    <Input
                      label="Start Date"
                      type="date"
                      required
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                    <Input
                      label="End Date"
                      type="date"
                      required
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                    />
                  </div>
                  <Textarea
                    label="Reason (optional)"
                    rows={2}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Share brief context for your leave request..."
                  />
                  <div className="flex justify-end">
                    <Button type="submit" loading={submitting} icon={<Send size={14} />}>
                      Submit Leave Request
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="My Leave History" icon={<CalendarOff size={16} className="text-cv-primary" />} />
            <CardContent>
              {requests.length === 0 ? (
                <EmptyState
                  icon={<CalendarOff size={24} />}
                  title="No leave requests yet"
                  description="Submitted leave requests and HR decisions will appear here."
                />
              ) : (
                <DataTable data={requests} columns={columns} keyField={(r) => r.id} />
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
