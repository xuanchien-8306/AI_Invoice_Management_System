import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/context/AuthContext';
import { ApiError } from '../../../services/api/apiClient';
import {
  invoiceApi,
  type InvoiceDetailDto,
  type InvoiceItemDto,
  type PresignedUrlDto,
  type RevisionDto,
} from '../../../services/api/invoiceApi';
import {
  settingsApi,
  type ExpenseCategoryDto,
  type TaxRateDto,
} from '../../../services/api/settingsApi';
import { supplierApi, type SupplierSummaryDto } from '../../../services/api/supplierApi';
import { formatVnd } from '../../../utils/format';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import {
  ApprovalStatusBadge,
  PaymentStatusBadge,
  ProcessingStatusBadge,
  StatusBadge,
} from '../../../components/ui/Badge';
import { ConfirmDialog, Modal } from '../../../components/ui/Modal';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { Icon } from '../../../components/ui/Icon';
import { useToast } from '../../../components/ui/Toast';
import { AiAndReconciliationPanel } from '../components/AiAndReconciliationPanel';
import { approvalPaymentApi } from '../../../services/api/approvalPaymentApi';

export function InvoiceReviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const attachInputRef = useRef<HTMLInputElement>(null);
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const isAccountant = user?.role === 'ACCOUNTANT';

  const [invoice, setInvoice] = useState<InvoiceDetailDto | null>(null);
  const [suppliers, setSuppliers] = useState<SupplierSummaryDto[]>([]);
  const [categories, setCategories] = useState<ExpenseCategoryDto[]>([]);
  const [taxRates, setTaxRates] = useState<TaxRateDto[]>([]);

  // Editable form state
  const [supplierId, setSupplierId] = useState('');
  const [expenseCategoryId, setExpenseCategoryId] = useState('');
  const [invoiceSeries, setInvoiceSeries] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [issueDate, setIssueDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [sellerTaxCode, setSellerTaxCode] = useState('');
  const [buyerTaxCode, setBuyerTaxCode] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<InvoiceItemDto[]>([]);

  // File preview state
  const [activeFileUrl, setActiveFileUrl] = useState<PresignedUrlDto | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  // Revisions modal & Void dialog
  const [revisionsOpen, setRevisionsOpen] = useState(false);
  const [revisions, setRevisions] = useState<RevisionDto[]>([]);
  const [voidModalOpen, setVoidModalOpen] = useState(false);
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const hydrateForm = (data: InvoiceDetailDto) => {
    setInvoice(data);
    setSupplierId(data.supplierId ?? '');
    setExpenseCategoryId(data.expenseCategoryId ?? '');
    setInvoiceSeries(data.invoiceSeries ?? '');
    setInvoiceNumber(data.invoiceNumber ?? '');
    setIssueDate(data.issueDate ?? '');
    setDueDate(data.dueDate ?? '');
    setSellerTaxCode(data.sellerTaxCode ?? '');
    setBuyerTaxCode(data.buyerTaxCode ?? '');
    setNotes(data.notes ?? '');
    setItems(data.items);
  };

  const loadData = useCallback(async () => {
    if (!id || !isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [inv, supRes, catRes, taxRes] = await Promise.all([
        invoiceApi.getInvoice(id),
        supplierApi.listSuppliers({ page: 0, size: 100, sortBy: 'name', sortDir: 'asc' }),
        settingsApi.listExpenseCategories({ active: true }),
        settingsApi.listTaxRates({ active: true }),
      ]);
      hydrateForm(inv);
      setSuppliers(supRes.items);
      setCategories(catRes);
      setTaxRates(taxRes);

      if (inv.files.length > 0) {
        setLoadingPreview(true);
        invoiceApi
          .getPresignedUrl(inv.files[0].id)
          .then(setActiveFileUrl)
          .catch(() => setActiveFileUrl(null))
          .finally(() => setLoadingPreview(false));
      } else {
        setActiveFileUrl(null);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không tải được chi tiết hóa đơn.');
    } finally {
      setLoading(false);
    }
  }, [id, isAuthenticated]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!isAuthenticated) {
    return (
      <EmptyState
        icon="lock"
        title="Vui lòng đăng nhập"
        description="Đăng nhập để xem chi tiết hóa đơn và tệp chứng từ."
        action={<Button onClick={() => navigate('/login')}>Đăng nhập</Button>}
      />
    );
  }

  if (loading) return <LoadingState message="Đang tải hồ sơ hóa đơn và chứng từ..." />;
  if (error || !invoice) {
    return <ErrorState description={error || 'Không tìm thấy hóa đơn.'} onRetry={loadData} />;
  }

  const isLocked =
    !isAccountant ||
    invoice.processingStatus === 'VOIDED' ||
    invoice.approvalStatus === 'APPROVED' ||
    invoice.approvalStatus === 'PENDING_APPROVAL';

  const handleSelectFile = async (fileId: string) => {
    setLoadingPreview(true);
    try {
      const urlDto = await invoiceApi.getPresignedUrl(fileId);
      setActiveFileUrl(urlDto);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Không thể lấy URL xem trước', 'error');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleAttachFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      await invoiceApi.attachFile(invoice.id, file);
      showToast('Đã đính kèm thêm tệp chứng từ vào MinIO', 'success');
      await loadData();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Đính kèm tệp thất bại', 'error');
    }
  };

  const addLineItem = () => {
    const defaultTax = taxRates.find((t) => t.code === 'VAT_8')?.code ?? taxRates[0]?.code ?? 'VAT_10';
    setItems((prev) => [
      ...prev,
      {
        itemName: '',
        unit: 'Cái',
        quantity: 1,
        unitPrice: 0,
        discountAmount: 0,
        taxRateCode: defaultTax,
      },
    ]);
  };

  const updateLine = (idx: number, patch: Partial<InvoiceItemDto>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const removeLine = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const saved = await invoiceApi.updateInvoice(invoice.id, {
        supplierId: supplierId || null,
        expenseCategoryId: expenseCategoryId || null,
        invoiceType: invoice.invoiceType,
        invoiceSeries: invoiceSeries.trim() || undefined,
        invoiceNumber: invoiceNumber.trim() || undefined,
        issueDate: issueDate || undefined,
        dueDate: dueDate || undefined,
        sellerTaxCode: sellerTaxCode.trim() || undefined,
        buyerTaxCode: buyerTaxCode.trim() || undefined,
        notes: notes.trim() || undefined,
        version: invoice.version,
        items: items.map((it) => ({
          itemName: it.itemName,
          unit: it.unit ?? undefined,
          quantity: it.quantity ?? null,
          unitPrice: it.unitPrice ?? null,
          discountAmount: it.discountAmount ?? 0,
          lineSubtotal: it.lineSubtotal ?? null,
          taxRateCode: it.taxRateCode,
        })),
      });
      hydrateForm(saved);
      showToast('Đã lưu hóa đơn và tự động tính lại thuế GTGT', 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Lưu hóa đơn thất bại', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmVerify = async () => {
    setVerifyModalOpen(false);
    try {
      const verified = await invoiceApi.verifyInvoice(invoice.id);
      hydrateForm(verified);
      showToast('Đã xác nhận dữ liệu hóa đơn (VERIFIED) và lưu phiên bản', 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Không thể xác nhận hóa đơn', 'error');
    }
  };

  const handleConfirmSubmit = async () => {
    setSubmitModalOpen(false);
    try {
      const submitted = await approvalPaymentApi.submitForApproval(invoice.id);
      hydrateForm(submitted);
      showToast('Đã trình duyệt hóa đơn lên Quản lý (PENDING_APPROVAL)', 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Không thể trình duyệt hóa đơn', 'error');
    }
  };

  const handleConfirmVoid = async (reason?: string) => {
    setVoidModalOpen(false);
    try {
      const voided = await invoiceApi.voidInvoice(invoice.id, reason || '');
      hydrateForm(voided);
      showToast('Đã hủy hóa đơn (VOIDED) và ghi Nhật ký kiểm toán', 'warning');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Không thể hủy hóa đơn', 'error');
    }
  };

  const openRevisions = async () => {
    try {
      const list = await invoiceApi.listRevisions(invoice.id);
      setRevisions(list);
      setRevisionsOpen(true);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Không tải được lịch sử phiên bản', 'error');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-headline text-headline-md text-on-surface tabular-nums">
              {invoice.invoiceNumber
                ? `Hóa đơn ${invoice.invoiceSeries ?? ''} · ${invoice.invoiceNumber}`
                : 'Hồ sơ hóa đơn mới'}
            </h2>
            <ProcessingStatusBadge status={invoice.processingStatus} />
            <ApprovalStatusBadge status={invoice.approvalStatus} />
            <PaymentStatusBadge
              status={invoice.paymentStatus}
              isOverdue={invoice.overdue}
              overdueDays={invoice.overdueDays}
            />
          </div>
          <p className="font-body text-body-sm text-on-surface-muted">
            Người tạo: {invoice.createdByName} · Phiên bản hiện tại: v{invoice.version} · Lịch sử:{' '}
            {invoice.revisionCount} bản ghi
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" icon="history" onClick={openRevisions}>
            Lịch sử ({invoice.revisionCount})
          </Button>
          {invoice.processingStatus !== 'VOIDED' && invoice.paymentStatus === 'UNPAID' && (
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

      {/* Split Screen Layout: Left Document Preview (MinIO Presigned URL) / Right Editable Invoice Data */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT: MinIO File Viewer */}
        <Card padding={false} className="xl:col-span-5 overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-outline-subtle bg-surface flex flex-wrap items-center justify-between gap-2">
            <span className="font-title text-title-md text-on-surface">
              Chứng từ đính kèm ({invoice.files.length})
            </span>
            <div className="flex items-center gap-2">
              {activeFileUrl && (
                <a
                  href={activeFileUrl.presignedUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-label text-label-md text-primary hover:underline inline-flex items-center gap-1"
                >
                  <Icon name="open_in_new" className="text-[16px]" />
                  Tải / Mở mới
                </a>
              )}
              {!isLocked && (
                <>
                  <input
                    ref={attachInputRef}
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    className="hidden"
                    onChange={(e) => handleAttachFile(e.target.files?.[0])}
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    icon="attach_file"
                    onClick={() => attachInputRef.current?.click()}
                  >
                    Thêm tệp
                  </Button>
                </>
              )}
            </div>
          </div>

          {invoice.files.length > 0 && (
            <div className="px-4 py-2 border-b border-outline-subtle flex flex-wrap gap-1.5 bg-surface-card">
              {invoice.files.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => handleSelectFile(f.id)}
                  className={`px-2.5 py-1 rounded-md font-label text-[12px] border transition-colors ${
                    activeFileUrl?.fileId === f.id
                      ? 'bg-primary-soft text-on-primary-soft border-primary/40'
                      : 'bg-surface text-on-surface-muted border-outline-subtle hover:text-on-surface'
                  }`}
                >
                  {f.originalFilename}
                </button>
              ))}
            </div>
          )}

          <div className="bg-slate-100 min-h-[480px] flex items-center justify-center p-3">
            {loadingPreview ? (
              <LoadingState message="Đang tạo Presigned URL (5 phút) từ MinIO..." />
            ) : !activeFileUrl ? (
              <p className="font-body text-body-sm text-on-surface-muted">
                Chưa có tệp chứng từ nào được đính kèm.
              </p>
            ) : activeFileUrl.mimeType === 'application/pdf' ? (
              <iframe
                title={activeFileUrl.originalFilename}
                src={activeFileUrl.presignedUrl}
                className="w-full h-[540px] rounded-md border border-outline-subtle bg-white"
              />
            ) : (
              <img
                src={activeFileUrl.presignedUrl}
                alt={activeFileUrl.originalFilename}
                className="max-h-[540px] w-auto object-contain rounded-md shadow-sm"
              />
            )}
          </div>
        </Card>

        {/* RIGHT: Invoice Form, Line Items & Tax Summaries */}
        <div className="xl:col-span-7 flex flex-col gap-4">
          {invoice.voidReason && (
            <div className="rounded-lg bg-error-container text-on-error-container px-4 py-3 font-body text-body-sm">
              <strong>Lý do hủy hóa đơn:</strong> {invoice.voidReason}
            </div>
          )}

          <Card className="flex flex-col gap-4">
            <h3 className="font-title text-title-md text-on-surface">Thông tin chung hóa đơn</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div className="flex flex-col gap-1">
                <label className="font-label text-label-md">Nhà cung cấp</label>
                <select
                  disabled={isLocked}
                  value={supplierId}
                  onChange={(e) => {
                    const sid = e.target.value;
                    setSupplierId(sid);
                    const found = suppliers.find((s) => s.id === sid);
                    if (found?.taxCode) setSellerTaxCode(found.taxCode);
                  }}
                  className="rounded-md border border-outline px-3 py-2 font-body text-body-sm disabled:bg-surface-subtle"
                >
                  <option value="">— Chọn nhà cung cấp —</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} {s.taxCode ? `(${s.taxCode})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="font-label text-label-md">Loại chi phí</label>
                <select
                  disabled={isLocked}
                  value={expenseCategoryId}
                  onChange={(e) => setExpenseCategoryId(e.target.value)}
                  className="rounded-md border border-outline px-3 py-2 font-body text-body-sm disabled:bg-surface-subtle"
                >
                  <option value="">— Chọn loại chi phí —</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="font-label text-label-md">Ký hiệu hóa đơn</label>
                <input
                  type="text"
                  disabled={isLocked}
                  placeholder="VD: 1C26TAA"
                  value={invoiceSeries}
                  onChange={(e) => setInvoiceSeries(e.target.value)}
                  className="rounded-md border border-outline px-3 py-2 font-body text-body-sm disabled:bg-surface-subtle"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="font-label text-label-md">Số hóa đơn</label>
                <input
                  type="text"
                  disabled={isLocked}
                  placeholder="VD: 0000123"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  className="rounded-md border border-outline px-3 py-2 font-body text-body-sm tabular-nums disabled:bg-surface-subtle"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="font-label text-label-md">Ngày lập hóa đơn</label>
                <input
                  type="date"
                  disabled={isLocked}
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="rounded-md border border-outline px-3 py-2 font-body text-body-sm tabular-nums disabled:bg-surface-subtle"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="font-label text-label-md">Ngày đến hạn</label>
                <input
                  type="date"
                  disabled={isLocked}
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="rounded-md border border-outline px-3 py-2 font-body text-body-sm tabular-nums disabled:bg-surface-subtle"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="font-label text-label-md">MST người bán</label>
                <input
                  type="text"
                  disabled={isLocked}
                  value={sellerTaxCode}
                  onChange={(e) => setSellerTaxCode(e.target.value)}
                  className="rounded-md border border-outline px-3 py-2 font-body text-body-sm tabular-nums disabled:bg-surface-subtle"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="font-label text-label-md">MST người mua</label>
                <input
                  type="text"
                  disabled={isLocked}
                  value={buyerTaxCode}
                  onChange={(e) => setBuyerTaxCode(e.target.value)}
                  className="rounded-md border border-outline px-3 py-2 font-body text-body-sm tabular-nums disabled:bg-surface-subtle"
                />
              </div>
            </div>
          </Card>

          {/* Line Items */}
          <Card className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-title text-title-md text-on-surface">
                Dòng hàng hóa / dịch vụ ({items.length})
              </h3>
              {!isLocked && (
                <Button variant="secondary" size="sm" icon="add" onClick={addLineItem}>
                  Thêm dòng hàng
                </Button>
              )}
            </div>

            {items.length === 0 ? (
              <p className="font-body text-body-sm text-on-surface-muted py-3">
                Chưa có dòng hàng hóa/dịch vụ nào. Nhấn &ldquo;Thêm dòng hàng&rdquo; để nhập chi
                tiết.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-outline-subtle bg-surface">
                      <th className="py-2 px-2 font-label text-label-md text-on-surface-muted">
                        Tên hàng / dịch vụ
                      </th>
                      <th className="py-2 px-2 font-label text-label-md text-on-surface-muted w-20">
                        SL
                      </th>
                      <th className="py-2 px-2 font-label text-label-md text-on-surface-muted w-28">
                        Đơn giá
                      </th>
                      <th className="py-2 px-2 font-label text-label-md text-on-surface-muted w-32">
                        Thuế suất
                      </th>
                      <th className="py-2 px-2 font-label text-label-md text-on-surface-muted text-right">
                        Thành tiền
                      </th>
                      {!isLocked && <th className="py-2 px-1 w-8" />}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-subtle">
                    {items.map((line, idx) => (
                      <tr key={line.id ?? idx}>
                        <td className="py-2 px-2">
                          <input
                            type="text"
                            disabled={isLocked}
                            placeholder="Nhập tên hàng/dịch vụ"
                            value={line.itemName}
                            onChange={(e) => updateLine(idx, { itemName: e.target.value })}
                            className="w-full rounded-md border border-outline px-2 py-1 font-body text-body-sm disabled:bg-surface-subtle"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            disabled={isLocked}
                            value={line.quantity ?? ''}
                            onChange={(e) =>
                              updateLine(idx, {
                                quantity: e.target.value ? Number(e.target.value) : null,
                              })
                            }
                            className="w-full rounded-md border border-outline px-2 py-1 font-body text-body-sm tabular-nums disabled:bg-surface-subtle"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            disabled={isLocked}
                            value={line.unitPrice ?? ''}
                            onChange={(e) =>
                              updateLine(idx, {
                                unitPrice: e.target.value ? Number(e.target.value) : null,
                              })
                            }
                            className="w-full rounded-md border border-outline px-2 py-1 font-body text-body-sm tabular-nums disabled:bg-surface-subtle"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <select
                            disabled={isLocked}
                            value={line.taxRateCode}
                            onChange={(e) => updateLine(idx, { taxRateCode: e.target.value })}
                            className="w-full rounded-md border border-outline px-2 py-1 font-body text-[12px] disabled:bg-surface-subtle"
                          >
                            {taxRates.map((t) => (
                              <option key={t.code} value={t.code}>
                                {t.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 px-2 text-right font-label text-label-md tabular-nums whitespace-nowrap">
                          {line.lineTotal !== undefined ? formatVnd(line.lineTotal) : 'Tự tính'}
                        </td>
                        {!isLocked && (
                          <td className="py-2 px-1 text-right">
                            <button
                              type="button"
                              onClick={() => removeLine(idx)}
                              aria-label="Xóa dòng"
                              className="text-error hover:opacity-80"
                            >
                              <Icon name="delete" className="text-[18px]" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Totals Summary */}
            <div className="pt-3 border-t border-outline-subtle flex flex-col gap-1 items-end tabular-nums">
              <div className="flex justify-between w-full max-w-xs font-body text-body-sm">
                <span className="text-on-surface-muted">Tiền trước thuế:</span>
                <span>{formatVnd(invoice.subtotal)}</span>
              </div>
              <div className="flex justify-between w-full max-w-xs font-body text-body-sm">
                <span className="text-on-surface-muted">Tiền thuế GTGT (VAT):</span>
                <span>{formatVnd(invoice.vatAmount)}</span>
              </div>
              <div className="flex justify-between w-full max-w-xs font-title text-title-md pt-1 border-t border-outline-subtle">
                <span>Tổng thanh toán:</span>
                <span className="text-primary">{formatVnd(invoice.totalAmount)}</span>
              </div>
            </div>
          </Card>

          {!isLocked && (
            <div className="flex flex-wrap items-center justify-end gap-3">
              <Button variant="secondary" icon="save" loading={saving} onClick={handleSave}>
                Lưu & Tính lại thuế
              </Button>
              {invoice.processingStatus !== 'VERIFIED' && (
                <Button icon="verified" onClick={() => setVerifyModalOpen(true)}>
                  Xác nhận dữ liệu (VERIFIED)
                </Button>
              )}
              {invoice.processingStatus === 'VERIFIED' &&
                (invoice.approvalStatus === 'NOT_SUBMITTED' ||
                  invoice.approvalStatus === 'REVISION_REQUESTED') && (
                  <Button icon="send" onClick={() => setSubmitModalOpen(true)}>
                    Trình duyệt hóa đơn
                  </Button>
                )}
            </div>
          )}

          <AiAndReconciliationPanel
            invoice={invoice}
            isAccountant={isAccountant}
            isLocked={isLocked}
            onInvoiceUpdated={hydrateForm}
            onReloadInvoice={loadData}
          />
        </div>
      </div>

      {/* Revisions Modal */}
      <Modal
        open={revisionsOpen}
        onClose={() => setRevisionsOpen(false)}
        title={`Lịch sử phiên bản hóa đơn (${revisions.length})`}
        size="lg"
      >
        {revisions.length === 0 ? (
          <p className="font-body text-body-sm text-on-surface-muted">
            Chưa có ảnh chụp phiên bản nào (phiên bản được tạo khi Xác nhận VERIFIED hoặc Hủy VOIDED).
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {revisions.map((r) => (
              <div key={r.id} className="rounded-lg border border-outline-subtle p-3.5 bg-surface">
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge label={`v${r.revisionNo} · ${r.triggerEvent}`} tone="primary" />
                  <span className="font-body text-[12px] text-on-surface-muted tabular-nums">
                    {r.createdByName} · {r.createdAt}
                  </span>
                </div>
                {r.reason && (
                  <p className="font-body text-body-sm text-on-surface mt-1.5">{r.reason}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={verifyModalOpen}
        onClose={() => setVerifyModalOpen(false)}
        onConfirm={handleConfirmVerify}
        title="Xác nhận dữ liệu hóa đơn (VERIFIED)"
        description="Hệ thống sẽ kiểm tra đủ trường bắt buộc, chụp ảnh phiên bản vào lịch sử và chuyển trạng thái xử lý sang VERIFIED (không tự phê duyệt)."
        confirmLabel="Xác nhận dữ liệu"
      />

      <ConfirmDialog
        open={submitModalOpen}
        onClose={() => setSubmitModalOpen(false)}
        onConfirm={handleConfirmSubmit}
        title="Trình duyệt hóa đơn lên Quản lý"
        description="Hệ thống sẽ kiểm tra lại đối soát 3 lớp (không còn HARD_BLOCK và SOFT_OVERRIDE chưa giải trình) trước khi chuyển trạng thái sang PENDING_APPROVAL."
        confirmLabel="Xác nhận trình duyệt"
      />

      <ConfirmDialog
        open={voidModalOpen}
        onClose={() => setVoidModalOpen(false)}
        onConfirm={handleConfirmVoid}
        title="Xác nhận hủy hóa đơn (VOID)"
        description="Hóa đơn sẽ chuyển sang trạng thái Đã hủy (không xóa cứng) và lưu vết kiểm toán bất biến."
        confirmLabel="Xác nhận hủy"
        variant="danger"
        requireReason
      />
    </div>
  );
}
