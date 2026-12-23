import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, GraduationCap, UserPlus, Clock, CalendarOff, ClipboardCheck, TrendingUp } from 'lucide-react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/layout';
import { StatCard, Button } from '@/components/ui';
import { ErrorState } from '@/components/feedback';

interface HrDashboardData {
  total_employees: number;
  total_interns: number;
  active_people: number;
  pending_candidates: number;
  today_attendance: { date: string; present: number; late: number; absent: number; total: number };
  pending_leaves: number;
  pending_onboarding: number;
  avg_internship_progress_pct: number;
}

export function HrDashboardPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<HrDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<HrDashboardData>('/hr/dashboard');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load HR dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (error) return <ErrorState description={error} onRetry={() => void load()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="HR Dashboard"
        subtitle="Employees, interns, recruitment pipeline, attendance, leave requests, onboarding, and internship progress."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => navigate('/hr/recruitment')}>Recruitment</Button>
            <Button size="sm" variant="outline" onClick={() => navigate('/hr/employees')}>Employees</Button>
            <Button size="sm" onClick={() => navigate('/hr/interns')}>Interns</Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Employees" value={loading ? '—' : String(data?.total_employees ?? 0)} icon={<Users size={16} />} />
        <StatCard label="Total Interns" value={loading ? '—' : String(data?.total_interns ?? 0)} icon={<GraduationCap size={16} />} />
        <StatCard label="Active People" value={loading ? '—' : String(data?.active_people ?? 0)} icon={<Users size={16} />} />
        <StatCard label="Pending Applications" value={loading ? '—' : String(data?.pending_candidates ?? 0)} icon={<UserPlus size={16} />} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Today Attendance"
          value={loading ? '—' : `${data?.today_attendance.present ?? 0} present`}
          icon={<Clock size={16} />}
        />
        <StatCard label="Pending Leave Requests" value={loading ? '—' : String(data?.pending_leaves ?? 0)} icon={<CalendarOff size={16} />} />
        <StatCard label="Pending Onboarding" value={loading ? '—' : String(data?.pending_onboarding ?? 0)} icon={<ClipboardCheck size={16} />} />
        <StatCard label="Avg Intern Progress" value={loading ? '—' : `${data?.avg_internship_progress_pct ?? 0}%`} icon={<TrendingUp size={16} />} />
      </div>
    </div>
  );
}
