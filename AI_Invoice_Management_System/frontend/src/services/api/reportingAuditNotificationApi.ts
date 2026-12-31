import { API_BASE_URL, apiRequest, getStoredAccessToken } from './apiClient';
import type { PageResponseDto } from './supplierApi';
import type { ApprovalStatus, PaymentStatus, SupplierStatus } from '../../types/common';

export interface DashboardSummaryDto {
  roleScope: 'FINANCIAL' | 'SYSTEM';
  fromDate: string | null;
  toDate: string | null;
  totalInvoices: number;
  totalInvoiceAmount: number;
  needsReviewCount: number;
  pendingApprovalCount: number;
  approvedCount: number;
  totalPaidAmount: number;
  totalUnpaidAmount: number;
  overdueCount: number;
  overdueAmount: number;
  openAlertsCount: number;
  criticalAlertsCount: number;
  systemMetrics: {
    totalUsers: number;
    activeUsers: number;
    totalSuppliers: number;
    aiCallsThisMonth: number;
    aiFailedCallsThisMonth: number;
  };
  monthlySeries: Array<{
    month: string;
    invoiceCount: number;
    totalAmount: number;
    paidAmount: number;
  }>;
  processingBreakdown: Array<{ status: string; count: number; amount: number }>;
  paymentBreakdown: Array<{ status: string; count: number; amount: number }>;
  topSuppliers: Array<{
    supplierId: string;
    supplierName: string;
    invoiceCount: number;
    totalAmount: number;
    remainingAmount: number;
  }>;
}

export interface ApAgingReportDto {
  asOfDate: string;
  summary: {
    notDueAmount: number;
    notDueCount: number;
    overdue1To15Amount: number;
    overdue1To15Count: number;
    overdue16To30Amount: number;
    overdue16To30Count: number;
    overdueOver30Amount: number;
    overdueOver30Count: number;
    noDueDateAmount: number;
    noDueDateCount: number;
    totalRemainingAmount: number;
  };
  items: Array<{
    invoiceId: string;
    invoiceSeries: string | null;
    invoiceNumber: string | null;
    supplierId: string | null;
    supplierName: string;
    issueDate: string | null;
    dueDate: string | null;
    totalAmount: number;
    paidAmount: number;
    remainingAmount: number;
    overdueDays: number;
    agingBucket: string;
    paymentStatus: PaymentStatus;
  }>;
}

export interface ExpenseReportDto {
  fromDate: string | null;
  toDate: string | null;
  totalSubtotal: number;
  totalVat: number;
  totalAmount: number;
  totalPaid: number;
  totalRemaining: number;
  byCategory: Array<{
    categoryId: string | null;
    categoryName: string;
    invoiceCount: number;
    subtotal: number;
    vatAmount: number;
    totalAmount: number;
    paidAmount: number;
    remainingAmount: number;
  }>;
  items: Array<{
    invoiceId: string;
    invoiceSeries: string | null;
    invoiceNumber: string | null;
    issueDate: string | null;
    supplierName: string;
    categoryName: string;
    approvalStatus: ApprovalStatus;
    paymentStatus: PaymentStatus;
    subtotal: number;
    vatAmount: number;
    totalAmount: number;
    paidAmount: number;
    remainingAmount: number;
  }>;
}

export interface InputVatReportDto {
  fromDate: string | null;
  toDate: string | null;
  totalTaxableAmount: number;
  totalVatAmount: number;
  totalWithVat: number;
  byTaxRate: Array<{
    taxRateCode: string;
    taxRateLabel: string;
    lineGroupCount: number;
    taxableAmount: number;
    vatAmount: number;
    totalWithVat: number;
  }>;
  items: Array<{
    invoiceId: string;
    invoiceSeries: string | null;
    invoiceNumber: string | null;
    issueDate: string | null;
    sellerName: string;
    sellerTaxCode: string | null;
    taxRateCode: string;
    taxRateLabel: string;
    taxableAmount: number;
    vatAmount: number;
    totalWithVat: number;
  }>;
}

export interface SupplierSummaryReportDto {
  fromDate: string | null;
  toDate: string | null;
  totalSuppliers: number;
  totalInvoices: number;
  totalInvoiced: number;
  totalPaid: number;
  totalRemaining: number;
  items: Array<{
    supplierId: string;
    supplierName: string;
    taxCode: string;
    status: SupplierStatus;
    invoiceCount: number;
    totalInvoiced: number;
    totalPaid: number;
    totalRemaining: number;
    overdueCount: number;
  }>;
}

export interface AuditLogDto {
  id: number;
  entityType: string;
  entityId: string;
  action: string;
  sensitivityLevel: 'NORMAL' | 'HIGH_SENSITIVITY';
  actorId: string | null;
  actorName: string;
  actorRole: string | null;
  ipAddress: string | null;
  correlationId: string | null;
  beforeJson: string | null;
  afterJson: string | null;
  reason: string | null;
  prevHash: string | null;
  recordHash: string;
  createdAt: string;
}

export interface HashChainVerificationDto {
  totalChecked: number;
  valid: boolean;
  brokenAtId: number | null;
  message: string;
}

export interface NotificationDto {
  id: string;
  eventType: string;
  title: string;
  body: string;
  targetEntityType: string | null;
  targetEntityId: string | null;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

async function downloadBinary(path: string, fallbackFilename: string) {
  const token = getStoredAccessToken();
  const res = await fetch(`${API_BASE_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error(`Không thể xuất tệp (HTTP ${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fallbackFilename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function toQuery(params: Record<string, string | number | boolean | undefined | null>) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v) !== '') {
      qs.set(k, String(v));
    }
  });
  const s = qs.toString();
  return s ? `?${s}` : '';
}

export const reportingApi = {
  getDashboardSummary(fromDate?: string, toDate?: string) {
    return apiRequest<DashboardSummaryDto>(`/dashboard/summary${toQuery({ fromDate, toDate })}`);
  },

  getApAging(params: { supplierId?: string; agingBucket?: string; asOfDate?: string }) {
    return apiRequest<ApAgingReportDto>(`/reports/ap-aging${toQuery(params)}`);
  },

  getExpenses(params: {
    fromDate?: string;
    toDate?: string;
    supplierId?: string;
    expenseCategoryId?: string;
    approvalStatus?: string;
  }) {
    return apiRequest<ExpenseReportDto>(`/reports/expenses${toQuery(params)}`);
  },

  getInputVat(params: { fromDate?: string; toDate?: string; supplierId?: string; taxRateCode?: string }) {
    return apiRequest<InputVatReportDto>(`/reports/input-vat${toQuery(params)}`);
  },

  getSuppliers(params: { fromDate?: string; toDate?: string; status?: string; query?: string }) {
    return apiRequest<SupplierSummaryReportDto>(`/reports/suppliers${toQuery(params)}`);
  },

  exportReport(
    type: 'AP_AGING' | 'EXPENSE' | 'INPUT_VAT' | 'SUPPLIER',
    format: 'CSV' | 'XLSX',
    params: Record<string, string | undefined>,
  ) {
    const ext = format === 'XLSX' ? 'xlsx' : 'csv';
    return downloadBinary(
      `/reports/export${toQuery({ type, format, ...params })}`,
      `report-${type.toLowerCase()}.${ext}`,
    );
  },
};

export const auditApi = {
  listAuditLogs(params: {
    fromDate?: string;
    toDate?: string;
    entityType?: string;
    sensitivityLevel?: string;
    query?: string;
    page?: number;
    size?: number;
  }) {
    return apiRequest<PageResponseDto<AuditLogDto>>(`/audit-logs${toQuery(params)}`);
  },

  verifyChain() {
    return apiRequest<HashChainVerificationDto>('/audit-logs/verify-chain');
  },

  exportCsv(params: {
    fromDate?: string;
    toDate?: string;
    entityType?: string;
    sensitivityLevel?: string;
    query?: string;
  }) {
    return downloadBinary(`/audit-logs/export${toQuery(params)}`, 'nhat-ky-kiem-toan.csv');
  },
};

export const notificationApi = {
  list(unreadOnly = false, page = 0, size = 15) {
    return apiRequest<PageResponseDto<NotificationDto>>(
      `/notifications${toQuery({ unreadOnly, page, size })}`,
    );
  },

  getUnreadCount() {
    return apiRequest<{ unreadCount: number }>('/notifications/unread-count');
  },

  markRead(id: string) {
    return apiRequest<NotificationDto>(`/notifications/${id}/read`, { method: 'PATCH' });
  },

  markAllRead() {
    return apiRequest<{ updatedCount: number }>('/notifications/read-all', { method: 'PATCH' });
  },
};
