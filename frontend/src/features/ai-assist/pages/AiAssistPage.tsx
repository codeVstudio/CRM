import { useState } from 'react';
import { Sparkles, Send } from 'lucide-react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/layout';
import { Button, Input } from '@/components/ui';

export function AiAssistPage() {
  const [recipient, setRecipient] = useState('Rohan Kapoor');
  const [company, setCompany] = useState('Acme Corp India');
  const [context, setContext] = useState('Milestone-based React + FastAPI CRM portal build');
  const [output, setOutput] = useState('');
  const [loading, setLoading] = useState(false);

  const generateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setOutput('');
    try {
      const res = await api.post<{ subject: string; body: string }>('/ai/email-draft', {
        recipient_name: recipient,
        company_name: company,
        goal: 'proposal',
        context,
      });
      const fullText = `Subject: ${res.subject}\n\n${res.body}`;
      // Streaming-style reveal
      let idx = 0;
      const timer = setInterval(() => {
        idx += 6;
        setOutput(fullText.slice(0, idx));
        if (idx >= fullText.length) clearInterval(timer);
      }, 15);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Studio"
        subtitle="Rule-based by default (zero API keys required) with pluggable LLM provider support via environment variables."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={generateDraft} className="cv-card p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-cv-primary">
            <Sparkles size={16} />
            <span>Draft Client Email</span>
          </div>
          <Input label="Recipient Name" value={recipient} onChange={(e) => setRecipient(e.target.value)} />
          <Input label="Company Name" value={company} onChange={(e) => setCompany(e.target.value)} />
          <Input label="Context" value={context} onChange={(e) => setContext(e.target.value)} />
          <Button type="submit" loading={loading} icon={<Send size={14} />}>
            Generate Draft
          </Button>
        </form>

        <div className="cv-card p-6 space-y-3">
          <h3 className="text-sm font-semibold text-cv-text-primary">Generated Output</h3>
          <pre className="whitespace-pre-wrap font-sans text-sm text-cv-text-secondary leading-relaxed min-h-[180px] p-4 rounded-2xl bg-cv-surface-subtle border border-cv-border">
            {output || 'Click "Generate Draft" to compose a tailored message...'}
          </pre>
        </div>
      </div>
    </div>
  );
}
