import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { cn } from '../../utils/format';

interface BaseFieldProps {
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  id: string;
}

type FormInputProps = BaseFieldProps & InputHTMLAttributes<HTMLInputElement>;
type FormSelectProps = BaseFieldProps &
  SelectHTMLAttributes<HTMLSelectElement> & {
    options: Array<{ value: string; label: string }>;
  };
type FormTextareaProps = BaseFieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>;

export function FormInput({ label, required, hint, error, id, className, ...rest }: FormInputProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-label text-label-md text-on-surface">
        {label} {required && <span className="text-error">*</span>}
      </label>
      <input
        id={id}
        className={cn(
          'w-full rounded-md border bg-surface-card px-3 py-2 font-body text-body-sm text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:ring-1 focus:ring-primary disabled:bg-surface-subtle disabled:text-on-surface-muted',
          error ? 'border-error focus:border-error focus:ring-error' : 'border-outline',
          className
        )}
        {...rest}
      />
      {error ? (
        <span className="font-body text-body-sm text-error">{error}</span>
      ) : hint ? (
        <span className="font-body text-[12px] text-on-surface-muted">{hint}</span>
      ) : null}
    </div>
  );
}

export function FormSelect({
  label,
  required,
  hint,
  error,
  id,
  options,
  className,
  ...rest
}: FormSelectProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-label text-label-md text-on-surface">
        {label} {required && <span className="text-error">*</span>}
      </label>
      <select
        id={id}
        className={cn(
          'w-full rounded-md border bg-surface-card px-3 py-2 font-body text-body-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary disabled:bg-surface-subtle',
          error ? 'border-error focus:border-error focus:ring-error' : 'border-outline',
          className
        )}
        {...rest}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error ? (
        <span className="font-body text-body-sm text-error">{error}</span>
      ) : hint ? (
        <span className="font-body text-[12px] text-on-surface-muted">{hint}</span>
      ) : null}
    </div>
  );
}

export function FormTextarea({
  label,
  required,
  hint,
  error,
  id,
  className,
  ...rest
}: FormTextareaProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-label text-label-md text-on-surface">
        {label} {required && <span className="text-error">*</span>}
      </label>
      <textarea
        id={id}
        className={cn(
          'w-full rounded-md border bg-surface-card px-3 py-2 font-body text-body-sm text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:ring-1 focus:ring-primary disabled:bg-surface-subtle',
          error ? 'border-error focus:border-error focus:ring-error' : 'border-outline',
          className
        )}
        {...rest}
      />
      {error ? (
        <span className="font-body text-body-sm text-error">{error}</span>
      ) : hint ? (
        <span className="font-body text-[12px] text-on-surface-muted">{hint}</span>
      ) : null}
    </div>
  );
}
