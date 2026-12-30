import type {
  BankVerificationStatus,
  SupplierStatus,
  SupplierType,
} from '../../types/common';
import { apiRequest } from './apiClient';

export interface PageResponseDto<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface BankAccountDto {
  id: string;
  supplierId: string;
  bankName: string;
  branchName?: string | null;
  accountNumber: string;
  accountHolder: string;
  defaultAccount: boolean;
  verificationStatus: BankVerificationStatus;
  rejectionReason?: string | null;
  createdBy: string;
  createdByName: string;
  verifiedBy?: string | null;
  verifiedByName?: string | null;
  verifiedAt?: string | null;
  createdAt?: string;
}

export interface SupplierSummaryDto {
  id: string;
  supplierType: SupplierType;
  taxCode?: string | null;
  name: string;
  address?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  defaultPaymentTermsDays: number;
  status: SupplierStatus;
  statusReason?: string | null;
  verifiedBankCount: number;
  pendingBankCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface SupplierDetailDto {
  id: string;
  supplierType: SupplierType;
  taxCode?: string | null;
  name: string;
  address?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  defaultPaymentTermsDays: number;
  status: SupplierStatus;
  statusReason?: string | null;
  bankAccounts: BankAccountDto[];
  createdAt?: string;
  updatedAt?: string;
}

export interface SaveSupplierPayload {
  supplierType: SupplierType;
  taxCode?: string;
  name: string;
  address?: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  defaultPaymentTermsDays: number;
}

export interface SaveBankAccountPayload {
  bankName: string;
  branchName?: string;
  accountNumber: string;
  accountHolder: string;
  defaultAccount: boolean;
}

export const supplierApi = {
  listSuppliers: (params: {
    q?: string;
    status?: string;
    type?: string;
    page?: number;
    size?: number;
    sortBy?: string;
    sortDir?: 'asc' | 'desc';
  }) => {
    const sp = new URLSearchParams();
    if (params.q) sp.set('q', params.q);
    if (params.status && params.status !== 'ALL') sp.set('status', params.status);
    if (params.type && params.type !== 'ALL') sp.set('type', params.type);
    if (params.page !== undefined) sp.set('page', String(params.page));
    if (params.size !== undefined) sp.set('size', String(params.size));
    if (params.sortBy) sp.set('sortBy', params.sortBy);
    if (params.sortDir) sp.set('sortDir', params.sortDir);
    return apiRequest<PageResponseDto<SupplierSummaryDto>>(`/suppliers?${sp.toString()}`);
  },

  getSupplier: (id: string) => apiRequest<SupplierDetailDto>(`/suppliers/${id}`),

  createSupplier: (payload: SaveSupplierPayload) =>
    apiRequest<SupplierDetailDto>('/suppliers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateSupplier: (id: string, payload: SaveSupplierPayload) =>
    apiRequest<SupplierDetailDto>(`/suppliers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  updateSupplierStatus: (id: string, status: SupplierStatus, reason?: string) =>
    apiRequest<SupplierDetailDto>(`/suppliers/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason }),
    }),

  addBankAccount: (supplierId: string, payload: SaveBankAccountPayload) =>
    apiRequest<BankAccountDto>(`/suppliers/${supplierId}/bank-accounts`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateBankAccount: (bankId: string, payload: SaveBankAccountPayload) =>
    apiRequest<BankAccountDto>(`/supplier-bank-accounts/${bankId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  verifyBankAccount: (
    bankId: string,
    status: Extract<BankVerificationStatus, 'VERIFIED' | 'REJECTED'>,
    reason?: string
  ) =>
    apiRequest<BankAccountDto>(`/supplier-bank-accounts/${bankId}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason }),
    }),
};
