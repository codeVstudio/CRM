import type { InputHTMLAttributes } from 'react';
import { Input } from './Input';

export interface DatePickerProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
  error?: string;
}

export function DatePicker({ label, error, ...props }: DatePickerProps) {
  return <Input type="date" label={label} error={error} {...props} />;
}
