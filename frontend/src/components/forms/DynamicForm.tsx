import { Input } from '../ui/Input';
import { Textarea } from '../ui/Textarea';
import { Select } from '../ui/Select';
import { Checkbox } from '../ui/Checkbox';

export interface CustomFieldDef {
  id?: number;
  name: string;
  label: string;
  field_type: 'text' | 'number' | 'select' | 'date' | 'textarea' | 'checkbox';
  required?: boolean;
  options?: string[];
}

export function DynamicForm({
  fields,
  values,
  onChange,
}: {
  fields: CustomFieldDef[];
  values: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
}) {
  if (fields.length === 0) return null;

  const update = (name: string, val: unknown) => {
    onChange({ ...values, [name]: val });
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {fields.map((f) => {
        const raw = values[f.name];
        if (f.field_type === 'textarea') {
          return (
            <div key={f.name} className="sm:col-span-2">
              <Textarea
                label={f.label}
                required={f.required}
                value={String(raw ?? '')}
                onChange={(e) => update(f.name, e.target.value)}
              />
            </div>
          );
        }
        if (f.field_type === 'select') {
          return (
            <Select
              key={f.name}
              label={f.label}
              required={f.required}
              value={String(raw ?? '')}
              onChange={(e) => update(f.name, e.target.value)}
              options={[
                { label: 'Select...', value: '' },
                ...(f.options || []).map((o) => ({ label: o, value: o })),
              ]}
            />
          );
        }
        if (f.field_type === 'checkbox') {
          return (
            <div key={f.name} className="flex items-end pb-2">
              <Checkbox
                label={f.label}
                checked={Boolean(raw)}
                onChange={(e) => update(f.name, e.target.checked)}
              />
            </div>
          );
        }
        return (
          <Input
            key={f.name}
            type={f.field_type === 'number' ? 'number' : f.field_type === 'date' ? 'date' : 'text'}
            label={f.label}
            required={f.required}
            value={String(raw ?? '')}
            onChange={(e) =>
              update(f.name, f.field_type === 'number' ? Number(e.target.value) : e.target.value)
            }
          />
        );
      })}
    </div>
  );
}
