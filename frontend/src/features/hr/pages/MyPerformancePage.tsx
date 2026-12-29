import { useEffect, useState, useCallback } from 'react';
import { Award, RefreshCw, Star } from 'lucide-react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/layout';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  EmptyState,
  Skeleton,
  StatCard,
} from '@/components/ui';
import { ErrorState } from '@/components/feedback';

interface EvaluationRow {
  id: number;
  evaluation_type: string;
  period: string;
  rating: number;
  feedback?: string | null;
  status: string;
  created_at?: string;
}

interface MyPerformanceResponse {
  profile: { id: number; full_name: string; person_type: string } | null;
  evaluations: EvaluationRow[];
}

export function MyPerformancePage() {
  const [data, setData] = useState<MyPerformanceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<MyPerformanceResponse>('/hr/my-performance');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load performance feedback');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const evaluations = data?.evaluations || [];
  const avgRating = evaluations.length
    ? (evaluations.reduce((sum, e) => sum + (e.rating || 0), 0) / evaluations.length).toFixed(1)
    : '—';

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Performance & Feedback"
        subtitle="Mentor evaluations, periodic review scores, and feedback notes shared with you."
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
          <div className="grid grid-cols-2 gap-4">
            <div className="cv-card p-5"><Skeleton className="h-12 w-24" /></div>
            <div className="cv-card p-5"><Skeleton className="h-12 w-24" /></div>
          </div>
          <div className="cv-card p-6"><Skeleton className="h-24 w-full" /></div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4">
            <StatCard label="Total Evaluations" value={evaluations.length} />
            <StatCard label="Average Score" value={avgRating === '—' ? '—' : `${avgRating} / 5`} />
          </div>

          <Card>
            <CardHeader
              title="Mentor & HR Feedback"
              icon={<Award size={18} className="text-cv-primary" />}
            />
            <CardContent>
              {evaluations.length === 0 ? (
                <EmptyState
                  icon={<Award size={24} />}
                  title="No evaluations yet"
                  description="Your periodic review scores and mentor feedback will appear here once shared by HR."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {evaluations.map((ev) => (
                    <div key={ev.id} className="p-4 rounded-2xl border border-cv-border bg-cv-surface-subtle space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-cv-text-primary">{ev.period}</p>
                          <p className="text-[11px] uppercase tracking-wider font-mono text-cv-text-muted">
                            {ev.evaluation_type}
                          </p>
                        </div>
                        <Badge variant={ev.rating >= 4 ? 'success' : ev.rating >= 3 ? 'primary' : 'warning'}>
                          <span className="inline-flex items-center gap-1">
                            <Star size={11} />
                            {ev.rating} / 5
                          </span>
                        </Badge>
                      </div>
                      <p className="text-xs text-cv-text-secondary leading-relaxed">
                        {ev.feedback || 'No written feedback provided for this cycle.'}
                      </p>
                      <div className="pt-2 border-t border-cv-border flex justify-between items-center text-[11px] text-cv-text-muted">
                        <span>Status</span>
                        <span className="capitalize font-medium text-cv-text-primary">{ev.status}</span>
                      </div>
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
