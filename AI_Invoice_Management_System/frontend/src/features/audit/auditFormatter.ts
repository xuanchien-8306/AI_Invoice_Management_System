import type { AuditLogDto } from '../../services/api/reportingAuditNotificationApi';
import { formatVnd } from '../../utils/format';

export interface ActionMeta {
  label: string;
  pastTensePhrase: string;
  description?: string;
  isAccessOnly?: boolean;
  resultLabel?: 'Thành công' | 'Thất bại' | 'Đã ghi nhận';
  unclassified?: boolean;
}

const ACTION_MAP: Record<string, ActionMeta> = {
  ACCESS_PRESIGNED_URL: {
    label: 'Truy cập tệp hóa đơn',
    pastTensePhrase: 'đã truy cập tệp hóa đơn',
    description: 'Người dùng đã yêu cầu truy cập liên kết tạm thời của tệp hóa đơn.',
    isAccessOnly: true,
    resultLabel: 'Đã ghi nhận',
  },
  UPLOAD_INVOICE_FILE: {
    label: 'Tải tệp hóa đơn lên',
    pastTensePhrase: 'đã tải tệp hóa đơn lên hệ thống',
    resultLabel: 'Đã ghi nhận',
  },
  CREATE_INVOICE_UPLOAD: {
    label: 'Tạo hóa đơn từ tệp tải lên',
    pastTensePhrase: 'đã tạo hóa đơn từ tệp chứng từ tải lên',
    resultLabel: 'Đã ghi nhận',
  },
  CREATE_INVOICE: {
    label: 'Tạo hóa đơn',
    pastTensePhrase: 'đã tạo hóa đơn mới',
    resultLabel: 'Đã ghi nhận',
  },
  UPDATE_INVOICE: {
    label: 'Cập nhật hóa đơn',
    pastTensePhrase: 'đã cập nhật thông tin hóa đơn',
    resultLabel: 'Đã ghi nhận',
  },
  VERIFY_INVOICE: {
    label: 'Xác minh hóa đơn',
    pastTensePhrase: 'đã xác minh dữ liệu hóa đơn',
    resultLabel: 'Đã ghi nhận',
  },
  VOID_INVOICE: {
    label: 'Hủy hóa đơn',
    pastTensePhrase: 'đã hủy hóa đơn',
    resultLabel: 'Đã ghi nhận',
  },
  AI_EXTRACT_SUCCEEDED: {
    label: 'Trích xuất AI thành công',
    pastTensePhrase: 'đã chạy trích xuất AI thành công',
    resultLabel: 'Thành công',
  },
  AI_EXTRACT_FAILED: {
    label: 'Trích xuất AI thất bại',
    pastTensePhrase: 'đã chạy trích xuất AI nhưng không thành công',
    resultLabel: 'Thất bại',
  },
  EVALUATE_AI_FIELDS: {
    label: 'Đánh giá kết quả trích xuất AI',
    pastTensePhrase: 'đã đánh giá độ chính xác trường dữ liệu AI',
    resultLabel: 'Đã ghi nhận',
  },
  APPLY_AI_EXTRACTION: {
    label: 'Áp dụng dữ liệu AI vào hóa đơn',
    pastTensePhrase: 'đã xác nhận áp dụng dữ liệu AI vào hóa đơn',
    resultLabel: 'Đã ghi nhận',
  },
  RUN_RECONCILIATION: {
    label: 'Chạy đối soát hóa đơn',
    pastTensePhrase: 'đã chạy đối soát 3 lớp cho hóa đơn',
    description: 'Hệ thống đã kiểm tra trùng lặp, công thức thuế và đối chiếu hồ sơ nhà cung cấp.',
    isAccessOnly: true,
    resultLabel: 'Đã ghi nhận',
  },
  HANDLE_RECONCILIATION_ALERT: {
    label: 'Xử lý cảnh báo đối soát',
    pastTensePhrase: 'đã xử lý cảnh báo đối soát',
    resultLabel: 'Đã ghi nhận',
  },
  SUBMIT_APPROVAL: {
    label: 'Trình hóa đơn phê duyệt',
    pastTensePhrase: 'đã trình hóa đơn lên phê duyệt',
    resultLabel: 'Đã ghi nhận',
  },
  SUBMIT_INVOICE: {
    label: 'Trình hóa đơn phê duyệt',
    pastTensePhrase: 'đã trình hóa đơn lên phê duyệt',
    resultLabel: 'Đã ghi nhận',
  },
  APPROVE_INVOICE: {
    label: 'Phê duyệt hóa đơn',
    pastTensePhrase: 'đã phê duyệt hóa đơn',
    resultLabel: 'Đã ghi nhận',
  },
  REQUEST_REVISION: {
    label: 'Yêu cầu chỉnh sửa hóa đơn',
    pastTensePhrase: 'đã yêu cầu chỉnh sửa hóa đơn',
    resultLabel: 'Đã ghi nhận',
  },
  REJECT_INVOICE: {
    label: 'Từ chối hóa đơn',
    pastTensePhrase: 'đã từ chối hóa đơn',
    resultLabel: 'Đã ghi nhận',
  },
  REVOKE_APPROVAL: {
    label: 'Thu hồi phê duyệt',
    pastTensePhrase: 'đã thu hồi phê duyệt hóa đơn',
    resultLabel: 'Đã ghi nhận',
  },
  CREATE_PAYMENT: {
    label: 'Ghi nhận thanh toán',
    pastTensePhrase: 'đã ghi nhận giao dịch thanh toán',
    resultLabel: 'Đã ghi nhận',
  },
  RECORD_PAYMENT: {
    label: 'Ghi nhận thanh toán',
    pastTensePhrase: 'đã ghi nhận giao dịch thanh toán',
    resultLabel: 'Đã ghi nhận',
  },
  VOID_PAYMENT: {
    label: 'Hủy giao dịch thanh toán',
    pastTensePhrase: 'đã hủy giao dịch thanh toán',
    resultLabel: 'Đã ghi nhận',
  },
  CREATE_SUPPLIER: {
    label: 'Thêm nhà cung cấp',
    pastTensePhrase: 'đã thêm nhà cung cấp mới',
    resultLabel: 'Đã ghi nhận',
  },
  UPDATE_SUPPLIER: {
    label: 'Cập nhật nhà cung cấp',
    pastTensePhrase: 'đã cập nhật thông tin nhà cung cấp',
    resultLabel: 'Đã ghi nhận',
  },
  UPDATE_SUPPLIER_STATUS: {
    label: 'Đổi trạng thái nhà cung cấp',
    pastTensePhrase: 'đã thay đổi trạng thái nhà cung cấp',
    resultLabel: 'Đã ghi nhận',
  },
  ADD_BANK_ACCOUNT: {
    label: 'Thêm tài khoản ngân hàng NCC',
    pastTensePhrase: 'đã thêm tài khoản ngân hàng cho nhà cung cấp',
    resultLabel: 'Đã ghi nhận',
  },
  UPDATE_BANK_ACCOUNT: {
    label: 'Cập nhật tài khoản ngân hàng NCC',
    pastTensePhrase: 'đã cập nhật tài khoản ngân hàng nhà cung cấp',
    resultLabel: 'Đã ghi nhận',
  },
  VERIFY_BANK_ACCOUNT: {
    label: 'Xác minh tài khoản ngân hàng NCC',
    pastTensePhrase: 'đã xác minh tài khoản ngân hàng nhà cung cấp',
    resultLabel: 'Đã ghi nhận',
  },
  REJECT_BANK_ACCOUNT: {
    label: 'Từ chối tài khoản ngân hàng NCC',
    pastTensePhrase: 'đã từ chối tài khoản ngân hàng nhà cung cấp',
    resultLabel: 'Đã ghi nhận',
  },
  UPDATE_COMPANY_PROFILE: {
    label: 'Cập nhật thông tin doanh nghiệp',
    pastTensePhrase: 'đã cập nhật thông tin doanh nghiệp',
    resultLabel: 'Đã ghi nhận',
  },
  UPDATE_CONFIG: {
    label: 'Thay đổi cài đặt hệ thống',
    pastTensePhrase: 'đã thay đổi cấu hình hệ thống',
    resultLabel: 'Đã ghi nhận',
  },
  UPDATE_SETTINGS: {
    label: 'Thay đổi cài đặt',
    pastTensePhrase: 'đã thay đổi cài đặt hệ thống',
    resultLabel: 'Đã ghi nhận',
  },
  CREATE_TAX_RATE: {
    label: 'Thêm thuế suất GTGT',
    pastTensePhrase: 'đã thêm mức thuế suất mới',
    resultLabel: 'Đã ghi nhận',
  },
  UPDATE_TAX_RATE: {
    label: 'Cập nhật thuế suất GTGT',
    pastTensePhrase: 'đã cập nhật mức thuế suất',
    resultLabel: 'Đã ghi nhận',
  },
  TOGGLE_TAX_RATE: {
    label: 'Bật/tắt thuế suất GTGT',
    pastTensePhrase: 'đã thay đổi trạng thái áp dụng thuế suất',
    resultLabel: 'Đã ghi nhận',
  },
  CREATE_EXPENSE_CATEGORY: {
    label: 'Thêm danh mục chi phí',
    pastTensePhrase: 'đã thêm danh mục chi phí mới',
    resultLabel: 'Đã ghi nhận',
  },
  UPDATE_EXPENSE_CATEGORY: {
    label: 'Cập nhật danh mục chi phí',
    pastTensePhrase: 'đã cập nhật danh mục chi phí',
    resultLabel: 'Đã ghi nhận',
  },
  TOGGLE_EXPENSE_CATEGORY: {
    label: 'Bật/tắt danh mục chi phí',
    pastTensePhrase: 'đã thay đổi trạng thái danh mục chi phí',
    resultLabel: 'Đã ghi nhận',
  },
  LOGIN: {
    label: 'Đăng nhập',
    pastTensePhrase: 'đã đăng nhập hệ thống',
    isAccessOnly: true,
    resultLabel: 'Đã ghi nhận',
  },
  LOGOUT: {
    label: 'Đăng xuất',
    pastTensePhrase: 'đã đăng xuất khỏi hệ thống',
    isAccessOnly: true,
    resultLabel: 'Đã ghi nhận',
  },
};

export const ENTITY_TYPE_LABELS: Record<string, string> = {
  INVOICE: 'Hóa đơn',
  INVOICE_FILE: 'Tệp hóa đơn',
  AI_EXTRACTION: 'Trích xuất AI',
  RECONCILIATION: 'Đối soát hóa đơn',
  RECONCILIATION_ALERT: 'Cảnh báo đối soát',
  APPROVAL: 'Phê duyệt hóa đơn',
  PAYMENT: 'Giao dịch thanh toán',
  SUPPLIER: 'Nhà cung cấp',
  SUPPLIER_BANK_ACCOUNT: 'Tài khoản ngân hàng NCC',
  COMPANY_PROFILE: 'Thông tin doanh nghiệp',
  SYSTEM_CONFIG: 'Cấu hình hệ thống',
  TAX_RATE: 'Thuế suất GTGT',
  EXPENSE_CATEGORY: 'Danh mục chi phí',
  USER: 'Người dùng',
  AUTH: 'Phiên đăng nhập',
  SETTINGS: 'Cài đặt hệ thống',
};

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Quản trị viên (ADMIN)',
  ACCOUNTANT: 'Kế toán (ACCOUNTANT)',
  MANAGER: 'Quản lý (MANAGER)',
  SYSTEM: 'Hệ thống',
};

const FIELD_LABELS: Record<string, string> = {
  legalName: 'Tên pháp lý doanh nghiệp',
  taxCode: 'Mã số thuế',
  address: 'Địa chỉ',
  email: 'Email',
  phone: 'Số điện thoại',
  name: 'Tên',
  code: 'Mã',
  label: 'Nhãn hiển thị',
  description: 'Mô tả',
  status: 'Trạng thái',
  active: 'Đang áp dụng',
  ratePercent: 'Thuế suất (%)',
  invoiceSeries: 'Ký hiệu hóa đơn',
  invoiceNumber: 'Số hóa đơn',
  issueDate: 'Ngày lập hóa đơn',
  dueDate: 'Ngày đến hạn',
  sellerNameRaw: 'Tên người bán',
  sellerTaxCode: 'MST người bán',
  buyerTaxCode: 'MST người mua',
  subtotal: 'Tiền trước thuế',
  vatAmount: 'Tiền thuế GTGT',
  totalAmount: 'Tổng tiền',
  paidAmount: 'Đã thanh toán',
  remainingAmount: 'Còn phải trả',
  amount: 'Số tiền',
  newPaidAmount: 'Tổng đã thanh toán mới',
  newRemainingAmount: 'Số tiền còn lại mới',
  newPaymentStatus: 'Trạng thái thanh toán mới',
  paymentMethod: 'Phương thức thanh toán',
  processingStatus: 'Trạng thái xử lý',
  approvalStatus: 'Trạng thái phê duyệt',
  paymentStatus: 'Trạng thái thanh toán',
  bankName: 'Ngân hàng',
  accountNumber: 'Số tài khoản',
  accountHolder: 'Chủ tài khoản',
  verificationStatus: 'Trạng thái xác minh',
  provider: 'Nhà cung cấp AI',
  simulated: 'Dữ liệu giả lập',
  avgConfidence: 'Độ tin cậy trung bình',
  attemptNo: 'Lần trích xuất',
  runNo: 'Lần đối soát',
  triggeredCount: 'Số cảnh báo phát hiện',
  evaluatedCount: 'Số trường đã đánh giá',
  originalFilename: 'Tên tệp',
  notes: 'Ghi chú',
  voidReason: 'Lý do hủy',
};

const CURRENCY_FIELDS = new Set([
  'subtotal',
  'vatAmount',
  'totalAmount',
  'paidAmount',
  'remainingAmount',
  'amount',
  'newPaidAmount',
  'newRemainingAmount',
]);

const SKIP_TECHNICAL_KEYS = new Set([
  'id',
  'invoiceId',
  'supplierId',
  'expenseCategoryId',
  'paymentId',
  'jobId',
  'resultId',
  'createdBy',
  'updatedBy',
  'version',
  'items',
  'files',
  'taxSummaries',
  'bankAccounts',
  'createdAt',
  'updatedAt',
]);

export function getActionMeta(actionCode: string): ActionMeta {
  const known = ACTION_MAP[actionCode];
  if (known) return known;
  const readable = actionCode
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map((w, i) => (i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(' ');
  return {
    label: readable || actionCode,
    pastTensePhrase: `đã thực hiện thao tác "${readable || actionCode}"`,
    resultLabel: 'Đã ghi nhận',
    unclassified: true,
  };
}

export function getEntityTypeLabel(entityType: string): string {
  return ENTITY_TYPE_LABELS[entityType] ?? entityType;
}

export function cleanActorName(name: string | null | undefined): string {
  if (!name || !name.trim()) return 'Hệ thống';
  return name.replace(/\s*\(Dev\)\s*/gi, '').trim();
}

export function getRoleLabel(role: string | null | undefined): string {
  if (!role) return 'Hệ thống';
  return ROLE_LABELS[role.toUpperCase()] ?? role;
}

export function formatAuditDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(d);
}

export interface ParsedPayload {
  kind: 'empty' | 'string' | 'primitive' | 'object' | 'array' | 'invalid';
  value: unknown;
  raw: string | null;
}

export function safeParseJson(raw: string | null | undefined): ParsedPayload {
  if (raw == null || raw.trim() === '' || raw.trim() === 'null') {
    return { kind: 'empty', value: null, raw: raw ?? null };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || parsed === undefined) {
      return { kind: 'empty', value: null, raw };
    }
    if (typeof parsed === 'string') {
      return { kind: 'string', value: parsed, raw };
    }
    if (Array.isArray(parsed)) {
      return { kind: 'array', value: parsed, raw };
    }
    if (typeof parsed === 'object') {
      return { kind: 'object', value: parsed as Record<string, unknown>, raw };
    }
    return { kind: 'primitive', value: parsed, raw };
  } catch {
    return { kind: 'invalid', value: raw, raw };
  }
}

export function extractFriendlyObjectSubtitle(log: AuditLogDto): { label: string; value: string } | null {
  const after = safeParseJson(log.afterJson);
  const before = safeParseJson(log.beforeJson);

  if (log.entityType === 'INVOICE_FILE') {
    if (after.kind === 'string' && String(after.value).trim()) {
      return { label: 'Tên tệp', value: String(after.value) };
    }
    if (after.kind === 'object') {
      const obj = after.value as Record<string, unknown>;
      if (typeof obj.originalFilename === 'string') {
        return { label: 'Tên tệp', value: obj.originalFilename };
      }
    }
  }

  const candidateObj =
    after.kind === 'object'
      ? (after.value as Record<string, unknown>)
      : before.kind === 'object'
        ? (before.value as Record<string, unknown>)
        : null;

  if (candidateObj) {
    if (typeof candidateObj.invoiceSeries === 'string' && typeof candidateObj.invoiceNumber === 'string') {
      return { label: 'Số hóa đơn', value: `${candidateObj.invoiceSeries} / ${candidateObj.invoiceNumber}` };
    }
    if (typeof candidateObj.name === 'string' && candidateObj.name.trim()) {
      return { label: 'Tên', value: candidateObj.name };
    }
    if (typeof candidateObj.legalName === 'string' && candidateObj.legalName.trim()) {
      return { label: 'Doanh nghiệp', value: candidateObj.legalName };
    }
    if (typeof candidateObj.accountNumber === 'string') {
      const bank = typeof candidateObj.bankName === 'string' ? ` (${candidateObj.bankName})` : '';
      return { label: 'Số tài khoản', value: `${candidateObj.accountNumber}${bank}` };
    }
    if (typeof candidateObj.label === 'string' && candidateObj.label.trim()) {
      return { label: 'Mục', value: candidateObj.label };
    }
  }

  if (log.entityType === 'SYSTEM_CONFIG' || log.entityType === 'TAX_RATE') {
    return { label: 'Mã cấu hình', value: log.entityId };
  }

  return null;
}

export interface DiffRow {
  fieldKey: string;
  fieldLabel: string;
  beforeDisplay: string;
  afterDisplay: string;
  changed: boolean;
}

function formatFieldValue(key: string, val: unknown): string {
  if (val === null || val === undefined || val === '') return '—';
  if (typeof val === 'boolean') return val ? 'Có' : 'Không';
  if (typeof val === 'number') {
    if (CURRENCY_FIELDS.has(key)) return formatVnd(val);
    if (key === 'avgConfidence') return `${Math.round(val * 100)}%`;
    return String(val);
  }
  if (typeof val === 'string') {
    if (CURRENCY_FIELDS.has(key) && !Number.isNaN(Number(val))) return formatVnd(Number(val));
    return val;
  }
  return JSON.stringify(val);
}

export function buildHumanReadableDiff(log: AuditLogDto): {
  mode: 'access_event' | 'no_change' | 'simple_transition' | 'object_table' | 'raw_safe';
  summaryText: string;
  beforeText: string;
  afterText: string;
  rows: DiffRow[];
} {
  const actionMeta = getActionMeta(log.action);
  const before = safeParseJson(log.beforeJson);
  const after = safeParseJson(log.afterJson);

  // Access-only events (e.g. ACCESS_PRESIGNED_URL, RUN_RECONCILIATION)
  if (actionMeta.isAccessOnly) {
    const afterNote =
      log.entityType === 'INVOICE_FILE' && after.kind === 'string'
        ? `Ghi nhận tên tệp được truy cập: ${String(after.value)}`
        : after.kind === 'object'
          ? 'Ghi nhận thông số thực thi của thao tác.'
          : 'Không có dữ liệu thay đổi.';
    return {
      mode: 'access_event',
      summaryText: actionMeta.description ?? `${cleanActorName(log.actorName)} ${actionMeta.pastTensePhrase}.`,
      beforeText: 'Không có dữ liệu thay đổi.',
      afterText: afterNote,
      rows:
        after.kind === 'object'
          ? objectToRows(null, after.value as Record<string, unknown>)
          : [],
    };
  }

  if (before.kind === 'empty' && after.kind === 'empty') {
    return {
      mode: 'no_change',
      summaryText: 'Không có dữ liệu thay đổi được ghi nhận cho thao tác này.',
      beforeText: 'Không có dữ liệu thay đổi.',
      afterText: 'Không có dữ liệu thay đổi.',
      rows: [],
    };
  }

  if (before.kind === 'invalid' || after.kind === 'invalid') {
    return {
      mode: 'raw_safe',
      summaryText: 'Dữ liệu ghi nhận ở dạng văn bản thuần (không phải cấu trúc bảng).',
      beforeText: before.kind === 'empty' ? 'Không có dữ liệu thay đổi.' : String(before.value),
      afterText: after.kind === 'empty' ? 'Không có dữ liệu thay đổi.' : String(after.value),
      rows: [],
    };
  }

  if (before.kind === 'object' || after.kind === 'object') {
    const bObj = before.kind === 'object' ? (before.value as Record<string, unknown>) : null;
    const aObj = after.kind === 'object' ? (after.value as Record<string, unknown>) : null;
    const rows = objectToRows(bObj, aObj);
    const changedCount = rows.filter((r) => r.changed).length;
    return {
      mode: 'object_table',
      summaryText:
        bObj && aObj
          ? `Có ${changedCount} trường thông tin thay đổi giữa trước và sau thao tác.`
          : aObj
            ? `Ghi nhận ${rows.length} trường thông tin sau thao tác.`
            : `Ghi nhận ${rows.length} trường thông tin trước thao tác.`,
      beforeText: bObj ? '' : 'Không có dữ liệu trước thao tác.',
      afterText: aObj ? '' : 'Không có dữ liệu sau thao tác.',
      rows,
    };
  }

  // Simple string / primitive transition (e.g. "PENDING_APPROVAL" -> "APPROVED", "true" -> "false")
  return {
    mode: 'simple_transition',
    summaryText: 'Trạng thái hoặc giá trị đã được cập nhật.',
    beforeText: before.kind === 'empty' ? 'Không có dữ liệu trước thao tác.' : formatFieldValue('', before.value),
    afterText: after.kind === 'empty' ? 'Không có dữ liệu sau thao tác.' : formatFieldValue('', after.value),
    rows: [],
  };
}

function objectToRows(
  before: Record<string, unknown> | null,
  after: Record<string, unknown> | null,
): DiffRow[] {
  const keys = new Set<string>();
  if (before) Object.keys(before).forEach((k) => keys.add(k));
  if (after) Object.keys(after).forEach((k) => keys.add(k));

  const rows: DiffRow[] = [];
  for (const key of keys) {
    if (SKIP_TECHNICAL_KEYS.has(key)) continue;
    const bVal = before ? before[key] : undefined;
    const aVal = after ? after[key] : undefined;
    // Skip nested complex arrays/objects in simple view
    if ((bVal && typeof bVal === 'object') || (aVal && typeof aVal === 'object')) continue;

    const beforeDisplay = formatFieldValue(key, bVal);
    const afterDisplay = formatFieldValue(key, aVal);
    const changed = before !== null && after !== null && beforeDisplay !== afterDisplay;

    rows.push({
      fieldKey: key,
      fieldLabel: FIELD_LABELS[key] ?? key,
      beforeDisplay,
      afterDisplay,
      changed,
    });
  }
  // Put changed fields first when comparing before & after
  if (before && after) {
    rows.sort((a, b) => Number(b.changed) - Number(a.changed));
  }
  return rows;
}
