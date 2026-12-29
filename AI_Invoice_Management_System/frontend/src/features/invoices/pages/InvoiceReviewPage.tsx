import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAppStore } from '../../../services/mock/mockStore';
import { formatDate, formatVnd } from '../../../utils/format';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import {
  ApprovalStatusBadge,
  PaymentStatusBadge,
  ProcessingStatusBadge,
  StatusBadge,
} from '../../../components/ui/Badge';
import { ConfirmDialog } from '../../../components/ui/Modal';
import { EmptyState } from '../../../components/ui/States';
import { Icon } from '../../../components/ui/Icon';
import { useToast } from '../../../components/ui/Toast';

export function InvoiceReviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    invoices,
    taxRates,
    expenseCategories,
    updateInvoice,
    verifyInvoice,
    submitInvoiceForApproval,
    voidInvoice,
  } = useAppStore();
  const { showToast } = useToast();

  const invoice = invoices.find((i) => i.id === id) ?? invoices[0];

  const [zoom, setZoom] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [mobileTab, setMobileTab] = useState<'preview' | 'form'>('form');
  const [voidModalOpen, setVoidModalOpen] = useState(false);

  if (!invoice) {
    return (
      <EmptyState
        title="Không tìm thấy hóa đơn"
        description="Hóa đơn yêu cầu không tồn tại trong hệ thống."
        action={<Button onClick={() => navigate('/invoices')}>Quay lại danh sách</Button>}
      />
    );
  }

  const isLocked = invoice.approvalStatus === 'APPROVED' || invoice.processingStatus === 'VOIDED';

  const handleFieldChange = (field: keyof typeof invoice, value: string | number) => {
    if (isLocked) return;
    updateInvoice(invoice.id, { [field]: value });
  };

  const handleLineTaxChange = (lineId: string, taxCode: string) => {
    if (isLocked) return;
    const taxCfg = taxRates.find((t) => t.code === taxCode);
    if (!taxCfg) return;
    const updatedLines = invoice.lineItems.map((line) => {
      if (line.id !== lineId) return line;
      const vatAmount = taxCfg.isTaxable
        ? Math.round((line.subtotal * taxCfg.ratePercent) / 100)
        : 0;
      return {
        ...line,
        taxRateCode: taxCfg.code,
        taxRatePercent: taxCfg.ratePercent,
        vatAmount,
        total: line.subtotal + vatAmount,
      };
    });
    const subtotal = updatedLines.reduce((s, l) => s + l.subtotal, 0);
    const vatAmount = updatedLines.reduce((s, l) => s + l.vatAmount, 0);
    updateInvoice(invoice.id, {
      lineItems: updatedLines,
      subtotal,
      vatAmount,
      totalAmount: subtotal + vatAmount,
    });
  };

  const handleAcknowledgeAlert = (alertId: string) => {
    const nextAlerts = invoice.alerts.map((a) =>
      a.id === alertId ? { ...a, acknowledged: !a.acknowledged } : a
    );
    updateInvoice(invoice.id, { alerts: nextAlerts });
  };

  const handleVerify = () => {
    verifyInvoice(invoice.id);
    showToast('Đã xác nhận dữ liệu hóa đơn (VERIFIED)', 'success');
  };

  const handleSubmitApproval = () => {
    const res = submitInvoiceForApproval(invoice.id);
    if (!res.ok) {
      showToast('Không thể trình phê duyệt', 'error', res.error);
      return;
    }
    showToast('Đã trình hóa đơn sang hàng chờ phê duyệt', 'success');
    navigate(`/approvals/${invoice.id}`);
  };

  const handleConfirmVoid = (reason?: string) => {
    const res = voidInvoice(invoice.id, reason || 'Hủy hóa đơn theo yêu cầu kế toán');
    setVoidModalOpen(false);
    if (!res.ok) {
      showToast('Không thể hủy hóa đơn', 'error', res.error);
      return;
    }
    showToast('Đã hủy hóa đơn (VOIDED) và ghi Nhật ký kiểm toán', 'warning');
  };

  const confidenceColor =
    invoice.aiConfidence >= 90
      ? 'bg-success'
      : invoice.aiConfidence >= 70
        ? 'bg-warning'
        : 'bg-error';

  return (
    <div className="flex flex-col gap-4">
      {/* Top Bar */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-headline text-headline-md text-on-surface tabular-nums">
              Hóa đơn {invoice.code}
            </h2>
            <ProcessingStatusBadge status={invoice.processingStatus} />
            <ApprovalStatusBadge status={invoice.approvalStatus} />
            <PaymentStatusBadge
              status={invoice.paymentStatus}
              isOverdue={invoice.isOverdue}
              overdueDays={invoice.overdueDays}
            />
          </div>
          <p className="font-body text-body-sm text-on-surface-muted">
            {invoice.supplierName} · MST {invoice.supplierTaxCode} · Tệp gốc: {invoice.fileName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon="auto_awesome"
            onClick={() => navigate(`/invoices/${invoice.id}/ai-result`)}
          >
            Chi tiết AI ({invoice.aiConfidence}%)
          </Button>
          {!isLocked && invoice.paymentStatus === 'UNPAID' && (
            <Button
              variant="danger-soft"
              size="sm"
              icon="block"
              onClick={() => setVoidModalOpen(true)}
            >
              Hủy hóa đơn
            </Button>
          )}
          <Button variant="secondary" size="sm" icon="arrow_back" onClick={() => navigate('/invoices')}>
            Danh sách
          </Button>
        </div>
      </section>

      {/* Tablet/Mobile Tab Switcher */}
      <div className="flex xl:hidden rounded-lg bg-surface-card border border-outline-subtle p-1 gap-1">
        <button
          type="button"
          onClick={() => setMobileTab('preview')}
          className={`flex-1 py-2 rounded-md font-label text-label-md transition-colors ${
            mobileTab === 'preview'
              ? 'bg-primary-soft text-on-primary-soft'
              : 'text-on-surface-muted'
          }`}
        >
          Tệp hóa đơn gốc
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('form')}
          className={`flex-1 py-2 rounded-md font-label text-label-md transition-colors ${
            mobileTab === 'form' ? 'bg-primary-soft text-on-primary-soft' : 'text-on-surface-muted'
          }`}
        >
          Dữ liệu AI & Đối soát
        </button>
      </div>

      {/* Split-Screen 48% / 52% */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT PANE: Original Document Viewer */}
        <Card
          padding={false}
          className={`xl:col-span-5 overflow-hidden flex flex-col ${
            mobileTab === 'preview' ? 'flex' : 'hidden xl:flex'
          }`}
        >
          <div className="px-4 py-3 border-b border-outline-subtle bg-surface flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Icon name="picture_as_pdf" className="text-error shrink-0" />
              <span className="font-label text-label-md text-on-surface truncate">
                {invoice.fileName}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                icon="zoom_out"
                aria-label="Thu nhỏ"
                onClick={() => setZoom((z) => Math.max(75, z - 15))}
              />
              <span className="font-label text-label-md text-on-surface-muted tabular-nums w-10 text-center">
                {zoom}%
              </span>
              <Button
                variant="ghost"
                size="sm"
                icon="zoom_in"
                aria-label="Phóng to"
                onClick={() => setZoom((z) => Math.min(145, z + 15))}
              />
              <Button
                variant="ghost"
                size="sm"
                icon="rotate_right"
                aria-label="Xoay 90 độ"
                onClick={() => setRotation((r) => (r + 90) % 360)}
              />
            </div>
          </div>

          <div className="bg-slate-200/70 p-5 min-h-[540px] max-h-[720px] overflow-auto flex items-start justify-center">
            <div
              style={{
                transform: `scale(${zoom / 100}) rotate(${rotation}deg)`,
                transformOrigin: 'top center',
              }}
              className="w-full max-w-[460px] bg-white border border-slate-300 shadow-md rounded-sm p-6 text-slate-800 transition-transform"
            >
              <div className="border-b-2 border-primary pb-3 flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                    Hóa đơn giá trị gia tăng (Bản thể hiện)
                  </p>
                  <p className="text-[15px] font-bold text-slate-900 mt-0.5">
                    {invoice.supplierName}
                  </p>
                  <p className="text-[12px] text-slate-600 tabular-nums">
                    MST bán: {invoice.supplierTaxCode}
                  </p>
                </div>
                <div className="text-right text-[12px] tabular-nums shrink-0">
                  <p>
                    Ký hiệu: <strong>{invoice.invoiceSeries}</strong>
                  </p>
                  <p>
                    Số: <strong className="text-error">{invoice.invoiceNumber}</strong>
                  </p>
                  <p className="text-slate-500">Ngày: {formatDate(invoice.issueDate)}</p>
                </div>
              </div>

              <div className="py-3 border-b border-slate-200 text-[12px] space-y-1">
                <p>
                  <strong>Đơn vị mua:</strong> Công ty Cổ phần Minh Phát
                </p>
                <p className="tabular-nums">
                  <strong>MST người mua:</strong> {invoice.buyerTaxCode}
                </p>
                <p>
                  <strong>Hình thức thanh toán:</strong> Chuyển khoản (TM/CK)
                </p>
              </div>

              <table className="w-full text-[11px] mt-3 border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-y border-slate-300">
                    <th className="py-1.5 px-1 text-left">Hàng hóa / Dịch vụ</th>
                    <th className="py-1.5 px-1 text-right">SL</th>
                    <th className="py-1.5 px-1 text-right">Thành tiền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {invoice.lineItems.map((item) => (
                    <tr key={item.id}>
                      <td className="py-1.5 px-1">{item.description}</td>
                      <td className="py-1.5 px-1 text-right tabular-nums">{item.quantity}</td>
                      <td className="py-1.5 px-1 text-right tabular-nums">
                        {formatVnd(item.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="mt-4 pt-3 border-t border-slate-300 text-[12px] space-y-1 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-slate-600">Cộng tiền hàng (trước thuế):</span>
                  <span>{formatVnd(invoice.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Tiền thuế GTGT (VAT):</span>
                  <span>{formatVnd(invoice.vatAmount)}</span>
                </div>
                <div className="flex justify-between font-bold text-[13px] pt-1 border-t border-slate-200">
                  <span>Tổng cộng tiền thanh toán:</span>
                  <span className="text-primary">{formatVnd(invoice.totalAmount)}</span>
                </div>
              </div>

              <div className="mt-5 pt-2 border-t border-dashed border-slate-300 flex items-center justify-between text-[11px] text-slate-500">
                <span>Trang {currentPage} / {invoice.filePages}</span>
                <span>MinIO Private · Presigned URL 5p</span>
              </div>
            </div>
          </div>

          <div className="px-4 py-2.5 border-t border-outline-subtle bg-surface flex items-center justify-between">
            <span className="font-body text-[12px] text-on-surface-muted">
              Trang {currentPage} / {invoice.filePages}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => p - 1)}
              >
                Trang trước
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={currentPage >= invoice.filePages}
                onClick={() => setCurrentPage((p) => p + 1)}
              >
                Trang sau
              </Button>
            </div>
          </div>
        </Card>

        {/* RIGHT PANE: AI Data & Reconciliation Form */}
        <div
          className={`xl:col-span-7 flex flex-col gap-4 ${
            mobileTab === 'form' ? 'flex' : 'hidden xl:flex'
          }`}
        >
          {/* Legal AI Disclaimer */}
          <div className="rounded-lg bg-primary-soft/60 border border-primary/20 px-4 py-3 flex items-start gap-2.5">
            <Icon name="info" className="text-primary shrink-0 mt-0.5" />
            <p className="font-body text-body-sm text-on-primary-soft">
              <strong>Lưu ý pháp lý:</strong> AI chỉ hỗ trợ trích xuất và cảnh báo đối soát. Kế toán
              viên và Quản lý chịu trách nhiệm xác minh tính hợp pháp của hóa đơn trước khi phê
              duyệt.
            </p>
          </div>

          {isLocked && (
            <div className="rounded-lg bg-success-container text-on-success-container px-4 py-3 flex items-center gap-2 font-label text-label-md">
              <Icon name="lock" />
              <span>
                Dữ liệu tài chính đã bị khóa vì hóa đơn ở trạng thái{' '}
                {invoice.approvalStatus === 'APPROVED' ? 'Đã phê duyệt' : 'Đã hủy'}.
              </span>
            </div>
          )}

          {/* Reconciliation Alerts */}
          {invoice.alerts.length > 0 && (
            <Card className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h3 className="font-title text-title-md text-on-surface">
                  Cảnh báo đối soát ({invoice.alerts.length})
                </h3>
                <span className="font-body text-[12px] text-on-surface-muted">
                  Tích chọn để xác nhận đã kiểm tra
                </span>
              </div>
              <div className="flex flex-col gap-2.5">
                {invoice.alerts.map((al) => (
                  <div
                    key={al.id}
                    className={`rounded-lg p-3 border flex items-start justify-between gap-3 ${
                      al.severity === 'CRITICAL'
                        ? 'bg-error-container/50 border-error/30'
                        : al.severity === 'WARNING'
                          ? 'bg-warning-container/60 border-warning/30'
                          : 'bg-surface border-outline-subtle'
                    }`}
                  >
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge
                          label={
                            al.policy === 'HARD_BLOCK'
                              ? 'Chặn cứng'
                              : al.severity === 'WARNING'
                                ? 'Cảnh báo'
                                : 'Thông tin'
                          }
                          tone={
                            al.severity === 'CRITICAL'
                              ? 'error'
                              : al.severity === 'WARNING'
                                ? 'warning'
                                : 'primary'
                          }
                        />
                        <span className="font-label text-label-md text-on-surface">{al.title}</span>
                      </div>
                      <p className="font-body text-body-sm text-on-surface-muted">{al.detail}</p>
                    </div>
                    {!isLocked && (
                      <label className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface shrink-0 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(al.acknowledged)}
                          onChange={() => handleAcknowledgeAlert(al.id)}
                          className="rounded border-outline text-primary focus:ring-primary"
                        />
                        <span>Đã xem</span>
                      </label>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Header Fields Form */}
          <Card className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="font-title text-title-md text-on-surface">
                  Thông tin chung hóa đơn
                </h3>
                <span className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface-muted">
                  <span className={`w-2.5 h-2.5 rounded-full ${confidenceColor}`} />
                  Độ tin cậy AI: {invoice.aiConfidence}%
                </span>
              </div>
              <Link
                to="/suppliers/new"
                className="font-label text-label-md text-primary hover:underline inline-flex items-center gap-1"
              >
                <Icon name="add_business" className="text-[16px]" />
                Tạo nhanh NCC
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div className="flex flex-col gap-1">
                <label className="font-label text-label-md text-on-surface">Ký hiệu hóa đơn</label>
                <input
                  type="text"
                  disabled={isLocked}
                  value={invoice.invoiceSeries}
                  onChange={(e) => handleFieldChange('invoiceSeries', e.target.value)}
                  className="rounded-md border border-outline px-3 py-2 font-body text-body-sm disabled:bg-surface-subtle"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="font-label text-label-md text-on-surface">Số hóa đơn</label>
                <input
                  type="text"
                  disabled={isLocked}
                  value={invoice.invoiceNumber}
                  onChange={(e) => handleFieldChange('invoiceNumber', e.target.value)}
                  className="rounded-md border border-outline px-3 py-2 font-body text-body-sm tabular-nums disabled:bg-surface-subtle"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="font-label text-label-md text-on-surface">Ngày lập hóa đơn</label>
                <input
                  type="date"
                  disabled={isLocked}
                  value={invoice.issueDate}
                  onChange={(e) => handleFieldChange('issueDate', e.target.value)}
                  className="rounded-md border border-outline px-3 py-2 font-body text-body-sm tabular-nums disabled:bg-surface-subtle"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="font-label text-label-md text-on-surface">Ngày đến hạn</label>
                <input
                  type="date"
                  disabled={isLocked}
                  value={invoice.dueDate}
                  onChange={(e) => handleFieldChange('dueDate', e.target.value)}
                  className="rounded-md border border-outline px-3 py-2 font-body text-body-sm tabular-nums disabled:bg-surface-subtle"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="font-label text-label-md text-on-surface">MST người bán</label>
                <input
                  type="text"
                  disabled={isLocked}
                  value={invoice.supplierTaxCode}
                  onChange={(e) => handleFieldChange('supplierTaxCode', e.target.value)}
                  className="rounded-md border border-outline px-3 py-2 font-body text-body-sm tabular-nums disabled:bg-surface-subtle"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="font-label text-label-md text-on-surface">Loại chi phí</label>
                <select
                  disabled={isLocked}
                  value={invoice.expenseCategory}
                  onChange={(e) => handleFieldChange('expenseCategory', e.target.value)}
                  className="rounded-md border border-outline px-3 py-2 font-body text-body-sm disabled:bg-surface-subtle"
                >
                  {expenseCategories.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </Card>

          {/* Line Items & Multi-VAT Table */}
          <Card className="flex flex-col gap-3">
            <h3 className="font-title text-title-md text-on-surface">
              Chi tiết dòng hàng hóa / dịch vụ ({invoice.lineItems.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-subtle bg-surface">
                    <th className="py-2 px-2.5 font-label text-label-md text-on-surface-muted">
                      Nội dung
                    </th>
                    <th className="py-2 px-2.5 font-label text-label-md text-on-surface-muted text-right">
                      Trước thuế
                    </th>
                    <th className="py-2 px-2.5 font-label text-label-md text-on-surface-muted">
                      Thuế suất
                    </th>
                    <th className="py-2 px-2.5 font-label text-label-md text-on-surface-muted text-right">
                      Tiền VAT
                    </th>
                    <th className="py-2 px-2.5 font-label text-label-md text-on-surface-muted text-right">
                      Thành tiền
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-subtle">
                  {invoice.lineItems.map((line) => (
                    <tr key={line.id}>
                      <td className="py-2.5 px-2.5 font-body text-body-sm text-on-surface">
                        {line.description}
                        <span className="block text-[12px] text-on-surface-muted">
                          SL: {line.quantity} {line.unit} × {formatVnd(line.unitPrice)}
                        </span>
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                        {formatVnd(line.subtotal)}
                      </td>
                      <td className="py-2.5 px-2.5">
                        <select
                          aria-label={`Thuế suất cho ${line.description}`}
                          disabled={isLocked}
                          value={line.taxRateCode}
                          onChange={(e) => handleLineTaxChange(line.id, e.target.value)}
                          className="rounded-md border border-outline px-2 py-1 font-body text-[12px] disabled:bg-surface-subtle"
                        >
                          {taxRates
                            .filter((t) => t.active)
                            .map((t) => (
                              <option key={t.code} value={t.code}>
                                {t.label}
                              </option>
                            ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                        {formatVnd(line.vatAmount)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-label text-label-md tabular-nums whitespace-nowrap">
                        {formatVnd(line.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-outline-subtle flex flex-col gap-1.5 items-end tabular-nums">
              <div className="flex justify-between w-full max-w-xs font-body text-body-sm">
                <span className="text-on-surface-muted">Cộng tiền hàng (trước thuế):</span>
                <span className="text-on-surface">{formatVnd(invoice.subtotal)}</span>
              </div>
              <div className="flex justify-between w-full max-w-xs font-body text-body-sm">
                <span className="text-on-surface-muted">Tổng tiền thuế GTGT:</span>
                <span className="text-on-surface">{formatVnd(invoice.vatAmount)}</span>
              </div>
              <div className="flex justify-between w-full max-w-xs font-title text-title-md pt-1.5 border-t border-outline-subtle">
                <span className="text-on-surface">Tổng thanh toán:</span>
                <span className="text-primary">{formatVnd(invoice.totalAmount)}</span>
              </div>
            </div>
          </Card>

          {/* Action Footer */}
          {!isLocked && (
            <div className="flex flex-wrap items-center justify-end gap-3">
              <Button
                variant="secondary"
                icon="save"
                onClick={() => showToast('Đã lưu thay đổi và chạy lại đối soát 3 lớp', 'success')}
              >
                Lưu & Đối soát lại
              </Button>
              {invoice.processingStatus !== 'VERIFIED' && (
                <Button variant="secondary" icon="verified" onClick={handleVerify}>
                  Xác nhận dữ liệu
                </Button>
              )}
              {invoice.approvalStatus !== 'PENDING_APPROVAL' && (
                <Button icon="send" onClick={handleSubmitApproval}>
                  Trình phê duyệt
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={voidModalOpen}
        onClose={() => setVoidModalOpen(false)}
        onConfirm={handleConfirmVoid}
        title="Xác nhận hủy hóa đơn (VOID)"
        description={`Hóa đơn ${invoice.code} sẽ chuyển sang trạng thái Đã hủy (không xóa cứng) và lưu vết vào Nhật ký kiểm toán.`}
        confirmLabel="Xác nhận hủy"
        variant="danger"
        requireReason
      />
    </div>
  );
}
