import { useState, useRef, useEffect, useMemo } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface DatePickerProps {
  id?: string;
  name?: string;
  label?: string;
  error?: string;
  hint?: string;
  placeholder?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (event: { target: { value: string; name?: string } }) => void;
  onValueChange?: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  min?: string;
  max?: string;
  className?: string;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function parseIsoDate(raw?: string): Date | null {
  if (!raw) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw.trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]) - 1;
  const d = Number(match[3]);
  const dt = new Date(y, m, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m || dt.getDate() !== d) return null;
  return dt;
}

function toIsoDate(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDisplayDate(raw?: string): string {
  const dt = parseIsoDate(raw);
  if (!dt) return raw || '';
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function DatePicker({
  id,
  name,
  label,
  error,
  hint,
  placeholder = 'Select date',
  value,
  defaultValue,
  onChange,
  onValueChange,
  required,
  disabled,
  min,
  max,
  className,
}: DatePickerProps) {
  const isControlled = value !== undefined;
  const [internalVal, setInternalVal] = useState(defaultValue || '');
  const currentValue = isControlled ? value || '' : internalVal;

  const [open, setOpen] = useState(false);
  const parsedSelected = useMemo(() => parseIsoDate(currentValue), [currentValue]);
  const today = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState((parsedSelected || today).getFullYear());
  const [viewMonth, setViewMonth] = useState((parsedSelected || today).getMonth());

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  const emit = (nextVal: string) => {
    if (!isControlled) setInternalVal(nextVal);
    onValueChange?.(nextVal);
    onChange?.({ target: { value: nextVal, name } });
  };

  const handleOpen = () => {
    if (disabled) return;
    const base = parseIsoDate(currentValue) || new Date();
    setViewYear(base.getFullYear());
    setViewMonth(base.getMonth());
    setOpen((o) => !o);
  };

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const days = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstDay; i += 1) cells.push(null);
    for (let d = 1; d <= totalDays; d += 1) cells.push(d);
    return cells;
  }, [viewYear, viewMonth]);

  const todayIso = toIsoDate(today);
  const selectedIso = parsedSelected ? toIsoDate(parsedSelected) : '';

  const isDisabledDay = (iso: string) => {
    if (min && iso < min) return true;
    if (max && iso > max) return true;
    return false;
  };

  return (
    <div ref={containerRef} className="space-y-1.5 relative">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-medium text-cv-text-secondary">
          {label}
          {required && <span className="text-cv-danger ml-0.5">*</span>}
        </label>
      )}

      {/* Hidden native input keeps HTML5 required validation working */}
      {required && (
        <input
          type="text"
          tabIndex={-1}
          aria-hidden="true"
          required
          value={currentValue}
          onChange={() => {}}
          className="sr-only pointer-events-none"
        />
      )}

      <button
        id={inputId}
        type="button"
        disabled={disabled}
        onClick={handleOpen}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cn(
          'w-full px-3.5 py-2 text-sm rounded-xl border border-cv-border bg-cv-surface-subtle text-left flex items-center justify-between gap-2 transition-colors focus:outline-none focus:border-cv-primary focus:ring-2 focus:ring-cv-primary/15 disabled:opacity-50 cursor-pointer',
          error && 'border-cv-danger focus:border-cv-danger focus:ring-cv-danger/15',
          className
        )}
      >
        <span className={cn('truncate', currentValue ? 'text-cv-text-primary' : 'text-cv-text-muted')}>
          {currentValue ? formatDisplayDate(currentValue) : placeholder}
        </span>
        <span className="flex items-center gap-1.5 shrink-0">
          {currentValue && !required && !disabled && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear date"
              onClick={(e) => {
                e.stopPropagation();
                emit('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation();
                  e.preventDefault();
                  emit('');
                }
              }}
              className="p-0.5 rounded hover:bg-cv-surface-hover text-cv-text-muted hover:text-cv-text-primary"
            >
              <X size={13} />
            </span>
          )}
          <CalendarIcon size={15} className="text-cv-primary" />
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Choose date"
          className="absolute z-50 mt-1.5 w-72 p-3.5 rounded-2xl cv-glass-strong border border-cv-border shadow-xl space-y-3 left-0"
        >
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Previous month"
              className="p-1.5 rounded-lg hover:bg-cv-surface-hover text-cv-text-secondary cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="text-sm font-semibold text-cv-text-primary">
              {MONTHS[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Next month"
              className="p-1.5 rounded-lg hover:bg-cv-surface-hover text-cv-text-secondary cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((wd) => (
              <span key={wd} className="text-[11px] font-medium text-cv-text-muted py-1">
                {wd}
              </span>
            ))}
            {days.map((day, idx) => {
              if (day === null) return <span key={`empty-${idx}`} />;
              const iso = toIsoDate(new Date(viewYear, viewMonth, day));
              const isSelected = iso === selectedIso;
              const isToday = iso === todayIso;
              const dayDisabled = isDisabledDay(iso);

              return (
                <button
                  key={iso}
                  type="button"
                  disabled={dayDisabled}
                  onClick={() => {
                    emit(iso);
                    setOpen(false);
                  }}
                  className={cn(
                    'h-8 w-8 mx-auto rounded-lg text-xs font-medium transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed',
                    isSelected
                      ? 'bg-cv-btn-primary text-white shadow-sm'
                      : isToday
                        ? 'bg-cv-primary-light text-cv-primary border border-cv-primary-border'
                        : 'text-cv-text-primary hover:bg-cv-surface-hover'
                  )}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-cv-border text-xs">
            <button
              type="button"
              onClick={() => {
                emit(todayIso);
                setOpen(false);
              }}
              className="text-cv-primary font-medium hover:underline cursor-pointer"
            >
              Today
            </button>
            {currentValue && (
              <button
                type="button"
                onClick={() => {
                  emit('');
                  setOpen(false);
                }}
                className="text-cv-text-muted hover:text-cv-text-primary cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}

      {error && <p className="text-xs text-cv-danger">{error}</p>}
      {!error && hint && <p className="text-xs text-cv-text-muted">{hint}</p>}
    </div>
  );
}
