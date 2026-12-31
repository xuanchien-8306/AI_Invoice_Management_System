import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/context/AuthContext';
import { ApiError } from '../../../services/api/apiClient';
import { invoiceApi, type InvoiceSummaryDto } from '../../../services/api/invoiceApi';
import {
  approvalPaymentApi,
  type PaymentDto,
} from '../../../services/api/approvalPaymentApi';
import { supplierApi, type SupplierDetailDto } from '../../../services/api/supplierApi';
import type { PaymentMethod } from '../../../types/common';
import { formatDate, formatVnd } from '../../../utils/format';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { PaymentStatusBadge, StatusBadge } from '../../../components/ui/Badge';
import { ConfirmDialog, Modal } from '../../../components/ui/Modal';
import { FormInput, FormSelect } from '../../../components/ui/FormFields';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { useToast } from '../../../components/ui/Toast';

const methodLabelMap: Record<PaymentMethod, string> = {
  BANK_TRANSFER: 'Chuyển khoản ngân hàng',
  CASH: 'Tiền mặt',
  CORPORATE_CARD: 'Thẻ công ty',
  OFFSET: 'Bù trừ công nợ',
};

function generateIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `pay-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function PaymentsPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const isAccountant = user?.role === 'ACCOUNTANT';

  const [approvedInvoices, setApprovedInvoices] = useState<InvoiceSummaryDto[]>([]);
  const [payments, setPayments] = useState<PaymentDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create payment modal state
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceSummaryDto | null>(null);
  const [bankAccounts, setBankAccounts] = useState<SupplierDetailDto['bankAccounts']>([]);
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('BANK_TRANSFER');
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [referenceNo, setReferenceNo] = useState('');
  const [bankAccountId, setBankAccountId] = useState('');
  const [confirmWarning, setConfirmWarning] = useState(false);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Void payment modal
  const [voidTarget, setVoidTarget] = useState<PaymentDto | null>(null);

  const loadData = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [invRes, payRes] = await Promise.all([
        invoiceApi.listInvoices({ approvalStatus: 'APPROVED', page: 0, size: 50 }),
        approvalPaymentApi.listAllPayments({ page: 0, size: 50 }),
      ]);
      setApprovedInvoices(invRes.items);
      setPayments(payRes.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không tải được dữ liệu thanh toán.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openPayModal = async (inv: InvoiceSummaryDto) => {
    setSelectedInvoice(inv);
    setIdempotencyKey(generateIdempotencyKey());
    setAmount(String(inv.remainingAmount));
    setMethod('BANK_TRANSFER');
    setPaymentDate(new Date().toISOString().slice(0, 10));
    setReferenceNo(`UNC-${Date.now().toString().slice(-6)}`);
    setBankAccountId('');
    setConfirmWarning(false);
    setFormError('');
    setBankAccounts([]);

    if (inv.supplierId) {
      try {
        const sup = await supplierApi.getSupplier(inv.supplierId);
        setBankAccounts(sup.bankAccounts);
        const verified = sup.bankAccounts.find((b) => b.verificationStatus === 'VERIFIED');
        if (verified) setBankAccountId(verified.id);
      } catch {
        setBankAccounts([]);
      }
    }
  };

  const handleRecordPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) return;

    const numericAmount = Number(amount);
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      setFormError('Vui lòng nhập số tiền thanh toán hợp lệ (> 0).');
      return;
    }
    if (numericAmount > selectedInvoice.remainingAmount) {
      setFormError(`Số tiền vượt quá số còn phải trả (${formatVnd(selectedInvoice.remainingAmount)}).`);
      return;
    }

    setSubmitting(true);
    setFormError('');
    try {
      const res = await approvalPaymentApi.createPayment(selectedInvoice.id, idempotencyKey, {
        paymentDate,
        amount: numericAmount,
        paymentMethod: method,
        supplierBankAccountId: bankAccountId || null,
        referenceNo: referenceNo.trim() || undefined,
        confirmWarning,
      });
      showToast(
        res.idempotentReplay
          ? 'Giao dịch đã được ghi nhận trước đó (Idempotent replay)'
          : `Đã ghi nhận thanh toán ${formatVnd(res.amount)}`,
        'success',
      );
      setSelectedInvoice(null);
      await loadData();
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
      } else {
        setFormError('Ghi nhận thanh toán thất bại.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmVoid = async (reason?: string) => {
    if (!voidTarget) return;
    const target = voidTarget;
    setVoidTarget(null);
    try {
      await approvalPaymentApi.voidPayment(target.paymentId, reason ?? '');
      showToast('Đã hủy bút toán thanh toán (VOIDED) và tính lại số dư công nợ', 'warning');
      await loadData();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Hủy thanh toán thất bại', 'error');
    }
  };

  if (!isAuthenticated) {
    return (
      <EmptyState
        icon="lock"
        title="Vui lòng đăng nhập"
        description="Đăng nhập để theo dõi và ghi nhận thanh toán hóa đơn."
        action={<Button onClick={() => navigate('/login')}>Đăng nhập</Button>}
      />
    );
  }

  if (loading) return <LoadingState message="Đang tải danh sách thanh toán..." />;
  if (error) return <ErrorState description={error} onRetry={loadData} />;

  const totalPayable = approvedInvoices.reduce((s, i) => s + (i.totalAmount ?? 0), 0);
  const totalPaid = approvedInvoices.reduce((s, i) => s + (i.paidAmount ?? 0), 0);
  const totalRemaining = approvedInvoices.reduce((s, i) => s + (i.remainingAmount ?? 0), 0);

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-md text-on-surface">Quản lý thanh toán hóa đơn</h2>
          <p className="font-body text-body-sm text-on-surface-muted">
            Hỗ trợ thanh toán toàn bộ hoặc nhiều đợt, khóa đồng thời (Pessimistic Lock), Idempotency-Key và hủy bút toán có kiểm toán.
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-muted">Tổng giá trị đã duyệt</span>
          <span className="font-headline text-headline-lg text-on-surface tabular-nums">{formatVnd(totalPayable)}</span>
        </Card>
        <Card className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-muted">Đã thanh toán</span>
          <span className="font-headline text-headline-lg text-success tabular-nums">{formatVnd(totalPaid)}</span>
        </Card>
        <Card className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-muted">Còn phải trả</span>
          <span className="font-headline text-headline-lg text-primary tabular-nums">{formatVnd(totalRemaining)}</span>
        </Card>
      </div>

      {/* Approved Invoices Ready for Payment */}
      <Card className="flex flex-col gap-3">
        <h3 className="font-title text-title-md text-on-surface">
          Hóa đơn đã phê duyệt ({approvedInvoices.length})
        </h3>
        {approvedInvoices.length === 0 ? (
          <EmptyState
            icon="payments"
            title="Chưa có hóa đơn đã phê duyệt"
            description="Chỉ các hóa đơn có trạng thái APPROVED mới xuất hiện để ghi nhận thanh toán."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-subtle bg-surface">
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">Hóa đơn</th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">Nhà cung cấp</th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">Tổng tiền</th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">Đã trả</th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">Còn lại</th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">Trạng thái</th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-subtle">
                {approvedInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-surface">
                    <td className="py-2.5 px-3 font-label text-body-sm">
                      <button
                        type="button"
                        onClick={() => navigate(`/invoices/${inv.id}`)}
                        className="text-primary hover:underline"
                      >
                        {inv.invoiceSeries ? `${inv.invoiceSeries} / ${inv.invoiceNumber ?? '—'}` : `#${inv.id.slice(0, 8)}`}
                      </button>
                    </td>
                    <td className="py-2.5 px-3 text-body-sm text-on-surface">{inv.supplierName ?? '—'}</td>
                    <td className="py-2.5 px-3 text-right text-body-sm tabular-nums">{formatVnd(inv.totalAmount)}</td>
                    <td className="py-2.5 px-3 text-right text-body-sm text-success tabular-nums">{formatVnd(inv.paidAmount)}</td>
                    <td className="py-2.5 px-3 text-right font-label text-body-sm text-primary tabular-nums">
                      {formatVnd(inv.remainingAmount)}
                    </td>
                    <td className="py-2.5 px-3">
                      <PaymentStatusBadge status={inv.paymentStatus} />
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {isAccountant && inv.remainingAmount > 0 && (
                        <Button size="sm" icon="add_card" onClick={() => openPayModal(inv)}>
                          Ghi nhận thanh toán
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Payment History Table */}
      <Card className="flex flex-col gap-3">
        <h3 className="font-title text-title-md text-on-surface">
          Lịch sử giao dịch thanh toán ({payments.length})
        </h3>
        {payments.length === 0 ? (
          <p className="text-body-sm text-on-surface-muted">Chưa có giao dịch thanh toán nào được ghi nhận.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-subtle bg-surface">
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">Ngày chi</th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">Hóa đơn</th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">Phương thức & UNC</th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">Số tiền</th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">Trạng thái</th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-subtle">
                {payments.map((p) => (
                  <tr key={p.paymentId} className="hover:bg-surface">
                    <td className="py-2.5 px-3 text-body-sm tabular-nums">{formatDate(p.paymentDate)}</td>
                    <td className="py-2.5 px-3 text-body-sm">
                      <div>{p.invoiceSeries ? `${p.invoiceSeries} / ${p.invoiceNumber ?? '—'}` : `#${p.invoiceId.slice(0, 8)}`}</div>
                      <div className="text-xs text-on-surface-muted">{p.sellerName ?? ''}</div>
                    </td>
                    <td className="py-2.5 px-3 text-body-sm">
                      <div>{methodLabelMap[p.paymentMethod]}</div>
                      <div className="text-xs text-on-surface-muted">
                        {p.referenceNo ?? '—'} {p.bankAccountDisplay ? `• ${p.bankAccountDisplay}` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-label text-body-sm tabular-nums">
                      {formatVnd(p.amount)}
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusBadge
                        label={p.status === 'CONFIRMED' ? 'Đã xác nhận' : 'Đã hủy (VOIDED)'}
                        tone={p.status === 'CONFIRMED' ? 'success' : 'error'}
                      />
                      {p.voidReason && (
                        <div className="text-xs text-on-surface-muted mt-1">Lý do: {p.voidReason}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {isAccountant && p.status === 'CONFIRMED' && (
                        <Button size="sm" variant="danger" onClick={() => setVoidTarget(p)}>
                          Hủy (Void)
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Create Payment Modal */}
      <Modal
        open={selectedInvoice !== null}
        onClose={() => setSelectedInvoice(null)}
        title={
          selectedInvoice
            ? `Ghi nhận thanh toán — ${selectedInvoice.invoiceSeries ?? ''} / ${selectedInvoice.invoiceNumber ?? ''}`
            : ''
        }
      >
        {selectedInvoice && (
          <form onSubmit={handleRecordPayment} className="flex flex-col gap-4">
            <div className="p-3 rounded-md bg-surface border border-outline-subtle text-body-sm flex justify-between">
              <span>Còn phải trả:</span>
              <strong className="text-primary tabular-nums">{formatVnd(selectedInvoice.remainingAmount)}</strong>
            </div>

            <FormInput
              id="payment-amount"
              label="Số tiền thanh toán đợt này (VND)"
              type="number"
              min="1"
              step="1"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />

            <FormInput
              id="payment-date"
              label="Ngày thanh toán"
              type="date"
              required
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
            />

            <FormSelect
              id="payment-method"
              label="Phương thức thanh toán"
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              options={[
                { value: 'BANK_TRANSFER', label: 'Chuyển khoản ngân hàng' },
                { value: 'CASH', label: 'Tiền mặt' },
                { value: 'CORPORATE_CARD', label: 'Thẻ công ty' },
                { value: 'OFFSET', label: 'Bù trừ công nợ' },
              ]}
            />

            {method === 'BANK_TRANSFER' && bankAccounts.length > 0 && (
              <FormSelect
                id="payment-bank-account"
                label="Tài khoản ngân hàng thụ hưởng (NCC)"
                value={bankAccountId}
                onChange={(e) => setBankAccountId(e.target.value)}
                options={[
                  { value: '', label: '-- Chọn tài khoản NCC --' },
                  ...bankAccounts.map((b) => ({
                    value: b.id,
                    label: `${b.accountNumber} — ${b.bankName} (${b.verificationStatus})`,
                  })),
                ]}
              />
            )}

            <FormInput
              id="payment-reference-no"
              label="Số chứng từ / Mã ủy nhiệm chi"
              placeholder="VD: UNC-VCB-20261231-001"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
            />

            <label className="flex items-start gap-2 text-xs text-on-surface cursor-pointer">
              <input
                type="checkbox"
                checked={confirmWarning}
                onChange={(e) => setConfirmWarning(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                Tôi xác nhận đã kiểm tra cảnh báo nghiệp vụ (nếu thanh toán tiền mặt vượt ngưỡng hoặc STK chưa xác minh).
              </span>
            </label>

            {formError && (
              <div className="p-3 rounded-md border border-error bg-error-soft/30 text-xs text-error">
                {formError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setSelectedInvoice(null)}>
                Hủy
              </Button>
              <Button type="submit" loading={submitting}>
                Xác nhận ghi nhận thanh toán
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={voidTarget !== null}
        onClose={() => setVoidTarget(null)}
        onConfirm={handleConfirmVoid}
        title="Hủy bút toán thanh toán (VOID_PAYMENT)"
        description="Bút toán sẽ không bị xóa vật lý mà chuyển sang trạng thái VOIDED, tự động tính lại số tiền còn phải trả và lưu Audit Log. Nhập lý do tối thiểu 10 ký tự."
        confirmLabel="Xác nhận hủy bút toán"
        variant="danger"
        requireReason
      />
    </div>
  );
}
