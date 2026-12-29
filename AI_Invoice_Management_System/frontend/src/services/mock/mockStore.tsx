import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import type {
  ApprovalStatus,
  BankVerificationStatus,
  NotificationItem,
  PaymentMethod,
  PaymentStatus,
  SupplierStatus,
  UserRole,
  UserStatus,
} from '../../types/common';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_EXPENSE_CATEGORIES,
  INITIAL_INVOICES,
  INITIAL_NOTIFICATIONS,
  INITIAL_PAYMENTS,
  INITIAL_SETTINGS,
  INITIAL_SUPPLIERS,
  INITIAL_TAX_RATES,
  INITIAL_USERS,
  type AuditLogEntry,
  type ExpenseCategoryConfig,
  type Invoice,
  type PaymentRecord,
  type Supplier,
  type SupplierBankAccount,
  type SystemSettings,
  type TaxRateConfig,
  type UserAccount,
} from './mockData';

interface AppStoreValue {
  currentUser: { name: string; role: UserRole };
  invoices: Invoice[];
  suppliers: Supplier[];
  payments: PaymentRecord[];
  users: UserAccount[];
  auditLogs: AuditLogEntry[];
  notifications: NotificationItem[];
  settings: SystemSettings;
  taxRates: TaxRateConfig[];
  expenseCategories: ExpenseCategoryConfig[];

  // Invoice actions
  uploadMockInvoice: (payload: {
    fileName: string;
    invoiceType: Invoice['invoiceType'];
    supplierId?: string;
  }) => Invoice;
  updateInvoice: (id: string, patch: Partial<Invoice>) => void;
  verifyInvoice: (id: string) => void;
  submitInvoiceForApproval: (id: string) => { ok: boolean; error?: string };
  voidInvoice: (id: string, reason: string) => { ok: boolean; error?: string };

  // Approval actions (with SoD enforcement)
  decideApproval: (
    id: string,
    decision: Extract<ApprovalStatus, 'APPROVED' | 'REVISION_REQUESTED' | 'REJECTED'>,
    reason?: string
  ) => { ok: boolean; error?: string };
  revokeApproval: (id: string, reason: string) => { ok: boolean; error?: string };

  // Payment actions
  recordPayment: (payload: {
    invoiceId: string;
    amount: number;
    method: PaymentMethod;
    paymentDate: string;
    referenceCode: string;
    bankAccountUsed?: string;
    voucherFileName?: string;
  }) => { ok: boolean; error?: string };
  voidPayment: (paymentId: string, reason: string) => { ok: boolean; error?: string };

  // Supplier actions
  saveSupplier: (supplier: Omit<Supplier, 'id' | 'code' | 'totalInvoiced' | 'outstandingDebt' | 'invoiceCount'>, existingId?: string) => Supplier;
  updateSupplierStatus: (id: string, status: SupplierStatus, reason?: string) => void;
  verifySupplierBankAccount: (
    supplierId: string,
    bankAccountId: string,
    status: Extract<BankVerificationStatus, 'VERIFIED' | 'REJECTED'>
  ) => { ok: boolean; error?: string };
  addSupplierBankAccount: (
    supplierId: string,
    account: Omit<SupplierBankAccount, 'id' | 'status' | 'createdBy'>
  ) => void;

  // User & Settings actions
  saveUser: (user: Omit<UserAccount, 'id' | 'initials' | 'lastLogin'>, existingId?: string) => void;
  updateUserStatus: (id: string, status: UserStatus) => void;
  updateSettings: (patch: Partial<SystemSettings>) => void;
  toggleTaxRate: (code: string) => void;
  addExpenseCategory: (cat: Omit<ExpenseCategoryConfig, 'id' | 'active'>) => void;
  toggleExpenseCategory: (id: string) => void;
  markAllNotificationsRead: () => void;
}

const AppStoreContext = createContext<AppStoreValue | null>(null);

function nowTimestamp(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} ${pad(
    now.getHours()
  )}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const currentUser = { name: 'Nguyễn Minh Anh', role: 'MANAGER' as UserRole };
  const [invoices, setInvoices] = useState<Invoice[]>(INITIAL_INVOICES);
  const [suppliers, setSuppliers] = useState<Supplier[]>(INITIAL_SUPPLIERS);
  const [payments, setPayments] = useState<PaymentRecord[]>(INITIAL_PAYMENTS);
  const [users, setUsers] = useState<UserAccount[]>(INITIAL_USERS);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(INITIAL_AUDIT_LOGS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [settings, setSettings] = useState<SystemSettings>(INITIAL_SETTINGS);
  const [taxRates, setTaxRates] = useState<TaxRateConfig[]>(INITIAL_TAX_RATES);
  const [expenseCategories, setExpenseCategories] =
    useState<ExpenseCategoryConfig[]>(INITIAL_EXPENSE_CATEGORIES);

  const appendAudit = useCallback(
    (entry: Omit<AuditLogEntry, 'id' | 'timestamp' | 'ipAddress'>) => {
      setAuditLogs((prev) => [
        {
          ...entry,
          id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          timestamp: nowTimestamp(),
          ipAddress: '10.12.4.18',
        },
        ...prev,
      ]);
    },
    []
  );

  const uploadMockInvoice = useCallback(
    (payload: { fileName: string; invoiceType: Invoice['invoiceType']; supplierId?: string }) => {
      const sup = suppliers.find((s) => s.id === payload.supplierId) ?? suppliers[0];
      const nextNum = 893 + invoices.length;
      const newInv: Invoice = {
        id: `inv-${nextNum}`,
        code: `HD-2026-0${nextNum}`,
        invoiceSeries: '1C26TAA',
        invoiceNumber: `000${nextNum}`,
        invoiceType: payload.invoiceType,
        supplierId: sup.id,
        supplierName: sup.name,
        supplierTaxCode: sup.taxCode,
        buyerTaxCode: settings.companyTaxCode,
        issueDate: '2026-12-29',
        dueDate: '2027-01-28',
        expenseCategory: sup.category,
        subtotal: 25_000_000,
        vatAmount: 2_000_000,
        totalAmount: 27_000_000,
        paidAmount: 0,
        remainingAmount: 27_000_000,
        processingStatus: 'NEEDS_REVIEW',
        approvalStatus: 'NOT_SUBMITTED',
        paymentStatus: 'UNPAID',
        isOverdue: false,
        overdueDays: 0,
        aiConfidence: 93,
        aiProvider: 'Mock AI Vision v1',
        fileName: payload.fileName,
        filePages: 1,
        createdBy: 'Trần Thu Hà',
        lineItems: [
          {
            id: `li-${Date.now()}`,
            description: `Dịch vụ / Hàng hóa trích xuất từ ${payload.fileName}`,
            unit: 'Gói',
            quantity: 1,
            unitPrice: 25_000_000,
            discount: 0,
            taxRateCode: 'VAT8',
            taxRatePercent: 8,
            subtotal: 25_000_000,
            vatAmount: 2_000_000,
            total: 27_000_000,
          },
        ],
        alerts: [
          {
            id: `al-${Date.now()}`,
            code: 'AI_REVIEW_REQUIRED',
            title: 'AI hoàn tất trích xuất (Mock AI) — cần kế toán đối chiếu',
            detail: 'Vui lòng kiểm tra số hóa đơn, thuế suất VAT và tổng thanh toán với bản gốc.',
            severity: 'INFO',
            policy: 'NON_BLOCKING',
            acknowledged: false,
          },
        ],
        revisions: [],
      };
      setInvoices((prev) => [newInv, ...prev]);
      appendAudit({
        actor: currentUser.name,
        actorRole: currentUser.role,
        action: 'UPLOAD_INVOICE',
        module: 'INVOICE',
        targetCode: newInv.code,
        summary: `Tải lên tệp ${payload.fileName} và chạy trích xuất Mock AI`,
        sensitivity: 'NORMAL',
      });
      return newInv;
    },
    [appendAudit, currentUser.name, currentUser.role, invoices.length, settings.companyTaxCode, suppliers]
  );

  const updateInvoice = useCallback((id: string, patch: Partial<Invoice>) => {
    setInvoices((prev) =>
      prev.map((inv) => {
        if (inv.id !== id) return inv;
        const updated = { ...inv, ...patch };
        updated.remainingAmount = Math.max(0, updated.totalAmount - updated.paidAmount);
        return updated;
      })
    );
  }, []);

  const verifyInvoice = useCallback(
    (id: string) => {
      const target = invoices.find((i) => i.id === id);
      if (!target) return;
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === id
            ? {
                ...inv,
                processingStatus: 'VERIFIED',
                revisions: [
                  ...inv.revisions,
                  {
                    version: inv.revisions.length + 1,
                    milestone: 'VERIFIED',
                    actor: currentUser.name,
                    timestamp: nowTimestamp(),
                    note: 'Đã rà soát và xác nhận dữ liệu hóa đơn.',
                    totalAmount: inv.totalAmount,
                  },
                ],
              }
            : inv
        )
      );
      appendAudit({
        actor: currentUser.name,
        actorRole: currentUser.role,
        action: 'VERIFY_INVOICE',
        module: 'INVOICE',
        targetCode: target.code,
        summary: `Xác nhận dữ liệu hóa đơn ${target.code} (VERIFIED)`,
        sensitivity: 'NORMAL',
      });
    },
    [appendAudit, currentUser.name, currentUser.role, invoices]
  );

  const submitInvoiceForApproval = useCallback(
    (id: string) => {
      const target = invoices.find((i) => i.id === id);
      if (!target) return { ok: false, error: 'Không tìm thấy hóa đơn.' };
      const hasHardBlock = target.alerts.some((a) => a.policy === 'HARD_BLOCK' && !a.acknowledged);
      if (hasHardBlock) {
        return {
          ok: false,
          error: 'Hóa đơn còn cảnh báo chặn cứng (HARD_BLOCK). Vui lòng xử lý trước khi trình duyệt.',
        };
      }
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === id
            ? {
                ...inv,
                processingStatus: 'VERIFIED',
                approvalStatus: 'PENDING_APPROVAL',
                submittedBy: inv.createdBy,
                revisions: [
                  ...inv.revisions,
                  {
                    version: inv.revisions.length + 1,
                    milestone: 'SUBMITTED',
                    actor: inv.createdBy,
                    timestamp: nowTimestamp(),
                    note: 'Trình phê duyệt hóa đơn.',
                    totalAmount: inv.totalAmount,
                  },
                ],
              }
            : inv
        )
      );
      appendAudit({
        actor: target.createdBy,
        actorRole: 'ACCOUNTANT',
        action: 'SUBMIT_FOR_APPROVAL',
        module: 'APPROVAL',
        targetCode: target.code,
        summary: `Trình duyệt hóa đơn ${target.code}`,
        sensitivity: 'NORMAL',
      });
      return { ok: true };
    },
    [appendAudit, invoices]
  );

  const voidInvoice = useCallback(
    (id: string, reason: string) => {
      const target = invoices.find((i) => i.id === id);
      if (!target) return { ok: false, error: 'Không tìm thấy hóa đơn.' };
      if (target.paymentStatus !== 'UNPAID') {
        return {
          ok: false,
          error: 'Không thể hủy hóa đơn đã phát sinh thanh toán. Vui lòng hủy bút toán thanh toán trước.',
        };
      }
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === id
            ? {
                ...inv,
                processingStatus: 'VOIDED',
                isOverdue: false,
                revisions: [
                  ...inv.revisions,
                  {
                    version: inv.revisions.length + 1,
                    milestone: 'VOIDED',
                    actor: currentUser.name,
                    timestamp: nowTimestamp(),
                    note: reason,
                    totalAmount: inv.totalAmount,
                  },
                ],
              }
            : inv
        )
      );
      appendAudit({
        actor: currentUser.name,
        actorRole: currentUser.role,
        action: 'VOID_INVOICE',
        module: 'INVOICE',
        targetCode: target.code,
        summary: `Hủy hóa đơn ${target.code} (VOIDED)`,
        sensitivity: 'HIGH',
        reason,
      });
      return { ok: true };
    },
    [appendAudit, currentUser.name, currentUser.role, invoices]
  );

  const decideApproval = useCallback(
    (
      id: string,
      decision: Extract<ApprovalStatus, 'APPROVED' | 'REVISION_REQUESTED' | 'REJECTED'>,
      reason?: string
    ) => {
      const target = invoices.find((i) => i.id === id);
      if (!target) return { ok: false, error: 'Không tìm thấy hóa đơn.' };
      if (target.createdBy === currentUser.name || target.submittedBy === currentUser.name) {
        return {
          ok: false,
          error:
            'Vi phạm quy tắc phân tách nhiệm vụ (SoD): Người tạo hoặc người trình duyệt không được tự phê duyệt hóa đơn của chính mình.',
        };
      }
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === id
            ? {
                ...inv,
                approvalStatus: decision,
                processingStatus:
                  decision === 'REVISION_REQUESTED' ? 'NEEDS_REVIEW' : inv.processingStatus,
                approvedBy: decision === 'APPROVED' ? currentUser.name : inv.approvedBy,
                approvalNote: reason || inv.approvalNote,
                revisions: [
                  ...inv.revisions,
                  {
                    version: inv.revisions.length + 1,
                    milestone:
                      decision === 'APPROVED'
                        ? 'APPROVED'
                        : decision === 'REVISION_REQUESTED'
                          ? 'REVISION_REQUESTED'
                          : 'VOIDED',
                    actor: currentUser.name,
                    timestamp: nowTimestamp(),
                    note: reason || 'Đã phê duyệt hóa đơn.',
                    totalAmount: inv.totalAmount,
                  },
                ],
              }
            : inv
        )
      );
      appendAudit({
        actor: currentUser.name,
        actorRole: currentUser.role,
        action: decision === 'APPROVED' ? 'APPROVE_INVOICE' : decision,
        module: 'APPROVAL',
        targetCode: target.code,
        summary: `${
          decision === 'APPROVED'
            ? 'Phê duyệt'
            : decision === 'REVISION_REQUESTED'
              ? 'Yêu cầu bổ sung'
              : 'Từ chối'
        } hóa đơn ${target.code}`,
        sensitivity: 'HIGH',
        reason,
      });
      return { ok: true };
    },
    [appendAudit, currentUser.name, currentUser.role, invoices]
  );

  const revokeApproval = useCallback(
    (id: string, reason: string) => {
      const target = invoices.find((i) => i.id === id);
      if (!target) return { ok: false, error: 'Không tìm thấy hóa đơn.' };
      if (target.paymentStatus !== 'UNPAID') {
        return {
          ok: false,
          error: 'Chỉ được hủy phê duyệt khi hóa đơn chưa thanh toán (UNPAID).',
        };
      }
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === id
            ? {
                ...inv,
                approvalStatus: 'REVISION_REQUESTED',
                processingStatus: 'NEEDS_REVIEW',
                approvalNote: reason,
                revisions: [
                  ...inv.revisions,
                  {
                    version: inv.revisions.length + 1,
                    milestone: 'REVOKED',
                    actor: currentUser.name,
                    timestamp: nowTimestamp(),
                    note: reason,
                    totalAmount: inv.totalAmount,
                  },
                ],
              }
            : inv
        )
      );
      appendAudit({
        actor: currentUser.name,
        actorRole: currentUser.role,
        action: 'REVOKE_APPROVAL',
        module: 'APPROVAL',
        targetCode: target.code,
        summary: `Hủy phê duyệt hóa đơn ${target.code}`,
        sensitivity: 'HIGH',
        reason,
      });
      return { ok: true };
    },
    [appendAudit, currentUser.name, currentUser.role, invoices]
  );

  const recordPayment = useCallback(
    (payload: {
      invoiceId: string;
      amount: number;
      method: PaymentMethod;
      paymentDate: string;
      referenceCode: string;
      bankAccountUsed?: string;
      voucherFileName?: string;
    }) => {
      const target = invoices.find((i) => i.id === payload.invoiceId);
      if (!target) return { ok: false, error: 'Không tìm thấy hóa đơn.' };
      if (target.approvalStatus !== 'APPROVED') {
        return { ok: false, error: 'Chỉ được thanh toán hóa đơn đã được phê duyệt (APPROVED).' };
      }
      if (payload.amount <= 0 || payload.amount > target.remainingAmount) {
        return {
          ok: false,
          error: 'Số tiền thanh toán phải lớn hơn 0 và không vượt quá số tiền còn phải trả.',
        };
      }
      const newPaid = target.paidAmount + payload.amount;
      const newRemaining = Math.max(0, target.totalAmount - newPaid);
      const newStatus: PaymentStatus = newRemaining === 0 ? 'PAID' : 'PARTIALLY_PAID';

      const newPay: PaymentRecord = {
        id: `pay-${Date.now()}`,
        invoiceId: target.id,
        invoiceCode: target.code,
        supplierName: target.supplierName,
        paymentDate: payload.paymentDate,
        amount: payload.amount,
        method: payload.method,
        referenceCode: payload.referenceCode,
        bankAccountUsed: payload.bankAccountUsed,
        voucherFileName: payload.voucherFileName,
        createdBy: 'Trần Thu Hà',
        status: 'COMPLETED',
      };

      setPayments((prev) => [newPay, ...prev]);
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === target.id
            ? {
                ...inv,
                paidAmount: newPaid,
                remainingAmount: newRemaining,
                paymentStatus: newStatus,
                isOverdue: newRemaining === 0 ? false : inv.isOverdue,
              }
            : inv
        )
      );
      appendAudit({
        actor: 'Trần Thu Hà',
        actorRole: 'ACCOUNTANT',
        action: 'RECORD_PAYMENT',
        module: 'PAYMENT',
        targetCode: target.code,
        summary: `Ghi nhận thanh toán ${payload.amount.toLocaleString('vi-VN')} ₫ cho ${target.code} (${payload.referenceCode})`,
        sensitivity: 'HIGH',
      });
      return { ok: true };
    },
    [appendAudit, invoices]
  );

  const voidPayment = useCallback(
    (paymentId: string, reason: string) => {
      const target = payments.find((p) => p.id === paymentId);
      if (!target || target.status === 'VOIDED') {
        return { ok: false, error: 'Bút toán thanh toán không hợp lệ hoặc đã bị hủy.' };
      }
      setPayments((prev) =>
        prev.map((p) => (p.id === paymentId ? { ...p, status: 'VOIDED', voidReason: reason } : p))
      );
      setInvoices((prev) =>
        prev.map((inv) => {
          if (inv.id !== target.invoiceId) return inv;
          const newPaid = Math.max(0, inv.paidAmount - target.amount);
          const newRemaining = inv.totalAmount - newPaid;
          const newStatus: PaymentStatus = newPaid === 0 ? 'UNPAID' : 'PARTIALLY_PAID';
          return {
            ...inv,
            paidAmount: newPaid,
            remainingAmount: newRemaining,
            paymentStatus: newStatus,
          };
        })
      );
      appendAudit({
        actor: currentUser.name,
        actorRole: currentUser.role,
        action: 'VOID_PAYMENT',
        module: 'PAYMENT',
        targetCode: target.invoiceCode,
        summary: `Hủy bút toán thanh toán ${target.referenceCode} (${target.amount.toLocaleString('vi-VN')} ₫)`,
        sensitivity: 'HIGH',
        reason,
      });
      return { ok: true };
    },
    [appendAudit, currentUser.name, currentUser.role, payments]
  );

  const saveSupplier = useCallback(
    (
      data: Omit<Supplier, 'id' | 'code' | 'totalInvoiced' | 'outstandingDebt' | 'invoiceCount'>,
      existingId?: string
    ) => {
      if (existingId) {
        let updatedSupplier: Supplier | undefined;
        setSuppliers((prev) =>
          prev.map((s) => {
            if (s.id !== existingId) return s;
            updatedSupplier = { ...s, ...data };
            return updatedSupplier;
          })
        );
        appendAudit({
          actor: currentUser.name,
          actorRole: currentUser.role,
          action: 'UPDATE_SUPPLIER',
          module: 'SUPPLIER',
          targetCode: existingId,
          summary: `Cập nhật hồ sơ nhà cung cấp ${data.name}`,
          sensitivity: 'NORMAL',
        });
        return updatedSupplier ?? suppliers[0];
      }
      const nextIdx = suppliers.length + 1;
      const created: Supplier = {
        ...data,
        id: `sup-${Date.now()}`,
        code: `NCC-00${nextIdx}`,
        totalInvoiced: 0,
        outstandingDebt: 0,
        invoiceCount: 0,
      };
      setSuppliers((prev) => [created, ...prev]);
      appendAudit({
        actor: currentUser.name,
        actorRole: currentUser.role,
        action: 'CREATE_SUPPLIER',
        module: 'SUPPLIER',
        targetCode: created.code,
        summary: `Tạo mới nhà cung cấp ${created.name} (MST: ${created.taxCode || 'Không có'})`,
        sensitivity: 'NORMAL',
      });
      return created;
    },
    [appendAudit, currentUser.name, currentUser.role, suppliers]
  );

  const updateSupplierStatus = useCallback(
    (id: string, status: SupplierStatus, reason?: string) => {
      const target = suppliers.find((s) => s.id === id);
      if (!target) return;
      setSuppliers((prev) => prev.map((s) => (s.id === id ? { ...s, status } : s)));
      appendAudit({
        actor: currentUser.name,
        actorRole: currentUser.role,
        action: 'UPDATE_SUPPLIER_STATUS',
        module: 'SUPPLIER',
        targetCode: target.code,
        summary: `Chuyển trạng thái NCC ${target.name} sang ${status}`,
        sensitivity: 'HIGH',
        reason,
      });
    },
    [appendAudit, currentUser.name, currentUser.role, suppliers]
  );

  const verifySupplierBankAccount = useCallback(
    (
      supplierId: string,
      bankAccountId: string,
      status: Extract<BankVerificationStatus, 'VERIFIED' | 'REJECTED'>
    ) => {
      const sup = suppliers.find((s) => s.id === supplierId);
      const ba = sup?.bankAccounts.find((b) => b.id === bankAccountId);
      if (!sup || !ba) return { ok: false, error: 'Không tìm thấy tài khoản ngân hàng.' };
      if (ba.createdBy === currentUser.name) {
        return {
          ok: false,
          error: 'Vi phạm Maker–Checker (SoD): Người tạo STK không được tự xác minh.',
        };
      }
      setSuppliers((prev) =>
        prev.map((s) =>
          s.id === supplierId
            ? {
                ...s,
                bankAccounts: s.bankAccounts.map((b) =>
                  b.id === bankAccountId ? { ...b, status, verifiedBy: currentUser.name } : b
                ),
              }
            : s
        )
      );
      appendAudit({
        actor: currentUser.name,
        actorRole: currentUser.role,
        action: status === 'VERIFIED' ? 'VERIFY_BANK_ACCOUNT' : 'REJECT_BANK_ACCOUNT',
        module: 'SUPPLIER',
        targetCode: sup.code,
        summary: `${status === 'VERIFIED' ? 'Xác minh' : 'Từ chối'} STK ${ba.accountNumber} (${ba.bankName}) của ${sup.name}`,
        sensitivity: 'HIGH',
      });
      return { ok: true };
    },
    [appendAudit, currentUser.name, currentUser.role, suppliers]
  );

  const addSupplierBankAccount = useCallback(
    (supplierId: string, account: Omit<SupplierBankAccount, 'id' | 'status' | 'createdBy'>) => {
      const sup = suppliers.find((s) => s.id === supplierId);
      if (!sup) return;
      const newAcc: SupplierBankAccount = {
        ...account,
        id: `ba-${Date.now()}`,
        status: 'PENDING_VERIFICATION',
        createdBy: 'Trần Thu Hà',
      };
      setSuppliers((prev) =>
        prev.map((s) =>
          s.id === supplierId ? { ...s, bankAccounts: [...s.bankAccounts, newAcc] } : s
        )
      );
      appendAudit({
        actor: 'Trần Thu Hà',
        actorRole: 'ACCOUNTANT',
        action: 'ADD_BANK_ACCOUNT',
        module: 'SUPPLIER',
        targetCode: sup.code,
        summary: `Thêm STK ${account.accountNumber} (${account.bankName}) chờ Manager xác minh`,
        sensitivity: 'HIGH',
      });
    },
    [appendAudit, suppliers]
  );

  const saveUser = useCallback(
    (user: Omit<UserAccount, 'id' | 'initials' | 'lastLogin'>, existingId?: string) => {
      const parts = user.fullName.trim().split(/\s+/);
      const initials =
        parts.length >= 2
          ? `${parts[parts.length - 2][0]}${parts[parts.length - 1][0]}`.toUpperCase()
          : user.fullName.slice(0, 2).toUpperCase();
      if (existingId) {
        setUsers((prev) =>
          prev.map((u) => (u.id === existingId ? { ...u, ...user, initials } : u))
        );
        appendAudit({
          actor: currentUser.name,
          actorRole: 'ADMIN',
          action: 'UPDATE_USER',
          module: 'USER',
          targetCode: user.email,
          summary: `Cập nhật tài khoản ${user.fullName} (Vai trò: ${user.role})`,
          sensitivity: 'HIGH',
        });
        return;
      }
      setUsers((prev) => [
        {
          ...user,
          id: `usr-${Date.now()}`,
          initials,
          lastLogin: 'Chưa đăng nhập',
        },
        ...prev,
      ]);
      appendAudit({
        actor: currentUser.name,
        actorRole: 'ADMIN',
        action: 'CREATE_USER',
        module: 'USER',
        targetCode: user.email,
        summary: `Tạo tài khoản mới ${user.fullName} (${user.role})`,
        sensitivity: 'HIGH',
      });
    },
    [appendAudit, currentUser.name]
  );

  const updateUserStatus = useCallback(
    (id: string, status: UserStatus) => {
      const target = users.find((u) => u.id === id);
      if (!target) return;
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, status } : u)));
      appendAudit({
        actor: currentUser.name,
        actorRole: 'ADMIN',
        action: 'UPDATE_USER_STATUS',
        module: 'USER',
        targetCode: target.email,
        summary: `Chuyển trạng thái tài khoản ${target.fullName} sang ${status}`,
        sensitivity: 'HIGH',
      });
    },
    [appendAudit, currentUser.name, users]
  );

  const updateSettings = useCallback(
    (patch: Partial<SystemSettings>) => {
      setSettings((prev) => ({ ...prev, ...patch }));
      appendAudit({
        actor: currentUser.name,
        actorRole: 'ADMIN',
        action: 'UPDATE_SYSTEM_CONFIG',
        module: 'SETTINGS',
        targetCode: 'SYS-CFG',
        summary: 'Cập nhật tham số cấu hình hệ thống',
        sensitivity: 'HIGH',
      });
    },
    [appendAudit, currentUser.name]
  );

  const toggleTaxRate = useCallback((code: string) => {
    setTaxRates((prev) =>
      prev.map((t) => (t.code === code ? { ...t, active: !t.active } : t))
    );
  }, []);

  const addExpenseCategory = useCallback((cat: Omit<ExpenseCategoryConfig, 'id' | 'active'>) => {
    setExpenseCategories((prev) => [
      ...prev,
      { ...cat, id: `cat-${Date.now()}`, active: true },
    ]);
  }, []);

  const toggleExpenseCategory = useCallback((id: string) => {
    setExpenseCategories((prev) =>
      prev.map((c) => (c.id === id ? { ...c, active: !c.active } : c))
    );
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  return (
    <AppStoreContext.Provider
      value={{
        currentUser,
        invoices,
        suppliers,
        payments,
        users,
        auditLogs,
        notifications,
        settings,
        taxRates,
        expenseCategories,
        uploadMockInvoice,
        updateInvoice,
        verifyInvoice,
        submitInvoiceForApproval,
        voidInvoice,
        decideApproval,
        revokeApproval,
        recordPayment,
        voidPayment,
        saveSupplier,
        updateSupplierStatus,
        verifySupplierBankAccount,
        addSupplierBankAccount,
        saveUser,
        updateUserStatus,
        updateSettings,
        toggleTaxRate,
        addExpenseCategory,
        toggleExpenseCategory,
        markAllNotificationsRead,
      }}
    >
      {children}
    </AppStoreContext.Provider>
  );
}

export function useAppStore() {
  const ctx = useContext(AppStoreContext);
  if (!ctx) throw new Error('useAppStore phải được sử dụng bên trong AppStoreProvider');
  return ctx;
}
