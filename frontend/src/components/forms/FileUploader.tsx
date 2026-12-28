import { Upload } from 'lucide-react';
import { cn } from '@/lib/utils';

export function FileUploader({
  onFilesSelected,
  accept,
  multiple = false,
  label = 'Drop files or click to upload',
  className,
}: {
  onFilesSelected: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  label?: string;
  className?: string;
}) {
  return (
    <label
      className={cn(
        'flex flex-col items-center justify-center gap-2 p-6 rounded-2xl border border-dashed border-cv-border bg-cv-surface-subtle hover:border-cv-primary transition-colors cursor-pointer text-center',
        className
      )}
    >
      <Upload size={20} className="text-cv-primary" />
      <span className="text-sm font-medium text-cv-text-primary">{label}</span>
      <input
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          const list = Array.from(e.target.files || []);
          if (list.length > 0) onFilesSelected(list);
        }}
      />
    </label>
  );
}
