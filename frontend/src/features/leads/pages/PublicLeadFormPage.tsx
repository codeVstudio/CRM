import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { api } from '@/lib/api';
import { Wallpaper, Logo } from '@/components/brand';
import { Button, Input, Textarea } from '@/components/ui';

export function PublicLeadFormPage() {
  const [params] = useSearchParams();
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    business_name: '',
    contact_name: '',
    email: '',
    phone: '',
    website_url: '',
    estimated_value: '350000',
    notes: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post(
        '/leads-v2/public-capture',
        {
          ...form,
          estimated_value: Number(form.estimated_value) || 250000,
          source: 'website',
          utm_source: params.get('utm_source') || 'direct',
          utm_medium: params.get('utm_medium') || 'web',
          utm_campaign: params.get('utm_campaign') || undefined,
        },
        { skipAuth: true }
      );
      setSubmitted(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center p-4">
      <Wallpaper />
      <div className="relative z-10 w-full max-w-lg cv-glass-strong rounded-3xl p-8 space-y-6">
        <Logo variant="full" size="md" />
        {submitted ? (
          <div className="py-8 text-center space-y-3">
            <CheckCircle2 size={36} className="mx-auto text-cv-success" />
            <h1 className="text-2xl font-editorial font-semibold text-cv-text-primary">
              Thanks! We&apos;ve received your inquiry.
            </h1>
            <p className="text-sm text-cv-text-secondary">
              Our engineering lead at codeVstudio will reply within 1 business day.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <h1 className="text-2xl font-editorial font-semibold text-cv-text-primary">
                Start a project with codeVstudio
              </h1>
              <p className="text-xs text-cv-text-secondary mt-1">
                Tell us about your product goals and timeline.
              </p>
            </div>
            <Input label="Company Name" required value={form.business_name} onChange={(e) => setForm({ ...form, business_name: e.target.value })} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input label="Your Name" required value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} />
              <Input label="Work Email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              <Input label="Estimated Budget (INR)" type="number" value={form.estimated_value} onChange={(e) => setForm({ ...form, estimated_value: e.target.value })} />
            </div>
            <Textarea label="Project Scope" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            <Button type="submit" className="w-full" loading={loading}>
              Submit Inquiry
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
