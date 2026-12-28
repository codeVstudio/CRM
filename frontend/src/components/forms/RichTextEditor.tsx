import { Textarea } from '../ui/Textarea';

export function RichTextEditor({
  label,
  value,
  onChange,
  placeholder = 'Write formatted notes...',
}: {
  label?: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1.5">
      {label && <label className="block text-xs font-medium text-cv-text-secondary">{label}</label>}
      <div className="rounded-xl border border-cv-border overflow-hidden bg-cv-surface-subtle">
        <div className="flex items-center gap-1 px-2.5 py-1.5 border-b border-cv-border text-xs text-cv-text-muted">
          <button
            type="button"
            onClick={() => onChange(`${value}**bold**`)}
            className="px-2 py-0.5 rounded hover:bg-cv-surface-hover font-semibold cursor-pointer"
          >
            B
          </button>
          <button
            type="button"
            onClick={() => onChange(`${value}_italic_`)}
            className="px-2 py-0.5 rounded hover:bg-cv-surface-hover italic cursor-pointer"
          >
            I
          </button>
          <button
            type="button"
            onClick={() => onChange(`${value}\n- `)}
            className="px-2 py-0.5 rounded hover:bg-cv-surface-hover cursor-pointer"
          >
            List
          </button>
        </div>
        <Textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="border-0 rounded-none focus:ring-0 bg-transparent"
        />
      </div>
    </div>
  );
}
