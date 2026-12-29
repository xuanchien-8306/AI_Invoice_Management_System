import type {
  AlertSeverity,
  ApprovalStatus,
  BankVerificationStatus,
  BlockingPolicy,
  InvoiceType,
  NotificationItem,
  PaymentMethod,
  PaymentStatus,
  ProcessingStatus,
  SupplierStatus,
  SupplierType,
  UserRole,
  UserStatus,
} from '../../types/common';

export interface SupplierBankAccount {
  id: string;
  bankName: string;
  branch: string;
  accountNumber: string;
  accountHolder: string;
  status: BankVerificationStatus;
  createdBy: string;
  verifiedBy?: string;
  isDefault?: boolean;
}

export interface Supplier {
  id: string;
  code: string;
  name: string;
  taxCode: string;
  type: SupplierType;
  status: SupplierStatus;
  address: string;
  email: string;
  phone: string;
  contactPerson: string;
  defaultPaymentTermsDays: number;
  category: string;
  totalInvoiced: number;
  outstandingDebt: number;
  invoiceCount: number;
  bankAccounts: SupplierBankAccount[];
  notes?: string;
}

export interface InvoiceLineItem {
  id: string;
  description: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  taxRateCode: string;
  taxRatePercent: number;
  subtotal: number;
  vatAmount: number;
  total: number;
}

export interface ReconciliationAlert {
  id: string;
  code: string;
  title: string;
  detail: string;
  severity: AlertSeverity;
  policy: BlockingPolicy;
  acknowledged?: boolean;
  overrideReason?: string;
}

export interface PaymentRecord {
  id: string;
  invoiceId: string;
  invoiceCode: string;
  supplierName: string;
  paymentDate: string;
  amount: number;
  method: PaymentMethod;
  referenceCode: string;
  bankAccountUsed?: string;
  voucherFileName?: string;
  createdBy: string;
  status: 'COMPLETED' | 'VOIDED';
  voidReason?: string;
}

export interface InvoiceRevision {
  version: number;
  milestone: 'VERIFIED' | 'SUBMITTED' | 'APPROVED' | 'REVOKED' | 'VOIDED' | 'REVISION_REQUESTED';
  actor: string;
  timestamp: string;
  note: string;
  totalAmount: number;
}

export interface Invoice {
  id: string;
  code: string;
  invoiceSeries: string;
  invoiceNumber: string;
  invoiceType: InvoiceType;
  supplierId: string;
  supplierName: string;
  supplierTaxCode: string;
  buyerTaxCode: string;
  issueDate: string;
  dueDate: string;
  expenseCategory: string;
  subtotal: number;
  vatAmount: number;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  processingStatus: ProcessingStatus;
  approvalStatus: ApprovalStatus;
  paymentStatus: PaymentStatus;
  isOverdue: boolean;
  overdueDays: number;
  aiConfidence: number;
  aiProvider: string;
  fileName: string;
  filePages: number;
  createdBy: string;
  submittedBy?: string;
  approvedBy?: string;
  approvalNote?: string;
  lineItems: InvoiceLineItem[];
  alerts: ReconciliationAlert[];
  revisions: InvoiceRevision[];
}

export interface UserAccount {
  id: string;
  fullName: string;
  initials: string;
  email: string;
  phone: string;
  department: string;
  role: UserRole;
  status: UserStatus;
  lastLogin: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  actorRole: UserRole | 'SYSTEM_AI';
  action: string;
  module: 'INVOICE' | 'APPROVAL' | 'PAYMENT' | 'SUPPLIER' | 'USER' | 'SETTINGS' | 'AI';
  targetCode: string;
  summary: string;
  ipAddress: string;
  sensitivity: 'NORMAL' | 'HIGH';
  beforeJson?: string;
  afterJson?: string;
  reason?: string;
}

export interface TaxRateConfig {
  code: string;
  label: string;
  ratePercent: number;
  isTaxable: boolean;
  active: boolean;
}

export interface ExpenseCategoryConfig {
  id: string;
  code: string;
  name: string;
  description: string;
  active: boolean;
}

export interface SystemSettings {
  companyName: string;
  companyTaxCode: string;
  companyAddress: string;
  companyBankAccount: string;
  fiscalYearStart: string;
  roundingToleranceVnd: number;
  nonCashPaymentThresholdVnd: number;
  dueReminderDays: number;
  aiProvider: 'MOCK_AI' | 'PADDLE_OCR' | 'GEMINI';
  aiMonthlyBudgetUsd: number;
  aiUsedBudgetUsd: number;
  notifyDueSoon: boolean;
  notifyPendingApproval: boolean;
  notifyCriticalAlert: boolean;
  notifyEmailDigest: boolean;
}

export const INITIAL_SETTINGS: SystemSettings = {
  companyName: 'Công ty Cổ phần Minh Phát',
  companyTaxCode: '0312456789',
  companyAddress: 'Tầng 8, 285 Cách Mạng Tháng Tám, Phường 12, Quận 10, TP. Hồ Chí Minh',
  companyBankAccount: '0071000894512 — Vietcombank CN TP.HCM',
  fiscalYearStart: '01/01',
  roundingToleranceVnd: 5,
  nonCashPaymentThresholdVnd: 20_000_000,
  dueReminderDays: 3,
  aiProvider: 'MOCK_AI',
  aiMonthlyBudgetUsd: 150,
  aiUsedBudgetUsd: 68.4,
  notifyDueSoon: true,
  notifyPendingApproval: true,
  notifyCriticalAlert: true,
  notifyEmailDigest: false,
};

export const INITIAL_TAX_RATES: TaxRateConfig[] = [
  { code: 'VAT10', label: 'GTGT 10%', ratePercent: 10, isTaxable: true, active: true },
  { code: 'VAT8', label: 'GTGT 8% (giảm thuế)', ratePercent: 8, isTaxable: true, active: true },
  { code: 'VAT5', label: 'GTGT 5%', ratePercent: 5, isTaxable: true, active: true },
  { code: 'VAT0', label: 'GTGT 0%', ratePercent: 0, isTaxable: true, active: true },
  { code: 'KCT', label: 'Không chịu thuế (KCT)', ratePercent: 0, isTaxable: false, active: true },
  { code: 'KKKNT', label: 'Không kê khai nộp thuế', ratePercent: 0, isTaxable: false, active: true },
];

export const INITIAL_EXPENSE_CATEGORIES: ExpenseCategoryConfig[] = [
  { id: 'cat-1', code: 'CP-LOG', name: 'Vận chuyển & Logistics', description: 'Cước vận tải, giao nhận hàng hóa', active: true },
  { id: 'cat-2', code: 'CP-TEL', name: 'Viễn thông & CNTT', description: 'Internet, chữ ký số, phần mềm, hạ tầng cloud', active: true },
  { id: 'cat-3', code: 'CP-UTI', name: 'Điện nước & Tiện ích', description: 'Điện, nước, phí quản lý tòa nhà', active: true },
  { id: 'cat-4', code: 'CP-OFF', name: 'Văn phòng phẩm', description: 'Giấy in, dụng cụ và thiết bị văn phòng', active: true },
  { id: 'cat-5', code: 'CP-MKT', name: 'Marketing & Quảng cáo', description: 'Truyền thông, sự kiện, quảng cáo số', active: true },
  { id: 'cat-6', code: 'CP-CON', name: 'Dịch vụ tư vấn & Pháp lý', description: 'Kiểm toán, tư vấn thuế, dịch vụ pháp lý', active: true },
];

export const INITIAL_SUPPLIERS: Supplier[] = [
  {
    id: 'sup-1',
    code: 'NCC-001',
    name: 'Công ty TNHH Logistics Á Châu',
    taxCode: '0314892104',
    type: 'DOMESTIC_ENTERPRISE',
    status: 'ACTIVE',
    address: '45 Nguyễn Văn Linh, Quận 7, TP. Hồ Chí Minh',
    email: 'ketoan@achaulogistics.vn',
    phone: '028 3872 9910',
    contactPerson: 'Lê Quốc Bảo',
    defaultPaymentTermsDays: 30,
    category: 'Vận chuyển & Logistics',
    totalInvoiced: 486_200_000,
    outstandingDebt: 148_900_000,
    invoiceCount: 24,
    bankAccounts: [
      {
        id: 'ba-1',
        bankName: 'Vietcombank',
        branch: 'Chi nhánh Nam Sài Gòn',
        accountNumber: '0181003459821',
        accountHolder: 'CONG TY TNHH LOGISTICS A CHAU',
        status: 'VERIFIED',
        createdBy: 'Trần Thu Hà',
        verifiedBy: 'Nguyễn Minh Anh',
        isDefault: true,
      },
      {
        id: 'ba-2',
        bankName: 'Techcombank',
        branch: 'Chi nhánh Phú Mỹ Hưng',
        accountNumber: '19034582109012',
        accountHolder: 'CONG TY TNHH LOGISTICS A CHAU',
        status: 'PENDING_VERIFICATION',
        createdBy: 'Trần Thu Hà',
      },
    ],
    notes: 'Đối tác vận chuyển đường bộ và cảng chính từ năm 2024.',
  },
  {
    id: 'sup-2',
    code: 'NCC-002',
    name: 'Công ty TNHH Viettel Telecom',
    taxCode: '0100109106-011',
    type: 'DOMESTIC_ENTERPRISE',
    status: 'ACTIVE',
    address: 'Số 1 Giang Văn Minh, Ba Đình, Hà Nội',
    email: 'cskh.dn@viettel.com.vn',
    phone: '1800 8000',
    contactPerson: 'Phạm Hoàng Nam',
    defaultPaymentTermsDays: 15,
    category: 'Viễn thông & CNTT',
    totalInvoiced: 312_500_000,
    outstandingDebt: 84_500_000,
    invoiceCount: 18,
    bankAccounts: [
      {
        id: 'ba-3',
        bankName: 'MB Bank',
        branch: 'Sở Giao Dịch 1',
        accountNumber: '0011108899001',
        accountHolder: 'TONG CONG TY VIEN THONG VIETTEL',
        status: 'VERIFIED',
        createdBy: 'Trần Thu Hà',
        verifiedBy: 'Nguyễn Minh Anh',
        isDefault: true,
      },
    ],
  },
  {
    id: 'sup-3',
    code: 'NCC-003',
    name: 'Công ty CP Bán lẻ Kỹ thuật số FPT',
    taxCode: '0311609355',
    type: 'DOMESTIC_ENTERPRISE',
    status: 'ACTIVE',
    address: '261 Khánh Hội, Quận 4, TP. Hồ Chí Minh',
    email: 'b2b@fptretail.vn',
    phone: '028 7300 8899',
    contactPerson: 'Đỗ Thanh Tú',
    defaultPaymentTermsDays: 30,
    category: 'Viễn thông & CNTT',
    totalInvoiced: 245_800_000,
    outstandingDebt: 52_400_000,
    invoiceCount: 14,
    bankAccounts: [
      {
        id: 'ba-4',
        bankName: 'BIDV',
        branch: 'Chi nhánh TP.HCM',
        accountNumber: '31010002458910',
        accountHolder: 'CONG TY CP BAN LE KY THUAT SO FPT',
        status: 'VERIFIED',
        createdBy: 'Phạm Gia Huy',
        verifiedBy: 'Nguyễn Minh Anh',
        isDefault: true,
      },
    ],
  },
  {
    id: 'sup-4',
    code: 'NCC-004',
    name: 'Tổng công ty Điện lực TP.HCM',
    taxCode: '0300942001',
    type: 'DOMESTIC_ENTERPRISE',
    status: 'ACTIVE',
    address: '35 Tôn Đức Thắng, Quận 1, TP. Hồ Chí Minh',
    email: 'cskh@hcmpc.com.vn',
    phone: '1900 545454',
    contactPerson: 'Bộ phận Thu ngân EVN',
    defaultPaymentTermsDays: 10,
    category: 'Điện nước & Tiện ích',
    totalInvoiced: 398_400_000,
    outstandingDebt: 64_300_000,
    invoiceCount: 12,
    bankAccounts: [
      {
        id: 'ba-5',
        bankName: 'VietinBank',
        branch: 'Chi nhánh TP.HCM',
        accountNumber: '113000018923',
        accountHolder: 'TONG CONG TY DIEN LUC TP HCM',
        status: 'VERIFIED',
        createdBy: 'Trần Thu Hà',
        verifiedBy: 'Nguyễn Minh Anh',
        isDefault: true,
      },
    ],
  },
  {
    id: 'sup-5',
    code: 'NCC-005',
    name: 'Công ty CP Dịch vụ Giao Hàng Nhanh',
    taxCode: '0311907295',
    type: 'DOMESTIC_ENTERPRISE',
    status: 'ACTIVE',
    address: '405/15 Xô Viết Nghệ Tĩnh, Bình Thạnh, TP.HCM',
    email: 'billing@ghn.vn',
    phone: '1900 636677',
    contactPerson: 'Võ Minh Quân',
    defaultPaymentTermsDays: 20,
    category: 'Vận chuyển & Logistics',
    totalInvoiced: 194_600_000,
    outstandingDebt: 46_200_000,
    invoiceCount: 21,
    bankAccounts: [
      {
        id: 'ba-6',
        bankName: 'ACB',
        branch: 'Chi nhánh Sài Gòn',
        accountNumber: '882910456',
        accountHolder: 'CONG TY CP DICH VU GIAO HANG NHANH',
        status: 'VERIFIED',
        createdBy: 'Trần Thu Hà',
        verifiedBy: 'Nguyễn Minh Anh',
        isDefault: true,
      },
    ],
  },
  {
    id: 'sup-6',
    code: 'NCC-006',
    name: 'Công ty CP Tập đoàn Thiên Long',
    taxCode: '0301464830',
    type: 'DOMESTIC_ENTERPRISE',
    status: 'ACTIVE',
    address: 'Lô 6-8-10-12 Đường số 3, KCN Tân Tạo, Bình Tân, TP.HCM',
    email: 'sales.b2b@thienlongvn.com',
    phone: '028 3750 5555',
    contactPerson: 'Nguyễn Thảo Vy',
    defaultPaymentTermsDays: 30,
    category: 'Văn phòng phẩm',
    totalInvoiced: 92_300_000,
    outstandingDebt: 18_500_000,
    invoiceCount: 11,
    bankAccounts: [
      {
        id: 'ba-7',
        bankName: 'Vietcombank',
        branch: 'Chi nhánh Tân Bình',
        accountNumber: '0441000678912',
        accountHolder: 'CONG TY CP TAP DOAN THIEN LONG',
        status: 'VERIFIED',
        createdBy: 'Phạm Gia Huy',
        verifiedBy: 'Nguyễn Minh Anh',
        isDefault: true,
      },
    ],
  },
  {
    id: 'sup-7',
    code: 'NCC-007',
    name: 'Hộ kinh doanh In ấn Hoàng Gia',
    taxCode: '8429103847',
    type: 'HOUSEHOLD_BUSINESS',
    status: 'SUSPENDED',
    address: '112 Lý Thường Kiệt, Tân Bình, TP.HCM',
    email: 'inanhoanggia@gmail.com',
    phone: '0908 441 290',
    contactPerson: 'Trần Hoàng Gia',
    defaultPaymentTermsDays: 15,
    category: 'Marketing & Quảng cáo',
    totalInvoiced: 38_500_000,
    outstandingDebt: 0,
    invoiceCount: 5,
    bankAccounts: [],
    notes: 'Tạm khóa để cập nhật lại hồ sơ đăng ký kinh doanh và STK.',
  },
];

export const INITIAL_INVOICES: Invoice[] = [
  {
    id: 'inv-0892',
    code: 'HD-2026-0892',
    invoiceSeries: '1C26TLA',
    invoiceNumber: '0004892',
    invoiceType: 'STANDARD',
    supplierId: 'sup-1',
    supplierName: 'Công ty TNHH Logistics Á Châu',
    supplierTaxCode: '0314892104',
    buyerTaxCode: '0312456789',
    issueDate: '2026-12-26',
    dueDate: '2027-01-25',
    expenseCategory: 'Vận chuyển & Logistics',
    subtotal: 62_500_000,
    vatAmount: 5_000_000,
    totalAmount: 67_500_000,
    paidAmount: 0,
    remainingAmount: 67_500_000,
    processingStatus: 'NEEDS_REVIEW',
    approvalStatus: 'NOT_SUBMITTED',
    paymentStatus: 'UNPAID',
    isOverdue: false,
    overdueDays: 0,
    aiConfidence: 91,
    aiProvider: 'Mock AI Vision v1',
    fileName: 'HD_0004892_Logistics_AChau.pdf',
    filePages: 2,
    createdBy: 'Trần Thu Hà',
    lineItems: [
      {
        id: 'li-1',
        description: 'Cước vận chuyển container 40ft tuyến Cát Lái — Bình Dương (08 chuyến)',
        unit: 'Chuyến',
        quantity: 8,
        unitPrice: 6_500_000,
        discount: 0,
        taxRateCode: 'VAT8',
        taxRatePercent: 8,
        subtotal: 52_000_000,
        vatAmount: 4_160_000,
        total: 56_160_000,
      },
      {
        id: 'li-2',
        description: 'Phí nâng hạ, bốc xếp và lưu bãi cảng tháng 12/2026',
        unit: 'Gói',
        quantity: 1,
        unitPrice: 10_500_000,
        discount: 0,
        taxRateCode: 'VAT8',
        taxRatePercent: 8,
        subtotal: 10_500_000,
        vatAmount: 840_000,
        total: 11_340_000,
      },
    ],
    alerts: [
      {
        id: 'al-1',
        code: 'BANK_UNVERIFIED',
        title: 'Số tài khoản ngân hàng trên hóa đơn chưa được xác minh',
        detail: 'STK 19034582109012 (Techcombank) đang ở trạng thái Chờ xác minh (Maker–Checker).',
        severity: 'WARNING',
        policy: 'NON_BLOCKING',
        acknowledged: false,
      },
      {
        id: 'al-2',
        code: 'AI_LOW_CONFIDENCE',
        title: 'Độ tin cậy AI ở trường "Phí nâng hạ" đạt 82%',
        detail: 'Ảnh scan trang 2 hơi nghiêng. Vui lòng đối chiếu trực tiếp với bản gốc bên trái.',
        severity: 'INFO',
        policy: 'NON_BLOCKING',
        acknowledged: false,
      },
    ],
    revisions: [
      {
        version: 1,
        milestone: 'VERIFIED',
        actor: 'AI SmartScan',
        timestamp: '2026-12-26 09:14',
        note: 'AI trích xuất tự động từ PDF 2 trang (độ tin cậy tổng 91%).',
        totalAmount: 67_500_000,
      },
    ],
  },
  {
    id: 'inv-0891',
    code: 'HD-2026-0891',
    invoiceSeries: '1C26TVT',
    invoiceNumber: '0019284',
    invoiceType: 'STANDARD',
    supplierId: 'sup-2',
    supplierName: 'Công ty TNHH Viettel Telecom',
    supplierTaxCode: '0100109106-011',
    buyerTaxCode: '0312456789',
    issueDate: '2026-12-10',
    dueDate: '2026-12-25',
    expenseCategory: 'Viễn thông & CNTT',
    subtotal: 38_636_364,
    vatAmount: 3_863_636,
    totalAmount: 42_500_000,
    paidAmount: 0,
    remainingAmount: 42_500_000,
    processingStatus: 'VERIFIED',
    approvalStatus: 'APPROVED',
    paymentStatus: 'UNPAID',
    isOverdue: true,
    overdueDays: 4,
    aiConfidence: 98,
    aiProvider: 'Mock AI Vision v1',
    fileName: 'Viettel_HD_0019284.pdf',
    filePages: 1,
    createdBy: 'Trần Thu Hà',
    submittedBy: 'Trần Thu Hà',
    approvedBy: 'Nguyễn Minh Anh',
    approvalNote: 'Đã đối chiếu hợp đồng kênh thuê riêng và số lượng thuê bao.',
    lineItems: [
      {
        id: 'li-3',
        description: 'Cước kênh thuê riêng Leased Line 200Mbps & tổng đài doanh nghiệp T12/2026',
        unit: 'Tháng',
        quantity: 1,
        unitPrice: 38_636_364,
        discount: 0,
        taxRateCode: 'VAT10',
        taxRatePercent: 10,
        subtotal: 38_636_364,
        vatAmount: 3_863_636,
        total: 42_500_000,
      },
    ],
    alerts: [],
    revisions: [
      {
        version: 1,
        milestone: 'VERIFIED',
        actor: 'Trần Thu Hà',
        timestamp: '2026-12-11 10:20',
        note: 'Xác nhận dữ liệu hợp lệ, khớp 100% với file gốc.',
        totalAmount: 42_500_000,
      },
      {
        version: 2,
        milestone: 'APPROVED',
        actor: 'Nguyễn Minh Anh',
        timestamp: '2026-12-12 14:05',
        note: 'Phê duyệt thanh toán theo định mức tháng.',
        totalAmount: 42_500_000,
      },
    ],
  },
  {
    id: 'inv-0888',
    code: 'HD-2026-0888',
    invoiceSeries: '1C26TLA',
    invoiceNumber: '0012894',
    invoiceType: 'STANDARD',
    supplierId: 'sup-1',
    supplierName: 'Công ty TNHH Logistics Á Châu',
    supplierTaxCode: '0314892104',
    buyerTaxCode: '0312456789',
    issueDate: '2026-12-22',
    dueDate: '2027-01-21',
    expenseCategory: 'Vận chuyển & Logistics',
    subtotal: 75_370_370,
    vatAmount: 6_029_630,
    totalAmount: 81_400_000,
    paidAmount: 0,
    remainingAmount: 81_400_000,
    processingStatus: 'VERIFIED',
    approvalStatus: 'PENDING_APPROVAL',
    paymentStatus: 'UNPAID',
    isOverdue: false,
    overdueDays: 0,
    aiConfidence: 96,
    aiProvider: 'Mock AI Vision v1',
    fileName: 'Logistics_AChau_0012894.pdf',
    filePages: 2,
    createdBy: 'Trần Thu Hà',
    submittedBy: 'Trần Thu Hà',
    lineItems: [
      {
        id: 'li-4',
        description: 'Vận chuyển hàng thành phẩm kho Bình Dương đi các đại lý miền Trung',
        unit: 'Chuyến',
        quantity: 6,
        unitPrice: 12_561_728,
        discount: 0,
        taxRateCode: 'VAT8',
        taxRatePercent: 8,
        subtotal: 75_370_370,
        vatAmount: 6_029_630,
        total: 81_400_000,
      },
    ],
    alerts: [
      {
        id: 'al-3',
        code: 'AMOUNT_SPIKE',
        title: 'Giá trị hóa đơn cao hơn 1,6 lần mức trung bình 3 tháng gần nhất',
        detail: 'Do cao điểm giao hàng cuối năm tháng 12 tăng thêm 2 chuyến bổ sung.',
        severity: 'WARNING',
        policy: 'NON_BLOCKING',
        acknowledged: true,
        overrideReason: 'Đã kiểm tra bảng kê giao nhận có xác nhận của trưởng kho.',
      },
    ],
    revisions: [
      {
        version: 1,
        milestone: 'VERIFIED',
        actor: 'Trần Thu Hà',
        timestamp: '2026-12-23 11:00',
        note: 'Hoàn tất đối soát 3 lớp.',
        totalAmount: 81_400_000,
      },
      {
        version: 2,
        milestone: 'SUBMITTED',
        actor: 'Trần Thu Hà',
        timestamp: '2026-12-23 11:15',
        note: 'Trình Kế toán trưởng phê duyệt.',
        totalAmount: 81_400_000,
      },
    ],
  },
  {
    id: 'inv-0885',
    code: 'HD-2026-0885',
    invoiceSeries: '1C26TFP',
    invoiceNumber: '0058122',
    invoiceType: 'STANDARD',
    supplierId: 'sup-3',
    supplierName: 'Công ty CP Bán lẻ Kỹ thuật số FPT',
    supplierTaxCode: '0311609355',
    buyerTaxCode: '0312456789',
    issueDate: '2026-12-20',
    dueDate: '2027-01-19',
    expenseCategory: 'Viễn thông & CNTT',
    subtotal: 47_636_364,
    vatAmount: 4_763_636,
    totalAmount: 52_400_000,
    paidAmount: 0,
    remainingAmount: 52_400_000,
    processingStatus: 'VERIFIED',
    approvalStatus: 'PENDING_APPROVAL',
    paymentStatus: 'UNPAID',
    isOverdue: false,
    overdueDays: 0,
    aiConfidence: 97,
    aiProvider: 'Mock AI Vision v1',
    fileName: 'FPT_Retail_0058122.pdf',
    filePages: 1,
    createdBy: 'Phạm Gia Huy',
    submittedBy: 'Phạm Gia Huy',
    lineItems: [
      {
        id: 'li-5',
        description: 'Laptop Dell Latitude 5450 cho nhân sự phòng Kinh doanh (02 máy)',
        unit: 'Cái',
        quantity: 2,
        unitPrice: 23_818_182,
        discount: 0,
        taxRateCode: 'VAT10',
        taxRatePercent: 10,
        subtotal: 47_636_364,
        vatAmount: 4_763_636,
        total: 52_400_000,
      },
    ],
    alerts: [],
    revisions: [
      {
        version: 1,
        milestone: 'SUBMITTED',
        actor: 'Phạm Gia Huy',
        timestamp: '2026-12-21 15:40',
        note: 'Trình duyệt mua sắm thiết bị theo tờ trình nhân sự.',
        totalAmount: 52_400_000,
      },
    ],
  },
  {
    id: 'inv-0879',
    code: 'HD-2026-0879',
    invoiceSeries: '1C26TGH',
    invoiceNumber: '0091421',
    invoiceType: 'STANDARD',
    supplierId: 'sup-5',
    supplierName: 'Công ty CP Dịch vụ Giao Hàng Nhanh',
    supplierTaxCode: '0311907295',
    buyerTaxCode: '0312456789',
    issueDate: '2026-12-18',
    dueDate: '2027-01-07',
    expenseCategory: 'Vận chuyển & Logistics',
    subtotal: 42_777_778,
    vatAmount: 3_422_222,
    totalAmount: 46_200_000,
    paidAmount: 0,
    remainingAmount: 46_200_000,
    processingStatus: 'VERIFIED',
    approvalStatus: 'PENDING_APPROVAL',
    paymentStatus: 'UNPAID',
    isOverdue: false,
    overdueDays: 0,
    aiConfidence: 95,
    aiProvider: 'Mock AI Vision v1',
    fileName: 'GHN_HD_0091421.pdf',
    filePages: 1,
    createdBy: 'Trần Thu Hà',
    submittedBy: 'Trần Thu Hà',
    lineItems: [
      {
        id: 'li-6',
        description: 'Cước chuyển phát nhanh đơn hàng thương mại điện tử đợt 1 tháng 12',
        unit: 'Bảng kê',
        quantity: 1,
        unitPrice: 42_777_778,
        discount: 0,
        taxRateCode: 'VAT8',
        taxRatePercent: 8,
        subtotal: 42_777_778,
        vatAmount: 3_422_222,
        total: 46_200_000,
      },
    ],
    alerts: [],
    revisions: [
      {
        version: 1,
        milestone: 'SUBMITTED',
        actor: 'Trần Thu Hà',
        timestamp: '2026-12-19 09:30',
        note: 'Đã đối chiếu bảng kê vận đơn GHN.',
        totalAmount: 46_200_000,
      },
    ],
  },
  {
    id: 'inv-0874',
    code: 'HD-2026-0874',
    invoiceSeries: '1C26TEV',
    invoiceNumber: '0845210',
    invoiceType: 'STANDARD',
    supplierId: 'sup-4',
    supplierName: 'Tổng công ty Điện lực TP.HCM',
    supplierTaxCode: '0300942001',
    buyerTaxCode: '0312456789',
    issueDate: '2026-12-05',
    dueDate: '2026-12-15',
    expenseCategory: 'Điện nước & Tiện ích',
    subtotal: 59_537_037,
    vatAmount: 4_762_963,
    totalAmount: 64_300_000,
    paidAmount: 64_300_000,
    remainingAmount: 0,
    processingStatus: 'VERIFIED',
    approvalStatus: 'APPROVED',
    paymentStatus: 'PAID',
    isOverdue: false,
    overdueDays: 0,
    aiConfidence: 99,
    aiProvider: 'Mock AI Vision v1',
    fileName: 'EVN_HCMC_0845210.pdf',
    filePages: 1,
    createdBy: 'Trần Thu Hà',
    submittedBy: 'Trần Thu Hà',
    approvedBy: 'Nguyễn Minh Anh',
    lineItems: [
      {
        id: 'li-7',
        description: 'Tiền điện sản xuất và văn phòng kỳ tháng 11/2026',
        unit: 'kWh',
        quantity: 21500,
        unitPrice: 2769,
        discount: 0,
        taxRateCode: 'VAT8',
        taxRatePercent: 8,
        subtotal: 59_537_037,
        vatAmount: 4_762_963,
        total: 64_300_000,
      },
    ],
    alerts: [],
    revisions: [
      {
        version: 1,
        milestone: 'APPROVED',
        actor: 'Nguyễn Minh Anh',
        timestamp: '2026-12-08 16:20',
        note: 'Phê duyệt thanh toán đúng hạn EVN.',
        totalAmount: 64_300_000,
      },
    ],
  },
  {
    id: 'inv-0869',
    code: 'HD-2026-0869',
    invoiceSeries: '1C26TLA',
    invoiceNumber: '0011902',
    invoiceType: 'STANDARD',
    supplierId: 'sup-1',
    supplierName: 'Công ty TNHH Logistics Á Châu',
    supplierTaxCode: '0314892104',
    buyerTaxCode: '0312456789',
    issueDate: '2026-11-18',
    dueDate: '2026-12-18',
    expenseCategory: 'Vận chuyển & Logistics',
    subtotal: 133_240_741,
    vatAmount: 10_659_259,
    totalAmount: 143_900_000,
    paidAmount: 60_000_000,
    remainingAmount: 83_900_000,
    processingStatus: 'VERIFIED',
    approvalStatus: 'APPROVED',
    paymentStatus: 'PARTIALLY_PAID',
    isOverdue: true,
    overdueDays: 11,
    aiConfidence: 94,
    aiProvider: 'Mock AI Vision v1',
    fileName: 'Logistics_AChau_0011902.pdf',
    filePages: 2,
    createdBy: 'Phạm Gia Huy',
    submittedBy: 'Phạm Gia Huy',
    approvedBy: 'Nguyễn Minh Anh',
    lineItems: [
      {
        id: 'li-8',
        description: 'Dịch vụ vận chuyển và thông quan lô hàng nhập khẩu tháng 11/2026',
        unit: 'Lô',
        quantity: 1,
        unitPrice: 133_240_741,
        discount: 0,
        taxRateCode: 'VAT8',
        taxRatePercent: 8,
        subtotal: 133_240_741,
        vatAmount: 10_659_259,
        total: 143_900_000,
      },
    ],
    alerts: [],
    revisions: [
      {
        version: 1,
        milestone: 'APPROVED',
        actor: 'Nguyễn Minh Anh',
        timestamp: '2026-11-22 10:15',
        note: 'Phê duyệt thanh toán chia 2 đợt.',
        totalAmount: 143_900_000,
      },
    ],
  },
  {
    id: 'inv-0863',
    code: 'HD-2026-0863',
    invoiceSeries: '1C26TTL',
    invoiceNumber: '0034918',
    invoiceType: 'STANDARD',
    supplierId: 'sup-6',
    supplierName: 'Công ty CP Tập đoàn Thiên Long',
    supplierTaxCode: '0301464830',
    buyerTaxCode: '0312456789',
    issueDate: '2026-12-12',
    dueDate: '2027-01-11',
    expenseCategory: 'Văn phòng phẩm',
    subtotal: 17_129_630,
    vatAmount: 1_370_370,
    totalAmount: 18_500_000,
    paidAmount: 0,
    remainingAmount: 18_500_000,
    processingStatus: 'VERIFIED',
    approvalStatus: 'APPROVED',
    paymentStatus: 'UNPAID',
    isOverdue: false,
    overdueDays: 0,
    aiConfidence: 97,
    aiProvider: 'Mock AI Vision v1',
    fileName: 'ThienLong_0034918.pdf',
    filePages: 1,
    createdBy: 'Trần Thu Hà',
    submittedBy: 'Trần Thu Hà',
    approvedBy: 'Nguyễn Minh Anh',
    lineItems: [
      {
        id: 'li-9',
        description: 'Giấy in A4 Double A, bìa hồ sơ và văn phòng phẩm quý 4/2026',
        unit: 'Đơn',
        quantity: 1,
        unitPrice: 17_129_630,
        discount: 0,
        taxRateCode: 'VAT8',
        taxRatePercent: 8,
        subtotal: 17_129_630,
        vatAmount: 1_370_370,
        total: 18_500_000,
      },
    ],
    alerts: [],
    revisions: [
      {
        version: 1,
        milestone: 'APPROVED',
        actor: 'Nguyễn Minh Anh',
        timestamp: '2026-12-14 09:00',
        note: 'Duyệt chi định kỳ.',
        totalAmount: 18_500_000,
      },
    ],
  },
  {
    id: 'inv-0857',
    code: 'HD-2026-0857',
    invoiceSeries: '1C26TFP',
    invoiceNumber: '0056219',
    invoiceType: 'STANDARD',
    supplierId: 'sup-3',
    supplierName: 'Công ty CP Bán lẻ Kỹ thuật số FPT',
    supplierTaxCode: '0311609355',
    buyerTaxCode: '0312456789',
    issueDate: '2026-12-27',
    dueDate: '2027-01-26',
    expenseCategory: 'Viễn thông & CNTT',
    subtotal: 17_200_000,
    vatAmount: 1_720_000,
    totalAmount: 18_920_000,
    paidAmount: 0,
    remainingAmount: 18_920_000,
    processingStatus: 'AI_FAILED',
    approvalStatus: 'NOT_SUBMITTED',
    paymentStatus: 'UNPAID',
    isOverdue: false,
    overdueDays: 0,
    aiConfidence: 54,
    aiProvider: 'Mock AI Vision v1',
    fileName: 'BienNhan_FPT_ScanMo.jpg',
    filePages: 1,
    createdBy: 'Phạm Gia Huy',
    lineItems: [
      {
        id: 'li-10',
        description: 'Màn hình máy tính 27 inch & phụ kiện văn phòng',
        unit: 'Bộ',
        quantity: 2,
        unitPrice: 8_600_000,
        discount: 0,
        taxRateCode: 'VAT10',
        taxRatePercent: 10,
        subtotal: 17_200_000,
        vatAmount: 1_720_000,
        total: 18_920_000,
      },
    ],
    alerts: [
      {
        id: 'al-4',
        code: 'AI_IMAGE_BLURRY',
        title: 'Ảnh chụp bị mờ — AI không thể đọc chắc chắn Mã số thuế người bán',
        detail: 'Vui lòng tải lại file PDF gốc hoặc nhập tay các trường bị thiếu từ ảnh gốc.',
        severity: 'CRITICAL',
        policy: 'HARD_BLOCK',
        acknowledged: false,
      },
    ],
    revisions: [],
  },
];

export const INITIAL_PAYMENTS: PaymentRecord[] = [
  {
    id: 'pay-1',
    invoiceId: 'inv-0874',
    invoiceCode: 'HD-2026-0874',
    supplierName: 'Tổng công ty Điện lực TP.HCM',
    paymentDate: '2026-12-14',
    amount: 64_300_000,
    method: 'BANK_TRANSFER',
    referenceCode: 'UNC-20261214-01',
    bankAccountUsed: '113000018923 — VietinBank',
    voucherFileName: 'UNC_EVN_T12.pdf',
    createdBy: 'Trần Thu Hà',
    status: 'COMPLETED',
  },
  {
    id: 'pay-2',
    invoiceId: 'inv-0869',
    invoiceCode: 'HD-2026-0869',
    supplierName: 'Công ty TNHH Logistics Á Châu',
    paymentDate: '2026-12-05',
    amount: 60_000_000,
    method: 'BANK_TRANSFER',
    referenceCode: 'UNC-20261205-04',
    bankAccountUsed: '0181003459821 — Vietcombank',
    voucherFileName: 'UNC_AChau_Dot1.pdf',
    createdBy: 'Trần Thu Hà',
    status: 'COMPLETED',
  },
];

export const INITIAL_USERS: UserAccount[] = [
  {
    id: 'usr-1',
    fullName: 'Nguyễn Minh Anh',
    initials: 'MA',
    email: 'minhanh.nguyen@minhphat.vn',
    phone: '0909 123 456',
    department: 'Phòng Tài chính - Kế toán',
    role: 'MANAGER',
    status: 'ACTIVE',
    lastLogin: '29/12/2026 14:20',
  },
  {
    id: 'usr-2',
    fullName: 'Trần Thu Hà',
    initials: 'TH',
    email: 'thuha.tran@minhphat.vn',
    phone: '0912 345 678',
    department: 'Phòng Tài chính - Kế toán',
    role: 'ACCOUNTANT',
    status: 'ACTIVE',
    lastLogin: '29/12/2026 13:55',
  },
  {
    id: 'usr-3',
    fullName: 'Phạm Gia Huy',
    initials: 'GH',
    email: 'giahuy.pham@minhphat.vn',
    phone: '0938 776 543',
    department: 'Phòng Tài chính - Kế toán',
    role: 'ACCOUNTANT',
    status: 'ACTIVE',
    lastLogin: '29/12/2026 11:10',
  },
  {
    id: 'usr-4',
    fullName: 'Lê Hoàng Đức',
    initials: 'HĐ',
    email: 'hoangduc.le@minhphat.vn',
    phone: '0987 654 321',
    department: 'Phòng Công nghệ thông tin',
    role: 'ADMIN',
    status: 'ACTIVE',
    lastLogin: '28/12/2026 17:45',
  },
  {
    id: 'usr-5',
    fullName: 'Vũ Thị Mai Lan',
    initials: 'ML',
    email: 'mailan.vu@minhphat.vn',
    phone: '0903 221 908',
    department: 'Phòng Tài chính - Kế toán',
    role: 'ACCOUNTANT',
    status: 'LOCKED',
    lastLogin: '12/11/2026 09:15',
  },
];

export const INITIAL_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: 'aud-1',
    timestamp: '29/12/2026 14:25:12',
    actor: 'Nguyễn Minh Anh',
    actorRole: 'MANAGER',
    action: 'APPROVE_INVOICE',
    module: 'APPROVAL',
    targetCode: 'HD-2026-0891',
    summary: 'Phê duyệt hóa đơn HD-2026-0891 (Viettel Telecom — 42.500.000 ₫)',
    ipAddress: '10.12.4.18',
    sensitivity: 'HIGH',
    beforeJson: '{"approval_status": "PENDING_APPROVAL"}',
    afterJson: '{"approval_status": "APPROVED", "approved_by": "Nguyễn Minh Anh"}',
    reason: 'Đã đối chiếu hợp đồng kênh thuê riêng và số lượng thuê bao.',
  },
  {
    id: 'aud-2',
    timestamp: '29/12/2026 14:10:03',
    actor: 'AI SmartScan',
    actorRole: 'SYSTEM_AI',
    action: 'AI_EXTRACT_COMPLETED',
    module: 'AI',
    targetCode: 'HD-2026-0892',
    summary: 'Trích xuất dữ liệu hóa đơn HD-2026-0892 (độ tin cậy 91%, phát hiện 2 cảnh báo)',
    ipAddress: '127.0.0.1',
    sensitivity: 'NORMAL',
  },
  {
    id: 'aud-3',
    timestamp: '29/12/2026 13:18:45',
    actor: 'Trần Thu Hà',
    actorRole: 'ACCOUNTANT',
    action: 'RECORD_PAYMENT',
    module: 'PAYMENT',
    targetCode: 'HD-2026-0874',
    summary: 'Ghi nhận thanh toán 64.300.000 ₫ qua chuyển khoản (UNC-20261214-01)',
    ipAddress: '10.12.4.22',
    sensitivity: 'HIGH',
    beforeJson: '{"paid_amount": 0, "payment_status": "UNPAID"}',
    afterJson: '{"paid_amount": 64300000, "payment_status": "PAID"}',
  },
  {
    id: 'aud-4',
    timestamp: '28/12/2026 16:40:19',
    actor: 'Trần Thu Hà',
    actorRole: 'ACCOUNTANT',
    action: 'ADD_BANK_ACCOUNT',
    module: 'SUPPLIER',
    targetCode: 'NCC-001',
    summary: 'Thêm STK Techcombank 19034582109012 cho Logistics Á Châu (chờ xác minh)',
    ipAddress: '10.12.4.22',
    sensitivity: 'HIGH',
  },
  {
    id: 'aud-5',
    timestamp: '28/12/2026 10:05:31',
    actor: 'Lê Hoàng Đức',
    actorRole: 'ADMIN',
    action: 'UPDATE_SYSTEM_CONFIG',
    module: 'SETTINGS',
    targetCode: 'SYS-CFG',
    summary: 'Cập nhật hạn mức ngân sách AI tháng lên 150 USD và ngưỡng dung sai 5 ₫',
    ipAddress: '10.12.4.5',
    sensitivity: 'HIGH',
  },
];

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'not-1',
    title: '7 hóa đơn đã quá hạn thanh toán',
    description: 'Viettel Telecom và Logistics Á Châu có tổng giá trị quá hạn cần ưu tiên xử lý.',
    timeAgo: '10 phút trước',
    read: false,
    severity: 'error',
    linkTo: '/payments',
  },
  {
    id: 'not-2',
    title: 'Hóa đơn HD-2026-0888 đang chờ phê duyệt',
    description: 'Trần Thu Hà đã trình duyệt hóa đơn 81.400.000 ₫ kèm giải trình chênh lệch.',
    timeAgo: '35 phút trước',
    read: false,
    severity: 'warning',
    linkTo: '/approvals/inv-0888',
  },
  {
    id: 'not-3',
    title: 'STK ngân hàng mới cần xác minh (Maker–Checker)',
    description: 'Logistics Á Châu có STK Techcombank đang chờ Quản lý xác minh.',
    timeAgo: '2 giờ trước',
    read: false,
    severity: 'info',
    linkTo: '/suppliers/sup-1',
  },
  {
    id: 'not-4',
    title: 'AI hoàn tất trích xuất hóa đơn HD-2026-0892',
    description: 'Độ tin cậy 91% — sẵn sàng để kế toán rà soát trên màn hình chia đôi.',
    timeAgo: '3 giờ trước',
    read: true,
    severity: 'success',
    linkTo: '/invoices/inv-0892',
  },
];

export const MONTHLY_EXPENSE_SERIES = [
  { month: 'T7/2026', amountMillions: 840, isCurrent: false },
  { month: 'T8/2026', amountMillions: 920, isCurrent: false },
  { month: 'T9/2026', amountMillions: 785, isCurrent: false },
  { month: 'T10/2026', amountMillions: 1050, isCurrent: false },
  { month: 'T11/2026', amountMillions: 1110, isCurrent: false },
  { month: 'T12/2026', amountMillions: 1248, isCurrent: true },
];
