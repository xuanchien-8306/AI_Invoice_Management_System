import { apiRequest } from './apiClient';
import type { InvoiceDetailDto, InvoiceItemDto } from './invoiceApi';
import type { PageResponseDto } from './supplierApi';

export type AiJobStatus = 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'DEAD_LETTER';
export type AlertSeverity = 'CRITICAL' | 'WARNING' | 'INFO';
export type AlertStatus = 'OPEN' | 'ACKNOWLEDGED' | 'OVERRIDDEN' | 'RESOLVED';
export type BlockingPolicy = 'HARD_BLOCK' | 'SOFT_OVERRIDE' | 'NON_BLOCKING';
export type ReconciliationLayer = 'RULE_L1' | 'CROSS_AI_L2';

export interface ConfidenceEntryDto {
  score: number;
  page: number | null;
}

export interface ExtractedItemDto {
  lineNo: number;
  itemName: string;
  unit: string | null;
  quantity: number | null;
  unitPrice: number | null;
  discountAmount: number;
  lineSubtotal: number;
  taxRateCode: string;
  vatAmount: number;
  lineTotal: number;
}

export interface ExtractedInvoiceDataDto {
  invoiceSeries: string | null;
  invoiceNumber: string | null;
  issueDate: string | null;
  dueDate: string | null;
  sellerName: string | null;
  sellerTaxCode: string | null;
  sellerAddress: string | null;
  sellerBankAccount: string | null;
  buyerName: string | null;
  buyerTaxCode: string | null;
  currencyCode: string;
  subtotal: number | null;
  vatAmount: number | null;
  totalAmount: number | null;
  amountInWords: string | null;
  items: ExtractedItemDto[];
}

export interface FieldEvaluationDto {
  id: string;
  fieldName: string;
  aiValue: string | null;
  confirmedValue: string | null;
  exactMatch: boolean;
  aiConfidence: number | null;
  evaluatedAt: string;
}

export interface AiExtractionDto {
  invoiceId: string;
  jobId: string;
  resultId: string | null;
  jobStatus: AiJobStatus;
  attemptNo: number;
  provider: string;
  modelName: string | null;
  promptVersion: string | null;
  simulated: boolean;
  avgConfidence: number | null;
  processingMs: number | null;
  imageQualityWarnings: string[];
  extractedData: ExtractedInvoiceDataDto | null;
  confidenceMap: Record<string, ConfidenceEntryDto>;
  evaluations: FieldEvaluationDto[];
  legalNotice: string;
  errorCode: string | null;
  errorMessage: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface ApplyExtractionPayload {
  confirmApply: boolean;
  supplierId?: string | null;
  expenseCategoryId?: string | null;
  invoiceSeries?: string;
  invoiceNumber?: string;
  issueDate?: string;
  dueDate?: string;
  sellerNameRaw?: string;
  sellerTaxCode?: string;
  sellerAddressRaw?: string;
  sellerBankAccountRaw?: string;
  buyerNameRaw?: string;
  buyerTaxCode?: string;
  amountInWords?: string;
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

export interface ReconciliationAlertDto {
  alertId: string;
  invoiceId: string;
  invoiceSeries: string | null;
  invoiceNumber: string | null;
  sellerName: string | null;
  issueDate: string | null;
  totalAmount: number | null;
  runNo: number;
  ruleCode: string;
  layer: ReconciliationLayer;
  severity: AlertSeverity;
  blockingPolicy: BlockingPolicy;
  fieldName: string | null;
  status: AlertStatus;
  message: string;
  details: Record<string, unknown>;
  overrideReason: string | null;
  handledBy: string | null;
  handledByName: string | null;
  handledAt: string | null;
  createdAt: string;
}

export interface InvoiceReconciliationDto {
  invoiceId: string;
  runNo: number;
  canSubmitForApproval: boolean;
  legalLayerNotice: string;
  summary: {
    criticalCount: number;
    warningCount: number;
    infoCount: number;
    openHardBlockCount: number;
    openSoftOverrideCount: number;
  };
  alerts: ReconciliationAlertDto[];
}

export const MOCK_AI_SCENARIOS = [
  { value: 'COMPLETE_VALID', label: 'Hóa đơn chuẩn đầy đủ (đa thuế suất)' },
  { value: 'MULTI_LINE_MULTI_VAT', label: 'Nhiều dòng hàng & 4 mức thuế suất' },
  { value: 'MISSING_TAX_CODE', label: 'Thiếu MST người bán (ảnh mờ)' },
  { value: 'MISSING_ISSUE_DATE', label: 'Thiếu ngày lập hóa đơn' },
  { value: 'INVALID_DATE_FORMAT', label: 'Sai định dạng ngày hóa đơn' },
  { value: 'TOTAL_MISMATCH', label: 'Tổng tiền lệch công thức (+150.000đ)' },
  { value: 'INVALID_TAX_RATE', label: 'Thuế suất không hợp lệ (VAT_12)' },
  { value: 'SUPPLIER_MISMATCH', label: 'Nhà cung cấp & STK lệch hồ sơ' },
  { value: 'SIMULATE_FAILURE', label: 'Giả lập lỗi kết nối AI (FAILED)' },
];

export const aiReconciliationApi = {
  triggerExtraction(invoiceId: string, body?: { fileId?: string; scenario?: string }) {
    return apiRequest<AiExtractionDto>(`/api/v1/invoices/${invoiceId}/ai-extraction`, {
      method: 'POST',
      body: JSON.stringify(body ?? {}),
    });
  },

  getLatestExtraction(invoiceId: string) {
    return apiRequest<AiExtractionDto>(`/api/v1/invoices/${invoiceId}/ai-extraction`);
  },

  getExtractionHistory(invoiceId: string) {
    return apiRequest<AiExtractionDto[]>(`/api/v1/invoices/${invoiceId}/ai-extraction/history`);
  },

  evaluateFields(invoiceId: string, fields: Array<{ fieldName: string; confirmedValue: string | null }>) {
    return apiRequest<FieldEvaluationDto[]>(`/api/v1/invoices/${invoiceId}/ai-extraction/evaluate`, {
      method: 'POST',
      body: JSON.stringify({ fields }),
    });
  },

  applyExtraction(invoiceId: string, payload: ApplyExtractionPayload) {
    return apiRequest<InvoiceDetailDto>(`/api/v1/invoices/${invoiceId}/ai-extraction/apply`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  runReconciliation(invoiceId: string) {
    return apiRequest<InvoiceReconciliationDto>(`/api/v1/invoices/${invoiceId}/reconciliation/rerun`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  getInvoiceReconciliation(invoiceId: string) {
    return apiRequest<InvoiceReconciliationDto>(`/api/v1/invoices/${invoiceId}/reconciliation`);
  },

  listAlerts(params: {
    severity?: AlertSeverity | '';
    status?: AlertStatus | '';
    blockingPolicy?: BlockingPolicy | '';
    query?: string;
    page?: number;
    size?: number;
  }) {
    const qs = new URLSearchParams();
    if (params.severity) qs.set('severity', params.severity);
    if (params.status) qs.set('status', params.status);
    if (params.blockingPolicy) qs.set('blockingPolicy', params.blockingPolicy);
    if (params.query) qs.set('query', params.query);
    qs.set('page', String(params.page ?? 0));
    qs.set('size', String(params.size ?? 20));
    return apiRequest<PageResponseDto<ReconciliationAlertDto>>(`/api/v1/reconciliation/alerts?${qs.toString()}`);
  },

  getAlertDetail(alertId: string) {
    return apiRequest<ReconciliationAlertDto>(`/api/v1/reconciliation/alerts/${alertId}`);
  },

  handleAlert(alertId: string, payload: { action: 'ACKNOWLEDGE' | 'OVERRIDE'; reason?: string }) {
    return apiRequest<ReconciliationAlertDto>(`/api/v1/reconciliation-alerts/${alertId}/handle`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

export function mapExtractedItemsToInvoiceItems(items: ExtractedItemDto[]): InvoiceItemDto[] {
  return items.map((it) => ({
    lineNo: it.lineNo,
    itemName: it.itemName,
    unit: it.unit,
    quantity: it.quantity,
    unitPrice: it.unitPrice,
    discountAmount: it.discountAmount ?? 0,
    lineSubtotal: it.lineSubtotal,
    taxRateCode: it.taxRateCode,
    vatAmount: it.vatAmount,
    lineTotal: it.lineTotal,
  }));
}
