import type { ApprovalStatus, PaymentMethod, PaymentStatus } from '../../types/common';
import { apiRequest } from './apiClient';
import type { InvoiceDetailDto } from './invoiceApi';
import type { PageResponseDto } from './supplierApi';

export type ApprovalDecision = 'PENDING' | 'APPROVED' | 'REVISION_REQUESTED' | 'REJECTED' | 'REVOKED';
export type PaymentRecordStatus = 'CONFIRMED' | 'VOIDED';

export interface ApprovalStepDto {
  id: string;
  invoiceId: string;
  submissionRound: number;
  stepOrder: number;
  requiredRole: string;
  decision: ApprovalDecision;
  approverId: string | null;
  approverName: string | null;
  reason: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export interface InvoiceApprovalHistoryDto {
  invoiceId: string;
  approvalStatus: ApprovalStatus;
  currentRound: number;
  currentPendingStepOrder: number | null;
  totalStepsInCurrentRound: number;
  submittedBy: string | null;
  submittedByName: string | null;
  approvedBy: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  steps: ApprovalStepDto[];
}

export interface InvoicePaymentSummaryDto {
  invoiceId: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  paymentStatus: PaymentStatus;
  overdue: boolean;
}

export interface PaymentDto {
  paymentId: string;
  invoiceId: string;
  invoiceSeries: string | null;
  invoiceNumber: string | null;
  sellerName: string | null;
  paymentDate: string;
  amount: number;
  paymentMethod: PaymentMethod;
  supplierBankAccountId: string | null;
  bankAccountDisplay: string | null;
  referenceNo: string | null;
  status: PaymentRecordStatus;
  warningAcknowledged: boolean;
  voidReason: string | null;
  voidedBy: string | null;
  voidedByName: string | null;
  voidedAt: string | null;
  idempotencyKey: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  idempotentReplay: boolean;
  invoicePaymentSummary: InvoicePaymentSummaryDto | null;
}

export interface CreatePaymentPayload {
  paymentDate: string;
  amount: number;
  paymentMethod: PaymentMethod;
  supplierBankAccountId?: string | null;
  referenceNo?: string;
  confirmWarning: boolean;
}

export const approvalPaymentApi = {
  submitForApproval(invoiceId: string) {
    return apiRequest<InvoiceDetailDto>(`/api/v1/invoices/${invoiceId}/submit`, {
      method: 'POST',
    });
  },

  approveInvoice(invoiceId: string, reason?: string) {
    return apiRequest<InvoiceDetailDto>(`/api/v1/invoices/${invoiceId}/approve`, {
      method: 'POST',
      body: JSON.stringify({ reason: reason ?? '' }),
    });
  },

  requestRevision(invoiceId: string, reason: string) {
    return apiRequest<InvoiceDetailDto>(`/api/v1/invoices/${invoiceId}/request-revision`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  rejectInvoice(invoiceId: string, reason: string) {
    return apiRequest<InvoiceDetailDto>(`/api/v1/invoices/${invoiceId}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  revokeApproval(invoiceId: string, reason: string) {
    return apiRequest<InvoiceDetailDto>(`/api/v1/invoices/${invoiceId}/revoke-approval`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  getApprovalHistory(invoiceId: string) {
    return apiRequest<InvoiceApprovalHistoryDto>(`/api/v1/invoices/${invoiceId}/approvals`);
  },

  createPayment(invoiceId: string, idempotencyKey: string, payload: CreatePaymentPayload) {
    return apiRequest<PaymentDto>(`/api/v1/invoices/${invoiceId}/payments`, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(payload),
    });
  },

  listInvoicePayments(invoiceId: string) {
    return apiRequest<PaymentDto[]>(`/api/v1/invoices/${invoiceId}/payments`);
  },

  listAllPayments(params: {
    status?: PaymentRecordStatus | '';
    paymentMethod?: PaymentMethod | '';
    query?: string;
    page?: number;
    size?: number;
  }) {
    const qs = new URLSearchParams();
    if (params.status) qs.set('status', params.status);
    if (params.paymentMethod) qs.set('paymentMethod', params.paymentMethod);
    if (params.query) qs.set('query', params.query);
    qs.set('page', String(params.page ?? 0));
    qs.set('size', String(params.size ?? 20));
    return apiRequest<PageResponseDto<PaymentDto>>(`/api/v1/payments?${qs.toString()}`);
  },

  voidPayment(paymentId: string, reason: string) {
    return apiRequest<PaymentDto>(`/api/v1/payments/${paymentId}/void`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },
};
