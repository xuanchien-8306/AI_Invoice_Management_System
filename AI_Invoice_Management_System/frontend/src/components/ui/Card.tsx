import type { ReactNode } from 'react';
import { cn } from '../../utils/format';

interface CardProps {
  children: ReactNode;
  className?: string;
  padding?: boolean;
}

export function Card({ children, className, padding = true }: CardProps) {
  return (
    <div
      className={cn(
        'bg-surface-card border border-outline-subtle rounded-lg',
        padding && 'p-card-pad',
        className
      )}
    >
      {children}
    </div>
  );
}
