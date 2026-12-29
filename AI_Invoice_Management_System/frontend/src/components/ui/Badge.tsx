import { cn } from '../../utils/format';
import type {
  ApprovalStatus,
  BankVerificationStatus,
  PaymentStatus,
  ProcessingStatus,
  SupplierStatus,
} from '../../types/common';
import { Icon } from './Icon';

export type BadgeTone = 'success' | 'warning' | 'error' | 'primary' | 'neutral';

const toneClasses: Record<BadgeTone, string> = {
  success: 'bg-success-container text-on-success-container',
  warning: 'bg-warning-container text-on-warning-container',
  error: 'bg-error-container text-on-error-container',
  primary: 'bg-primary-soft text-on-primary-soft',
  neutral: 'bg-surface-subtle text-on-surface-subtle',
};

interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
  icon?: string;
  className?: string;
}

export function StatusBadge({ label, tone = 'neutral', icon, className }: StatusBadgeProps) {
  return (
    <span
      role="status"
      className={cn(
        'inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-label text-label-sm whitespace-nowrap',
        toneClasses[tone],
        className
      )}
    >
      {icon && <Icon name={icon} className="text-[14px]" />}
      <span>{label}</span>
    </span>
  );
}

export function NumericBadge({ count, ariaLabel }: { count: number; ariaLabel?: string }) {
  return (
    <span
      role="status"
      aria-label={ariaLabel}
      className="inline-flex items-center justify-center min-w-[24px] h-5 px-1.5 rounded-full bg-primary-soft text-on-primary-soft font-label text-label-sm tabular-nums"
    >
      {count}
    </span>
  );
}

const processingMap: Record<ProcessingStatus, { label: string; tone: BadgeTone; icon: string }> = {
  UPLOADED: { label: 'Mới tải lên', tone: 'neutral', icon: 'upload_file' },
  AI_PROCESSING: { label: 'AI đang đọc', tone: 'primary', icon: 'auto_awesome' },
  NEEDS_REVIEW: { label: 'Cần rà soát', tone: 'warning', icon: 'rate_review' },
  AI_FAILED: { label: 'Lỗi đọc AI', tone: 'error', icon: 'error' },
  VERIFIED: { label: 'Đã xác nhận', tone: 'success', icon: 'verified' },
  VOIDED: { label: 'Đã hủy', tone: 'neutral', icon: 'block' },
};

export function ProcessingStatusBadge({ status }: { status: ProcessingStatus }) {
  const cfg = processingMap[status];
  return <StatusBadge label={cfg.label} tone={cfg.tone} icon={cfg.icon} />;
}

const approvalMap: Record<ApprovalStatus, { label: string; tone: BadgeTone; icon: string }> = {
  NOT_SUBMITTED: { label: 'Chưa trình duyệt', tone: 'neutral', icon: 'draft' },
  PENDING_APPROVAL: { label: 'Chờ phê duyệt', tone: 'warning', icon: 'schedule' },
  APPROVED: { label: 'Đã phê duyệt', tone: 'success', icon: 'check_circle' },
  REVISION_REQUESTED: { label: 'Yêu cầu bổ sung', tone: 'warning', icon: 'edit_note' },
  REJECTED: { label: 'Từ chối', tone: 'error', icon: 'cancel' },
};

export function ApprovalStatusBadge({ status }: { status: ApprovalStatus }) {
  const cfg = approvalMap[status];
  return <StatusBadge label={cfg.label} tone={cfg.tone} icon={cfg.icon} />;
}

const paymentMap: Record<PaymentStatus, { label: string; tone: BadgeTone; icon: string }> = {
  UNPAID: { label: 'Chưa thanh toán', tone: 'neutral', icon: 'payments' },
  PARTIALLY_PAID: { label: 'Thanh toán một phần', tone: 'warning', icon: 'pie_chart' },
  PAID: { label: 'Đã thanh toán', tone: 'success', icon: 'paid' },
};

export function PaymentStatusBadge({
  status,
  isOverdue,
  overdueDays,
}: {
  status: PaymentStatus;
  isOverdue?: boolean;
  overdueDays?: number;
}) {
  const cfg = paymentMap[status];
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <StatusBadge label={cfg.label} tone={cfg.tone} icon={cfg.icon} />
      {isOverdue && (
        <StatusBadge
          label={overdueDays ? `Quá hạn ${overdueDays} ngày` : 'Quá hạn'}
          tone="error"
          icon="warning"
        />
      )}
    </span>
  );
}

const supplierStatusMap: Record<SupplierStatus, { label: string; tone: BadgeTone; icon: string }> =
  {
    ACTIVE: { label: 'Đang hợp tác', tone: 'success', icon: 'check_circle' },
    INACTIVE: { label: 'Ngừng giao dịch', tone: 'neutral', icon: 'pause_circle' },
    SUSPENDED: { label: 'Tạm khóa', tone: 'warning', icon: 'gpp_maybe' },
    BLACKLISTED: { label: 'Cảnh báo rủi ro', tone: 'error', icon: 'dangerous' },
  };

export function SupplierStatusBadge({ status }: { status: SupplierStatus }) {
  const cfg = supplierStatusMap[status];
  return <StatusBadge label={cfg.label} tone={cfg.tone} icon={cfg.icon} />;
}

const bankVerifyMap: Record<
  BankVerificationStatus,
  { label: string; tone: BadgeTone; icon: string }
> = {
  VERIFIED: { label: 'Đã xác minh', tone: 'success', icon: 'verified_user' },
  PENDING_VERIFICATION: { label: 'Chờ xác minh', tone: 'warning', icon: 'hourglass_top' },
  REJECTED: { label: 'Từ chối STK', tone: 'error', icon: 'gpp_bad' },
};

export function BankVerificationBadge({ status }: { status: BankVerificationStatus }) {
  const cfg = bankVerifyMap[status];
  return <StatusBadge label={cfg.label} tone={cfg.tone} icon={cfg.icon} />;
}
