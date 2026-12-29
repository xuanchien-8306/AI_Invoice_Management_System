import { cn } from '../../utils/format';

interface IconProps {
  name: string;
  filled?: boolean;
  className?: string;
}

export function Icon({ name, filled = false, className }: IconProps) {
  return (
    <span
      className={cn(
        'material-symbols-outlined text-title-lg select-none',
        filled && 'material-symbols-filled',
        className
      )}
      aria-hidden="true"
    >
      {name}
    </span>
  );
}
