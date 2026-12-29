import { useState, type FormEvent } from 'react';
import { useAppStore } from '../../../services/mock/mockStore';
import type { PaymentMethod } from '../../../types/common';
import { formatDate, formatVnd } from '../../../utils/format';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { PaymentStatusBadge, StatusBadge } from '../../../components/ui/Badge';
import { ConfirmDialog, Modal } from '../../../components/ui/Modal';
import { FormInput, FormSelect } from '../../../components/ui/FormFields';
import { Icon } from '../../../components/ui/Icon';
import { useToast } from '../../../components/ui/Toast';

const methodLabelMap: Record<PaymentMethod, string> = {
  BANK_TRANSFER: 'Chuyển khoản ngân hàng',
  CASH: 'Tiền mặt',
  CORPORATE_CARD: 'Thẻ công ty',
  OFFSET: 'Bù trừ công nợ',
};

export function PaymentsPage() {
  const { invoices, suppliers, payments, settings, recordPayment, voidPayment } = useAppStore();
  const { showToast } = useToast();

  const approvedInvoices = invoices.filter((i) => i.approvalStatus === 'APPROVED');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const [voidPaymentId, setVoidPaymentId] = useState<string | null>(null);

  // Payment form state
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('BANK_TRANSFER');
  const [paymentDate, setPaymentDate] = useState('2026-12-29');
  const [referenceCode, setReferenceCode] = useState('');
  const [bankAccountUsed, setBankAccountUsed] = useState('');
  const [formError, setFormError] = useState('');

  const selectedInvoice = approvedInvoices.find((i) => i.id === selectedInvoiceId);
  const selectedSupplier = selectedInvoice
    ? suppliers.find((s) => s.id === selectedInvoice.supplierId)
    : undefined;

  const openPayModal = (invoiceId: string) => {
    const inv = approvedInvoices.find((i) => i.id === invoiceId);
    if (!inv) return;
    const sup = suppliers.find((s) => s.id === inv.supplierId);
    const defaultBank = sup?.bankAccounts.find((b) => b.status === 'VERIFIED');
    setSelectedInvoiceId(invoiceId);
    setAmount(String(inv.remainingAmount));
    setMethod('BANK_TRANSFER');
    setPaymentDate('2026-12-29');
    setReferenceCode(`UNC-${Date.now().toString().slice(-6)}`);
    setBankAccountUsed(
      defaultBank ? `${defaultBank.accountNumber} — ${defaultBank.bankName}` : ''
    );
    setFormError('');
  };

  const handleRecordPayment = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) return;
    const numericAmount = Number(amount);
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      setFormError('Vui lòng nhập số tiền thanh toán hợp lệ (> 0).');
      return;
    }
    if (numericAmount > selectedInvoice.remainingAmount) {
      setFormError(
        `Số tiền vượt quá số còn phải trả (${formatVnd(selectedInvoice.remainingAmount)}).`
      );
      return;
    }
    if (!referenceCode.trim()) {
      setFormError('Vui lòng nhập số chứng từ / mã ủy nhiệm chi (Idempotency Key).');
      return;
    }
    const res = recordPayment({
      invoiceId: selectedInvoice.id,
      amount: numericAmount,
      method,
      paymentDate,
      referenceCode: referenceCode.trim(),
      bankAccountUsed: bankAccountUsed || undefined,
    });
    if (!res.ok) {
      setFormError(res.error || 'Không thể ghi nhận thanh toán.');
      return;
    }
    setSelectedInvoiceId(null);
    showToast(
      'Đã ghi nhận thanh toán thành công',
      'success',
      `Đã cập nhật số tiền đã trả cho ${selectedInvoice.code}.`
    );
  };

  const handleConfirmVoid = (reason?: string) => {
    if (!voidPaymentId) return;
    const res = voidPayment(voidPaymentId, reason || '');
    setVoidPaymentId(null);
    if (!res.ok) {
      showToast('Không thể hủy bút toán', 'error', res.error);
      return;
    }
    showToast('Đã hủy bút toán thanh toán (VOID_PAYMENT) và cập nhật công nợ', 'warning');
  };

  const totalRemaining = approvedInvoices.reduce((s, i) => s + i.remainingAmount, 0);
  const totalPaid = approvedInvoices.reduce((s, i) => s + i.paidAmount, 0);
  const cashWarning =
    selectedInvoice &&
    method === 'CASH' &&
    selectedInvoice.totalAmount >= settings.nonCashPaymentThresholdVnd;

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-md text-on-surface">
            Danh sách hóa đơn cần thanh toán
          </h2>
          <p className="font-body text-body-sm text-on-surface-muted">
            Hỗ trợ thanh toán toàn bộ hoặc nhiều đợt (partial payments), kiểm soát chống trùng và
            lưu vết hủy bút toán.
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-muted">Tổng còn phải trả</span>
          <span className="font-headline text-headline-lg text-primary tabular-nums">
            {formatVnd(totalRemaining)}
          </span>
        </Card>
        <Card className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-muted">
            Tổng đã thanh toán kỳ này
          </span>
          <span className="font-headline text-headline-lg text-success tabular-nums">
            {formatVnd(totalPaid)}
          </span>
        </Card>
        <Card className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-muted">
            Ngưỡng không dùng tiền mặt (cấu hình)
          </span>
          <span className="font-headline text-headline-lg text-on-surface tabular-nums">
            {formatVnd(settings.nonCashPaymentThresholdVnd)}
          </span>
        </Card>
      </div>

      {/* Approved Invoices Payable Table */}
      <Card className="flex flex-col gap-4">
        <h3 className="font-title text-title-lg text-on-surface">
          Hóa đơn đã phê duyệt ({approvedInvoices.length})
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-outline-subtle bg-surface">
                <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">Mã HĐ</th>
                <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                  Nhà cung cấp
                </th>
                <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">Hạn TT</th>
                <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">
                  Tổng tiền
                </th>
                <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">
                  Đã trả
                </th>
                <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">
                  Còn lại
                </th>
                <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                  Trạng thái
                </th>
                <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-subtle">
              {approvedInvoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-surface">
                  <td className="py-3 px-3 font-label text-label-lg text-primary tabular-nums whitespace-nowrap">
                    {inv.code}
                  </td>
                  <td className="py-3 px-3 font-body text-body-sm">{inv.supplierName}</td>
                  <td className="py-3 px-3 font-body text-body-sm tabular-nums whitespace-nowrap">
                    {formatDate(inv.dueDate)}
                  </td>
                  <td className="py-3 px-3 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                    {formatVnd(inv.totalAmount)}
                  </td>
                  <td className="py-3 px-3 text-right font-body text-body-sm text-success tabular-nums whitespace-nowrap">
                    {formatVnd(inv.paidAmount)}
                  </td>
                  <td className="py-3 px-3 text-right font-label text-label-lg tabular-nums whitespace-nowrap">
                    {formatVnd(inv.remainingAmount)}
                  </td>
                  <td className="py-3 px-3">
                    <PaymentStatusBadge
                      status={inv.paymentStatus}
                      isOverdue={inv.isOverdue}
                      overdueDays={inv.overdueDays}
                    />
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    {inv.remainingAmount > 0 ? (
                      <Button size="sm" icon="payments" onClick={() => openPayModal(inv.id)}>
                        Ghi nhận thanh toán
                      </Button>
                    ) : (
                      <span className="font-body text-[12px] text-success">Đã hoàn tất</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Payment History Table (Immutable — Void only) */}
      <Card className="flex flex-col gap-4">
        <div>
          <h3 className="font-title text-title-lg text-on-surface">
            Lịch sử bút toán thanh toán ({payments.length})
          </h3>
          <p className="font-body text-body-sm text-on-surface-muted">
            Không xóa cứng lịch sử thanh toán. Mọi bút toán ghi nhầm chỉ được hủy (VOID) kèm lý do
            và lưu Audit Log.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-outline-subtle bg-surface">
                <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                  Số chứng từ
                </th>
                <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">Mã HĐ</th>
                <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                  Nhà cung cấp
                </th>
                <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                  Ngày chi / Hình thức
                </th>
                <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">
                  Số tiền
                </th>
                <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                  Trạng thái
                </th>
                <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-subtle">
              {payments.map((pay) => (
                <tr key={pay.id} className={pay.status === 'VOIDED' ? 'opacity-60' : ''}>
                  <td className="py-3 px-3 font-label text-label-md tabular-nums whitespace-nowrap">
                    {pay.referenceCode}
                  </td>
                  <td className="py-3 px-3 font-label text-label-md text-primary tabular-nums whitespace-nowrap">
                    {pay.invoiceCode}
                  </td>
                  <td className="py-3 px-3 font-body text-body-sm">{pay.supplierName}</td>
                  <td className="py-3 px-3 font-body text-body-sm whitespace-nowrap">
                    {formatDate(pay.paymentDate)} · {methodLabelMap[pay.method]}
                  </td>
                  <td className="py-3 px-3 text-right font-label text-label-lg tabular-nums whitespace-nowrap">
                    {formatVnd(pay.amount)}
                  </td>
                  <td className="py-3 px-3">
                    <StatusBadge
                      label={pay.status === 'COMPLETED' ? 'Hợp lệ' : 'Đã hủy (VOID)'}
                      tone={pay.status === 'COMPLETED' ? 'success' : 'neutral'}
                      icon={pay.status === 'COMPLETED' ? 'check_circle' : 'block'}
                    />
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    {pay.status === 'COMPLETED' ? (
                      <Button
                        variant="danger-soft"
                        size="sm"
                        onClick={() => setVoidPaymentId(pay.id)}
                      >
                        Hủy bút toán
                      </Button>
                    ) : (
                      <span className="font-body text-[12px] text-on-surface-muted">
                        {pay.voidReason}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(selectedInvoice)}
        onClose={() => setSelectedInvoiceId(null)}
        title={`Ghi nhận thanh toán — ${selectedInvoice?.code ?? ''}`}
        subtitle={
          selectedInvoice
            ? `${selectedInvoice.supplierName} · Còn phải trả: ${formatVnd(selectedInvoice.remainingAmount)}`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setSelectedInvoiceId(null)}>
              Hủy
            </Button>
            <Button icon="check_circle" onClick={handleRecordPayment}>
              Xác nhận ghi nhận thanh toán
            </Button>
          </>
        }
      >
        <form onSubmit={handleRecordPayment} className="flex flex-col gap-4">
          <FormInput
            id="pay-amount"
            label="Số tiền thanh toán đợt này (VND)"
            type="number"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            hint={
              selectedInvoice
                ? `Hỗ trợ thanh toán 1 phần hoặc toàn bộ tối đa ${formatVnd(selectedInvoice.remainingAmount)}.`
                : undefined
            }
          />
          <FormSelect
            id="pay-method"
            label="Hình thức thanh toán"
            required
            value={method}
            onChange={(e) => setMethod(e.target.value as PaymentMethod)}
            options={[
              { value: 'BANK_TRANSFER', label: 'Chuyển khoản ngân hàng' },
              { value: 'CASH', label: 'Tiền mặt' },
              { value: 'CORPORATE_CARD', label: 'Thẻ công ty' },
              { value: 'OFFSET', label: 'Bù trừ công nợ' },
            ]}
          />

          {cashWarning && (
            <div className="rounded-lg bg-warning-container text-on-warning-container px-3.5 py-2.5 flex items-start gap-2 font-body text-body-sm">
              <Icon name="warning" className="shrink-0 mt-0.5" />
              <span>
                Cảnh báo khấu trừ VAT: Hóa đơn có giá trị từ{' '}
                <strong>{formatVnd(settings.nonCashPaymentThresholdVnd)}</strong> trở lên cần chứng
                từ thanh toán không dùng tiền mặt theo cấu hình hiện hành.
              </span>
            </div>
          )}

          {method === 'BANK_TRANSFER' && selectedSupplier && (
            <FormSelect
              id="pay-bank"
              label="Tài khoản thụ hưởng của NCC"
              value={bankAccountUsed}
              onChange={(e) => setBankAccountUsed(e.target.value)}
              options={
                selectedSupplier.bankAccounts.length > 0
                  ? selectedSupplier.bankAccounts.map((b) => ({
                      value: `${b.accountNumber} — ${b.bankName}`,
                      label: `${b.accountNumber} (${b.bankName}) — ${
                        b.status === 'VERIFIED' ? 'Đã xác minh ✓' : 'Chưa xác minh ⚠'
                      }`,
                    }))
                  : [{ value: '', label: 'NCC chưa có tài khoản ngân hàng' }]
              }
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <FormInput
              id="pay-date"
              label="Ngày thanh toán"
              type="date"
              required
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
            />
            <FormInput
              id="pay-ref"
              label="Số UNC / Mã chứng từ"
              required
              value={referenceCode}
              onChange={(e) => setReferenceCode(e.target.value)}
            />
          </div>

          {formError && <p className="font-body text-body-sm text-error">{formError}</p>}
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(voidPaymentId)}
        onClose={() => setVoidPaymentId(null)}
        onConfirm={handleConfirmVoid}
        title="Xác nhận hủy bút toán thanh toán (VOID_PAYMENT)"
        description="Hệ thống sẽ tự động tính lại số tiền còn phải trả của hóa đơn và gửi thông báo cho Quản lý. Bút toán gốc vẫn được lưu vết kiểm toán."
        confirmLabel="Xác nhận hủy bút toán"
        variant="danger"
        requireReason
      />
    </div>
  );
}
