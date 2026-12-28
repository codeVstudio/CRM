import { useState } from 'react';
import { Chip } from '../ui/Chip';

export function TagInput({
  label,
  tags,
  onChange,
  placeholder = 'Add tag & press Enter...',
}: {
  label?: string;
  tags: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
}) {
  const [draft, setDraft] = useState('');

  const addTag = () => {
    const clean = draft.trim();
    if (!clean || tags.includes(clean)) {
      setDraft('');
      return;
    }
    onChange([...tags, clean]);
    setDraft('');
  };

  return (
    <div className="space-y-1.5">
      {label && <label className="block text-xs font-medium text-cv-text-secondary">{label}</label>}
      <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-xl border border-cv-border bg-cv-surface-subtle">
        {tags.map((t) => (
          <Chip key={t} label={t} onRemove={() => onChange(tags.filter((x) => x !== t))} />
        ))}
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              addTag();
            }
          }}
          placeholder={placeholder}
          className="flex-1 min-w-[120px] bg-transparent text-sm text-cv-text-primary placeholder:text-cv-text-muted focus:outline-none px-1.5 py-0.5"
        />
      </div>
    </div>
  );
}
