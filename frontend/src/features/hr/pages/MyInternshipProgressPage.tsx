import { useEffect, useState, useCallback } from 'react';
import { GraduationCap, Send, RefreshCw, AlertCircle, TrendingUp } from 'lucide-react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/layout';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  EmptyState,
  Input,
  Progress,
  Select,
  Skeleton,
  Textarea,
  useToastStore,
} from '@/components/ui';
import { ErrorState } from '@/components/feedback';

interface ProgressProfile {
  id: number;
  person_type: string;
  full_name: string;
  department?: string | null;
  mentor_name?: string | null;
  assigned_project?: string | null;
  start_date?: string | null;
  end_date?: string | null;
}

interface MilestoneRow {
  id: number;
  milestone_title: string;
  task_completion_pct: number;
  mentor_feedback?: string | null;
  status: string;
  review_date?: string | null;
}

interface MyProgressResponse {
  profile: ProgressProfile | null;
  milestones: MilestoneRow[];
}

export function MyInternshipProgressPage() {
  const pushToast = useToastStore((s) => s.push);
  const [data, setData] = useState<MyProgressResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [pct, setPct] = useState('50');
  const [statusVal, setStatusVal] = useState('in_progress');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<MyProgressResponse>('/hr/my-progress');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load internship progress');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      await api.post('/hr/my-progress', {
        milestone_title: title.trim(),
        task_completion_pct: Number(pct) || 0,
        status: statusVal,
        notes: notes.trim() || null,
      });
      setTitle('');
      setPct('50');
      setStatusVal('in_progress');
      setNotes('');
      pushToast({ title: 'Weekly progress update submitted', variant: 'success' });
      await loadData();
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : 'Could not submit progress update',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const profile = data?.profile;
  const milestones = data?.milestones || [];
  const avgPct = milestones.length
    ? Math.round(milestones.reduce((acc, m) => acc + (m.task_completion_pct || 0), 0) / milestones.length)
    : 0;

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Internship Progress"
        subtitle="Track your weekly internship milestones, mentor details, and completion percentage."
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
          <Skeleton className="h-5 w-52" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : (
        <>
          {/* Mentor & Project Summary Banner */}
          <Card>
            <CardHeader
              title="Internship Overview"
              subtitle="Your assigned mentor, project, and cohort dates."
              icon={<GraduationCap size={18} className="text-cv-primary" />}
              action={<Badge variant="primary">{avgPct}% Avg Completion</Badge>}
            />
            <CardContent>
              {!profile ? (
                <div className="flex items-start gap-3 p-4 rounded-2xl bg-cv-warning-light/60 border border-cv-warning/30 text-sm text-cv-text-primary">
                  <AlertCircle size={18} className="text-cv-warning shrink-0 mt-0.5" />
                  <p>No intern HR profile is linked to your account yet. Contact HR to configure your mentor and dates.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-cv-surface-subtle border border-cv-border">
                    <p className="text-cv-text-muted">Mentor</p>
                    <p className="text-sm font-semibold text-cv-text-primary mt-0.5">
                      {profile.mentor_name || 'Unassigned'}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-cv-surface-subtle border border-cv-border">
                    <p className="text-cv-text-muted">Assigned Project</p>
                    <p className="text-sm font-semibold text-cv-text-primary mt-0.5">
                      {profile.assigned_project || '—'}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-cv-surface-subtle border border-cv-border">
                    <p className="text-cv-text-muted">Department</p>
                    <p className="text-sm font-semibold text-cv-text-primary mt-0.5">
                      {profile.department || '—'}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-cv-surface-subtle border border-cv-border">
                    <p className="text-cv-text-muted">Duration</p>
                    <p className="text-sm font-semibold text-cv-text-primary mt-0.5 font-mono">
                      {profile.start_date || '—'} → {profile.end_date || '—'}
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Submit Weekly Update */}
          {profile && (
            <Card>
              <CardHeader
                title="Submit Weekly Progress Update"
                subtitle="Log milestones you completed or are working on this week."
                icon={<TrendingUp size={16} className="text-cv-primary" />}
              />
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-1">
                      <Input
                        label="Milestone Title"
                        required
                        placeholder="e.g. Week 3: REST API Integration"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                      />
                    </div>
                    <Input
                      label="Completion (%)"
                      type="number"
                      min={0}
                      max={100}
                      required
                      value={pct}
                      onChange={(e) => setPct(e.target.value)}
                    />
                    <Select
                      label="Status"
                      value={statusVal}
                      onChange={(e) => setStatusVal(e.target.value)}
                      options={[
                        { value: 'pending', label: 'Pending' },
                        { value: 'in_progress', label: 'In Progress' },
                        { value: 'completed', label: 'Completed' },
                      ]}
                    />
                  </div>
                  <Textarea
                    label="Progress Notes / Summary"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Key learnings, PRs shipped, or items to review with your mentor..."
                  />
                  <div className="flex justify-end">
                    <Button type="submit" loading={submitting} icon={<Send size={14} />}>
                      Submit Update
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Milestones List */}
          <Card>
            <CardHeader title="Weekly Milestones" icon={<GraduationCap size={16} className="text-cv-primary" />} />
            <CardContent>
              {milestones.length === 0 ? (
                <EmptyState
                  icon={<GraduationCap size={24} />}
                  title="No milestones recorded yet"
                  description="Your weekly internship updates and mentor reviews will appear here."
                />
              ) : (
                <div className="space-y-3">
                  {milestones.map((m) => (
                    <div key={m.id} className="p-4 rounded-2xl border border-cv-border bg-cv-surface-subtle space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-cv-text-primary">{m.milestone_title}</p>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono text-cv-text-muted">
                            {m.review_date || '—'}
                          </span>
                          <Badge variant={m.status === 'completed' ? 'success' : 'neutral'}>
                            {m.status.replace(/_/g, ' ')}
                          </Badge>
                        </div>
                      </div>
                      <Progress value={m.task_completion_pct} />
                      <p className="text-xs text-cv-text-muted">{m.task_completion_pct}% complete</p>
                      {m.mentor_feedback && (
                        <p className="text-xs text-cv-text-secondary bg-cv-surface p-3 rounded-xl border border-cv-border">
                          {m.mentor_feedback}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
