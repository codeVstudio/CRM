import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUp, Sparkles, Command } from 'lucide-react';
import { SuggestionChips, type SuggestionChip } from './SuggestionChips';
import { useUiStore } from '@/store/ui';

const DEFAULT_CHIPS: SuggestionChip[] = [
  { id: 'c1', label: 'Create invoice for Acme', command: '/finance?action=new-invoice&q=Acme' },
  { id: 'c2', label: 'Show overdue tasks', command: '/tasks?filter=overdue' },
  { id: 'c3', label: 'New lead from website', command: '/leads?action=new' },
  { id: 'c4', label: 'Open pipeline board', command: '/deals' },
  { id: 'c5', label: 'View project capacity', command: '/team' },
];

export function ComposerBar({
  onSubmitQuery,
}: {
  onSubmitQuery?: (query: string) => void;
}) {
  const [value, setValue] = useState('');
  const navigate = useNavigate();
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);

  const routeCommand = (text: string) => {
    const q = text.trim().toLowerCase();
    if (!q) {
      setCommandPaletteOpen(true);
      return;
    }
    if (onSubmitQuery) {
      onSubmitQuery(text);
    }
    if (q.startsWith('/')) {
      navigate(q);
      return;
    }
    if (q.includes('invoice') || q.includes('finance') || q.includes('retainer')) {
      navigate('/finance');
    } else if (q.includes('task') || q.includes('overdue')) {
      navigate('/tasks');
    } else if (q.includes('lead')) {
      navigate('/leads');
    } else if (q.includes('deal') || q.includes('pipeline')) {
      navigate('/deals');
    } else if (q.includes('project') || q.includes('milestone')) {
      navigate('/projects');
    } else if (q.includes('proposal')) {
      navigate('/proposals');
    } else if (q.includes('brief')) {
      navigate('/project-briefs');
    } else if (q.includes('client') || q.includes('thread')) {
      navigate('/clients');
    } else {
      setCommandPaletteOpen(true);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    routeCommand(value);
    setValue('');
  };

  return (
    <div className="w-full max-w-2xl mx-auto space-y-3">
      <form
        onSubmit={handleSubmit}
        className="cv-glass-strong rounded-2xl p-2 pl-4 flex items-center gap-3 focus-within:border-cv-primary transition-all duration-200"
      >
        <Sparkles size={18} className="text-cv-primary shrink-0" />
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="What do you want to do? e.g. 'create invoice for Acme' or 'show overdue tasks'"
          aria-label="Command composer"
          className="flex-1 bg-transparent text-sm text-cv-text-primary placeholder:text-cv-text-muted focus:outline-none py-2"
        />
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          title="Open Command Palette (Ctrl/Cmd + K)"
          className="hidden sm:inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono text-cv-text-muted rounded-lg border border-cv-border hover:text-cv-text-primary transition-colors"
        >
          <Command size={11} />K
        </button>
        <button
          type="submit"
          aria-label="Run command"
          className="h-9 w-9 rounded-xl bg-cv-primary hover:bg-cv-primary-hover text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
        >
          <ArrowUp size={16} />
        </button>
      </form>
      <SuggestionChips chips={DEFAULT_CHIPS} onSelect={routeCommand} />
    </div>
  );
}
