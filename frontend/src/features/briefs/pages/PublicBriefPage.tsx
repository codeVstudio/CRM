import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { api } from '@/lib/api';
import { Wallpaper, Logo } from '@/components/brand';
import { Button, Input, Textarea } from '@/components/ui';

export function PublicBriefPage() {
  const { token } = useParams<{ token: string }>();
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({
    title: '',
    goals: '',
    scope: '',
    tech_stack: '',
    budget: '',
    deadline: '',
  });

  useEffect(() => {
    if (!token) return;
    api
      .get<{ title: string; goals?: string; overview?: string; tech_stack?: string; budget?: string; deadline?: string }>(
        `/public/brief/${token}`,
        { skipAuth: true }
      )
      .then((res) => {
        setForm({
          title: res.title || '',
          goals: res.goals || '',
          scope: res.overview || '',
          tech_stack: res.tech_stack || '',
          budget: res.budget || '',
          deadline: res.deadline || '',
        });
      })
      .catch(() => {});
  }, [token]);

  return (
    <div className="relative min-h-screen flex items-center justify-center p-4">
      <Wallpaper />
      <div className="relative z-10 w-full max-w-xl cv-glass-strong rounded-3xl p-8 space-y-6">
        <Logo variant="full" size="md" />
        {submitted ? (
          <div className="py-8 text-center space-y-2">
            <CheckCircle2 size={36} className="mx-auto text-cv-success" />
            <h1 className="text-2xl font-editorial font-semibold">Brief Submitted</h1>
            <p className="text-sm text-cv-text-secondary">
              Thank you! Our team is preparing your milestone proposal.
            </p>
          </div>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await api.post(`/public/brief/${token}`, form, { skipAuth: true });
              setSubmitted(true);
            }}
            className="space-y-4"
          >
            <h1 className="text-2xl font-editorial font-semibold">Project Intake Brief</h1>
            <Input label="Project Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <Textarea label="Product Goals" value={form.goals} onChange={(e) => setForm({ ...form, goals: e.target.value })} />
            <Textarea label="Scope & Key Features" value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })} />
            <Input label="Preferred Tech Stack" value={form.tech_stack} onChange={(e) => setForm({ ...form, tech_stack: e.target.value })} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input label="Budget (INR)" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} />
              <Input type="date" label="Target Deadline" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
            </div>
            <Button type="submit" className="w-full">
              Submit Project Brief
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
