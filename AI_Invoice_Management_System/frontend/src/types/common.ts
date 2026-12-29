export type ProcessingStatus =
  | 'UPLOADED'
  | 'AI_PROCESSING'
  | 'NEEDS_REVIEW'
  | 'AI_FAILED'
  | 'VERIFIED'
  | 'VOIDED';

export type ApprovalStatus =
  | 'NOT_SUBMITTED'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REVISION_REQUESTED'
  | 'REJECTED';

export type PaymentStatus = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID';

export type SupplierType = 'DOMESTIC_ENTERPRISE' | 'HOUSEHOLD_BUSINESS' | 'FOREIGN_VENDOR';

export type SupplierStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'BLACKLISTED';

export type BankVerificationStatus = 'PENDING_VERIFICATION' | 'VERIFIED' | 'REJECTED';

export type UserRole = 'ADMIN' | 'ACCOUNTANT' | 'MANAGER';

export type UserStatus = 'ACTIVE' | 'LOCKED' | 'DEACTIVATED';

export type AlertSeverity = 'CRITICAL' | 'WARNING' | 'INFO';

export type BlockingPolicy = 'HARD_BLOCK' | 'SOFT_OVERRIDE' | 'NON_BLOCKING';

export type PaymentMethod = 'BANK_TRANSFER' | 'CASH' | 'CORPORATE_CARD' | 'OFFSET';

export type InvoiceType = 'STANDARD' | 'ADJUSTMENT' | 'REPLACEMENT';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  timeAgo: string;
  read: boolean;
  severity: 'info' | 'warning' | 'error' | 'success';
  linkTo: string;
}
