import type {
  ApprovalStatus,
  InvoiceType,
  PaymentStatus,
  ProcessingStatus,
} from '../../types/common';
import { apiRequest } from './apiClient';
import type { PageResponseDto } from './supplierApi';

export interface InvoiceFileDto {
  id: string;
  invoiceId: string;
  originalFilename: string;
  mimeType: string;
  fileSizeBytes: number;
  pageCount: number;
  pageOrder: number;
  sha256Hash: string;
  duplicateFileDetected: boolean;
  createdAt: string;
}

export interface PresignedUrlDto {
  fileId: string;
  originalFilename: string;
  mimeType: string;
  fileSizeBytes: number;
  presignedUrl: string;
  expiresInSeconds: number;
}

export interface InvoiceItemDto {
  id?: string;
  lineNo?: number;
  itemName: string;
  unit?: string | null;
  quantity?: number | null;
  unitPrice?: number | null;
  discountAmount?: number;
  lineSubtotal?: number;
  taxRateCode: string;
  vatAmount?: number;
  lineTotal?: number;
}

export interface TaxSummaryDto {
  taxRateCode: string;
  taxableAmount: number;
  vatAmount: number;
  totalWithVat: number;
}

export interface RevisionDto {
  id: string;
  revisionNo: number;
  triggerEvent: string;
  snapshotJson: string;
  reason?: string | null;
  createdBy: string;
  createdByName: string;
  createdAt: string;
}

export interface InvoiceSummaryDto {
  id: string;
  supplierId?: string | null;
  supplierName?: string | null;
  sellerTaxCode?: string | null;
  expenseCategoryId?: string | null;
  expenseCategoryName?: string | null;
  invoiceType: InvoiceType;
  invoiceSeries?: string | null;
  invoiceNumber?: string | null;
  issueDate?: string | null;
  dueDate?: string | null;
  currencyCode: string;
  subtotal: number;
  vatAmount: number;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  processingStatus: ProcessingStatus;
  approvalStatus: ApprovalStatus;
  paymentStatus: PaymentStatus;
  overdue: boolean;
  overdueDays: number;
  fileCount: number;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceDetailDto {
  id: string;
  supplierId?: string | null;
  supplierName?: string | null;
  expenseCategoryId?: string | null;
  expenseCategoryName?: string | null;
  invoiceType: InvoiceType;
  referenceInvoiceId?: string | null;
  invoiceSeries?: string | null;
  invoiceNumber?: string | null;
  taxAuthorityCode?: string | null;
  lookupCode?: string | null;
  issueDate?: string | null;
  dueDate?: string | null;
  sellerNameRaw?: string | null;
  sellerTaxCode?: string | null;
  sellerAddressRaw?: string | null;
  sellerBankAccountRaw?: string | null;
  buyerNameRaw?: string | null;
  buyerTaxCode?: string | null;
  currencyCode: string;
  subtotal: number;
  invoiceDiscountAmount: number;
  vatAmount: number;
  otherFeesAmount: number;
  totalAmount: number;
  amountInWords?: string | null;
  paidAmount: number;
  remainingAmount: number;
  processingStatus: ProcessingStatus;
  approvalStatus: ApprovalStatus;
  paymentStatus: PaymentStatus;
  overdue: boolean;
  overdueDays: number;
  notes?: string | null;
  voidReason?: string | null;
  createdBy: string;
  createdByName: string;
  version: number;
  items: InvoiceItemDto[];
  taxSummaries: TaxSummaryDto[];
  files: InvoiceFileDto[];
  revisionCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SaveInvoicePayload {
  supplierId?: string | null;
  expenseCategoryId?: string | null;
  invoiceType: InvoiceType;
  invoiceSeries?: string;
  invoiceNumber?: string;
  issueDate?: string;
  dueDate?: string;
  sellerNameRaw?: string;
  sellerTaxCode?: string;
  buyerNameRaw?: string;
  buyerTaxCode?: string;
  invoiceDiscountAmount?: number;
  otherFeesAmount?: number;
  notes?: string;
  version?: number;
  items: Array<{
    itemName: string;
    unit?: string;
    quantity?: number | null;
    unitPrice?: number | null;
    discountAmount?: number;
    lineSubtotal?: number | null;
    taxRateCode: string;
  }>;
}

export const invoiceApi = {
  uploadInvoice: (file: File, invoiceType: InvoiceType, supplierId?: string) => {
    const fd = new FormData();
    fd.append('file', file);
    const sp = new URLSearchParams({ invoiceType });
    if (supplierId) sp.set('supplierId', supplierId);
    return apiRequest<InvoiceDetailDto>(`/invoices/upload?${sp.toString()}`, {
      method: 'POST',
      body: fd,
    });
  },

  attachFile: (invoiceId: string, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return apiRequest<InvoiceFileDto>(`/invoices/${invoiceId}/files`, {
      method: 'POST',
      body: fd,
    });
  },

  getPresignedUrl: (fileId: string) =>
    apiRequest<PresignedUrlDto>(`/files/${fileId}/presigned-url`),

  listInvoices: (params: {
    q?: string;
    processingStatus?: string;
    approvalStatus?: string;
    paymentStatus?: string;
    onlyOverdue?: boolean;
    page?: number;
    size?: number;
    sortBy?: string;
    sortDir?: 'asc' | 'desc';
  }) => {
    const sp = new URLSearchParams();
    if (params.q) sp.set('q', params.q);
    if (params.processingStatus && params.processingStatus !== 'ALL')
      sp.set('processingStatus', params.processingStatus);
    if (params.approvalStatus && params.approvalStatus !== 'ALL')
      sp.set('approvalStatus', params.approvalStatus);
    if (params.paymentStatus && params.paymentStatus !== 'ALL')
      sp.set('paymentStatus', params.paymentStatus);
    if (params.onlyOverdue) sp.set('onlyOverdue', 'true');
    if (params.page !== undefined) sp.set('page', String(params.page));
    if (params.size !== undefined) sp.set('size', String(params.size));
    if (params.sortBy) sp.set('sortBy', params.sortBy);
    if (params.sortDir) sp.set('sortDir', params.sortDir);
    return apiRequest<PageResponseDto<InvoiceSummaryDto>>(`/invoices?${sp.toString()}`);
  },

  getInvoice: (id: string) => apiRequest<InvoiceDetailDto>(`/invoices/${id}`),

  createInvoice: (payload: SaveInvoicePayload) =>
    apiRequest<InvoiceDetailDto>('/invoices', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateInvoice: (id: string, payload: SaveInvoicePayload) =>
    apiRequest<InvoiceDetailDto>(`/invoices/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  verifyInvoice: (id: string) =>
    apiRequest<InvoiceDetailDto>(`/invoices/${id}/verify`, { method: 'POST' }),

  voidInvoice: (id: string, reason: string) =>
    apiRequest<InvoiceDetailDto>(`/invoices/${id}/void`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  listRevisions: (id: string) => apiRequest<RevisionDto[]>(`/invoices/${id}/revisions`),
};
