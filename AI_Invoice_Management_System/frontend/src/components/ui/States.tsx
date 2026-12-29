import type { ReactNode } from 'react';
import { Button } from './Button';
import { Icon } from './Icon';

export function LoadingState({ message = 'Đang tải dữ liệu...' }: { message?: string }) {
  return (
    <div className="bg-surface-card border border-outline-subtle rounded-lg p-10 flex flex-col items-center justify-center gap-3 text-center">
      <Icon name="progress_activity" className="text-primary text-[28px] animate-spin" />
      <p className="font-body text-body-md text-on-surface-muted">{message}</p>
    </div>
  );
}

export function EmptyState({
  icon = 'inbox',
  title,
  description,
  action,
}: {
  icon?: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="bg-surface-card border border-outline-subtle rounded-lg p-10 flex flex-col items-center justify-center gap-3 text-center">
      <div className="w-12 h-12 rounded-full bg-surface-subtle text-on-surface-muted flex items-center justify-center">
        <Icon name={icon} className="text-[24px]" />
      </div>
      <div className="flex flex-col gap-1 max-w-md">
        <h3 className="font-title text-title-md text-on-surface">{title}</h3>
        <p className="font-body text-body-sm text-on-surface-muted">{description}</p>
      </div>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Không thể tải dữ liệu',
  description = 'Đã xảy ra sự cố khi kết nối dữ liệu. Vui lòng thử lại.',
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="bg-surface-card border border-error/30 rounded-lg p-8 flex flex-col items-center justify-center gap-3 text-center">
      <div className="w-12 h-12 rounded-full bg-error-container text-on-error-container flex items-center justify-center">
        <Icon name="error_outline" className="text-[24px]" />
      </div>
      <div className="flex flex-col gap-1 max-w-md">
        <h3 className="font-title text-title-md text-on-surface">{title}</h3>
        <p className="font-body text-body-sm text-on-surface-muted">{description}</p>
      </div>
      {onRetry && (
        <Button variant="secondary" icon="refresh" onClick={onRetry}>
          Thử lại
        </Button>
      )}
    </div>
  );
}
