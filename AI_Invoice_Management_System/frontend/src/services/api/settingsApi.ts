import { apiRequest } from './apiClient';

export interface CompanyProfileDto {
  legalName: string;
  taxCode: string;
  address?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  primaryBankName?: string | null;
  primaryBankAccount?: string | null;
  fiscalYearStartMonth: number;
  updatedAt?: string;
}

export interface SystemConfigurationDto {
  configKey: string;
  configValue: string;
  dataType: 'INT' | 'DECIMAL' | 'STRING' | 'BOOL';
  description?: string | null;
  editable: boolean;
  updatedAt?: string;
}

export interface TaxRateDto {
  code: string;
  label: string;
  ratePercent: number;
  taxable: boolean;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  active: boolean;
}

export interface ExpenseCategoryDto {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  active: boolean;
  createdAt?: string;
}

export const settingsApi = {
  getCompanyProfile: () => apiRequest<CompanyProfileDto>('/company-profile'),
  updateCompanyProfile: (payload: Omit<CompanyProfileDto, 'updatedAt'>) =>
    apiRequest<CompanyProfileDto>('/company-profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  listConfigurations: () => apiRequest<SystemConfigurationDto[]>('/configurations'),
  updateConfiguration: (key: string, configValue: string) =>
    apiRequest<SystemConfigurationDto>(`/configurations/${encodeURIComponent(key)}`, {
      method: 'PUT',
      body: JSON.stringify({ configValue }),
    }),

  listTaxRates: (params?: { q?: string; active?: boolean }) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.active !== undefined) sp.set('active', String(params.active));
    const qs = sp.toString();
    return apiRequest<TaxRateDto[]>(`/tax-rates${qs ? `?${qs}` : ''}`);
  },
  createTaxRate: (payload: TaxRateDto) =>
    apiRequest<TaxRateDto>('/tax-rates', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateTaxRate: (code: string, payload: TaxRateDto) =>
    apiRequest<TaxRateDto>(`/tax-rates/${encodeURIComponent(code)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  toggleTaxRate: (code: string, active: boolean) =>
    apiRequest<TaxRateDto>(`/tax-rates/${encodeURIComponent(code)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ active }),
    }),

  listExpenseCategories: (params?: { q?: string; active?: boolean }) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.active !== undefined) sp.set('active', String(params.active));
    const qs = sp.toString();
    return apiRequest<ExpenseCategoryDto[]>(`/expense-categories${qs ? `?${qs}` : ''}`);
  },
  createExpenseCategory: (payload: { code: string; name: string; description?: string }) =>
    apiRequest<ExpenseCategoryDto>('/expense-categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateExpenseCategory: (id: string, payload: { code: string; name: string; description?: string }) =>
    apiRequest<ExpenseCategoryDto>(`/expense-categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  toggleExpenseCategory: (id: string, active: boolean) =>
    apiRequest<ExpenseCategoryDto>(`/expense-categories/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ active }),
    }),
};
