import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUp, Sparkles, Command } from 'lucide-react';
import { SuggestionChips, type SuggestionChip } from './SuggestionChips';
import { useUiStore } from '@/store/ui';
import { useAuthStore } from '@/store/auth';
import { resolveRole } from '@/lib/permissions';

const SUPER_ADMIN_CHIPS: SuggestionChip[] = [
  { id: 'c1', label: 'Create invoice for Acme', command: '/finance?action=new-invoice&q=Acme' },
  { id: 'c2', label: 'Show overdue tasks', command: '/tasks?filter=overdue' },
  { id: 'c3', label: 'New lead from website', command: '/leads?action=new' },
  { id: 'c4', label: 'Open pipeline board', command: '/deals' },
  { id: 'c5', label: 'View project capacity', command: '/team' },
];

const HR_CHIPS: SuggestionChip[] = [
  { id: 'hr1', label: 'Pending leave requests', command: '/hr/leave' },
  { id: 'hr2', label: 'Open recruitment pipeline', command: '/hr/recruitment' },
  { id: 'hr3', label: "Today's attendance", command: '/hr/attendance' },
  { id: 'hr4', label: 'Manage interns', command: '/hr/interns' },
  { id: 'hr5', label: 'Onboarding tasks', command: '/hr/onboarding' },
];

const USER_CHIPS: SuggestionChip[] = [
  { id: 'u1', label: 'View my tasks', command: '/tasks' },
  { id: 'u2', label: 'Open my profile', command: '/profile' },
  { id: 'u3', label: 'Check calendar', command: '/calendar' },
  { id: 'u4', label: 'Open messages', command: '/messages' },
  { id: 'u5', label: 'View notifications', command: '/notifications' },
];

export function ComposerBar({
  onSubmitQuery,
  placeholder,
  chips,
}: {
  onSubmitQuery?: (query: string) => void;
  placeholder?: string;
  chips?: SuggestionChip[];
}) {
  const [value, setValue] = useState('');
  const navigate = useNavigate();
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const user = useAuthStore((s) => s.user);
  const role = resolveRole(user);

  const defaultChips =
    role === 'super_admin' ? SUPER_ADMIN_CHIPS : role === 'hr' ? HR_CHIPS : USER_CHIPS;

  const defaultPlaceholder =
    role === 'super_admin'
      ? "What do you want to do? e.g. 'create invoice for Acme' or 'show overdue tasks'"
      : role === 'hr'
        ? "Search or jump to... e.g. 'leave requests', 'attendance', or 'interns'"
        : "Search or jump to... e.g. 'my tasks', 'calendar', or 'my profile'";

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

    // HR routes (allowed for hr & super_admin)
    if (role === 'hr' || role === 'super_admin') {
      if (q.includes('leave')) {
        navigate('/hr/leave');
        return;
      }
      if (q.includes('attendance')) {
        navigate('/hr/attendance');
        return;
      }
      if (q.includes('recruit') || q.includes('candidate') || q.includes('interview')) {
        navigate('/hr/recruitment');
        return;
      }
      if (q.includes('intern') && q.includes('progress')) {
        navigate('/hr/progress');
        return;
      }
      if (q.includes('intern')) {
        navigate('/hr/interns');
        return;
      }
      if (q.includes('employee')) {
        navigate('/hr/employees');
        return;
      }
      if (q.includes('onboard')) {
        navigate('/hr/onboarding');
        return;
      }
      if (q.includes('performance') || q.includes('evaluation')) {
        navigate('/hr/performance');
        return;
      }
      if (q.includes('hr report')) {
        navigate('/hr/reports');
        return;
      }
    }

    // Common routes (allowed for all roles)
    if (q.includes('profile') || q.includes('password')) {
      navigate('/profile');
    } else if (q.includes('task') || q.includes('overdue')) {
      navigate('/tasks');
    } else if (q.includes('calendar') || q.includes('schedule')) {
      navigate('/calendar');
    } else if (q.includes('message')) {
      navigate('/messages');
    } else if (q.includes('notification')) {
      navigate('/notifications');
    } else if (q.includes('file')) {
      navigate('/files');
    } else if (role === 'super_admin') {
      if (q.includes('invoice') || q.includes('finance') || q.includes('retainer')) {
        navigate('/finance');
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
      } else if (q.includes('team') || q.includes('capacity')) {
        navigate('/team');
      } else {
        setCommandPaletteOpen(true);
      }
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
          placeholder={placeholder ?? defaultPlaceholder}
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
      <SuggestionChips chips={chips ?? defaultChips} onSelect={routeCommand} />
    </div>
  );
}
