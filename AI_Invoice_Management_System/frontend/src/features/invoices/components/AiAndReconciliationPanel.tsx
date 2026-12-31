import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../../../services/api/apiClient';
import type { InvoiceDetailDto } from '../../../services/api/invoiceApi';
import {
  aiReconciliationApi,
  mapExtractedItemsToInvoiceItems,
  MOCK_AI_SCENARIOS,
  type AiExtractionDto,
  type InvoiceReconciliationDto,
  type ReconciliationAlertDto,
} from '../../../services/api/aiReconciliationApi';
import { formatVnd } from '../../../utils/format';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { StatusBadge } from '../../../components/ui/Badge';
import { ConfirmDialog } from '../../../components/ui/Modal';
import { useToast } from '../../../components/ui/Toast';

interface AiAndReconciliationPanelProps {
  invoice: InvoiceDetailDto;
  isAccountant: boolean;
  isLocked: boolean;
  onInvoiceUpdated: (updated: InvoiceDetailDto) => void;
  onReloadInvoice: () => Promise<void>;
}

export function AiAndReconciliationPanel({
  invoice,
  isAccountant,
  isLocked,
  onInvoiceUpdated,
  onReloadInvoice,
}: AiAndReconciliationPanelProps) {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [extraction, setExtraction] = useState<AiExtractionDto | null>(null);
  const [reconciliation, setReconciliation] = useState<InvoiceReconciliationDto | null>(null);
  const [scenario, setScenario] = useState('COMPLETE_VALID');
  const [extracting, setExtracting] = useState(false);
  const [applying, setApplying] = useState(false);
  const [rerunning, setRerunning] = useState(false);
  const [applyConfirmOpen, setApplyConfirmOpen] = useState(false);
  const [overrideTarget, setOverrideTarget] = useState<ReconciliationAlertDto | null>(null);

  const loadPanels = useCallback(async () => {
    try {
      const rec = await aiReconciliationApi.getInvoiceReconciliation(invoice.id);
      setReconciliation(rec);
    } catch {
      setReconciliation(null);
    }
    try {
      const ai = await aiReconciliationApi.getLatestExtraction(invoice.id);
      setExtraction(ai);
    } catch {
      setExtraction(null);
    }
  }, [invoice.id]);

  useEffect(() => {
    loadPanels();
  }, [loadPanels, invoice.version]);

  const handleTriggerAi = async () => {
    setExtracting(true);
    try {
      const res = await aiReconciliationApi.triggerExtraction(invoice.id, { scenario });
      setExtraction(res);
      showToast(
        res.jobStatus === 'SUCCEEDED'
          ? 'Đã trích xuất dữ liệu bằng Mock AI (chưa ghi đè hóa đơn)'
          : `Trích xuất AI thất bại: ${res.errorMessage ?? res.errorCode}`,
        res.jobStatus === 'SUCCEEDED' ? 'success' : 'error',
      );
      await onReloadInvoice();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Không thể chạy trích xuất AI', 'error');
    } finally {
      setExtracting(false);
    }
  };

  const handleConfirmApplyAi = async () => {
    setApplyConfirmOpen(false);
    if (!extraction?.extractedData) return;
    const d = extraction.extractedData;
    const safeDate = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);

    setApplying(true);
    try {
      const updated = await aiReconciliationApi.applyExtraction(invoice.id, {
        confirmApply: true,
        supplierId: invoice.supplierId,
        expenseCategoryId: invoice.expenseCategoryId,
        invoiceSeries: d.invoiceSeries ?? invoice.invoiceSeries ?? undefined,
        invoiceNumber: d.invoiceNumber ?? invoice.invoiceNumber ?? undefined,
        issueDate: safeDate(d.issueDate) ?? invoice.issueDate ?? undefined,
        dueDate: safeDate(d.dueDate) ?? invoice.dueDate ?? undefined,
        sellerNameRaw: d.sellerName ?? invoice.sellerNameRaw ?? undefined,
        sellerTaxCode: d.sellerTaxCode ?? invoice.sellerTaxCode ?? undefined,
        sellerAddressRaw: d.sellerAddress ?? invoice.sellerAddressRaw ?? undefined,
        sellerBankAccountRaw: d.sellerBankAccount ?? invoice.sellerBankAccountRaw ?? undefined,
        buyerNameRaw: d.buyerName ?? invoice.buyerNameRaw ?? undefined,
        buyerTaxCode: d.buyerTaxCode ?? invoice.buyerTaxCode ?? undefined,
        amountInWords: d.amountInWords ?? invoice.amountInWords ?? undefined,
        notes: invoice.notes ?? undefined,
        version: invoice.version,
        items: mapExtractedItemsToInvoiceItems(d.items ?? []).map((it) => ({
          itemName: it.itemName,
          unit: it.unit ?? undefined,
          quantity: it.quantity ?? null,
          unitPrice: it.unitPrice ?? null,
          discountAmount: it.discountAmount ?? 0,
          lineSubtotal: it.lineSubtotal ?? null,
          taxRateCode: it.taxRateCode,
        })),
      });
      onInvoiceUpdated(updated);
      showToast('Đã áp dụng đề xuất AI vào hóa đơn và tự động chạy đối soát 3 lớp', 'success');
      await loadPanels();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Áp dụng dữ liệu AI thất bại', 'error');
    } finally {
      setApplying(false);
    }
  };

  const handleRerunReconciliation = async () => {
    setRerunning(true);
    try {
      const rec = await aiReconciliationApi.runReconciliation(invoice.id);
      setReconciliation(rec);
      showToast(`Đã chạy đối soát 3 lớp (Lần #${rec.runNo})`, 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Không thể chạy đối soát', 'error');
    } finally {
      setRerunning(false);
    }
  };

  const handleAcknowledge = async (alert: ReconciliationAlertDto) => {
    try {
      await aiReconciliationApi.handleAlert(alert.alertId, { action: 'ACKNOWLEDGE' });
      showToast('Đã xác nhận đã đọc cảnh báo', 'success');
      await loadPanels();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Xử lý cảnh báo thất bại', 'error');
    }
  };

  const handleConfirmOverride = async (reason?: string) => {
    if (!overrideTarget) return;
    const target = overrideTarget;
    setOverrideTarget(null);
    try {
      await aiReconciliationApi.handleAlert(target.alertId, {
        action: 'OVERRIDE',
        reason: reason?.trim() || '',
      });
      showToast('Đã ghi nhận giải trình (SOFT_OVERRIDE) cho cảnh báo', 'success');
      await loadPanels();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Không thể giải trình cảnh báo', 'error');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* AI Extraction Card */}
      <Card className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-title text-title-md text-on-surface">Trích xuất AI (Adapter Pattern)</h3>
            {extraction?.simulated && (
              <StatusBadge label="MOCK AI — Giả lập" tone="warning" icon="science" />
            )}
            {extraction?.avgConfidence != null && (
              <StatusBadge
                label={`Tin cậy TB: ${Math.round(extraction.avgConfidence * 100)}%`}
                tone={extraction.avgConfidence >= 0.85 ? 'success' : 'warning'}
              />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isAccountant && !isLocked && (
              <>
                <select
                  value={scenario}
                  onChange={(e) => setScenario(e.target.value)}
                  aria-label="Kịch bản Mock AI"
                  className="h-8 px-2.5 rounded-md bg-surface border border-outline-subtle text-xs text-on-surface"
                >
                  {MOCK_AI_SCENARIOS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <Button size="sm" variant="secondary" icon="auto_awesome" loading={extracting} onClick={handleTriggerAi}>
                  {extraction ? 'Chạy lại AI' : 'Trích xuất AI'}
                </Button>
              </>
            )}
            <Button size="sm" variant="ghost" onClick={() => navigate(`/invoices/${invoice.id}/ai-result`)}>
              Chi tiết AI
            </Button>
          </div>
        </div>

        {extraction ? (
          <div className="flex flex-col gap-2.5 text-body-sm">
            <div className="p-2.5 rounded-md bg-warning-soft/30 border border-warning/40 text-xs text-on-surface">
              {extraction.legalNotice}
            </div>

            {extraction.jobStatus === 'FAILED' ? (
              <div className="p-2.5 rounded-md bg-error-soft/30 border border-error/40 text-xs text-error">
                Lần trích xuất #{extraction.attemptNo} thất bại ({extraction.errorCode}): {extraction.errorMessage}
              </div>
            ) : extraction.extractedData ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                  <div className="p-2 rounded bg-surface border border-outline-subtle">
                    <span className="text-on-surface-muted block">Ký hiệu / Số HĐ</span>
                    <strong>
                      {extraction.extractedData.invoiceSeries ?? '—'} / {extraction.extractedData.invoiceNumber ?? '—'}
                    </strong>
                  </div>
                  <div className="p-2 rounded bg-surface border border-outline-subtle">
                    <span className="text-on-surface-muted block">MST người bán</span>
                    <strong>{extraction.extractedData.sellerTaxCode ?? 'Thiếu (null)'}</strong>
                  </div>
                  <div className="p-2 rounded bg-surface border border-outline-subtle">
                    <span className="text-on-surface-muted block">Tổng tiền AI đề xuất</span>
                    <strong className="text-primary tabular-nums">
                      {extraction.extractedData.totalAmount != null
                        ? formatVnd(extraction.extractedData.totalAmount)
                        : '—'}
                    </strong>
                  </div>
                </div>

                {isAccountant && !isLocked && (
                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      icon="check_circle"
                      loading={applying}
                      onClick={() => setApplyConfirmOpen(true)}
                    >
                      Áp dụng đề xuất AI vào biểu mẫu
                    </Button>
                  </div>
                )}
              </>
            ) : null}
          </div>
        ) : (
          <p className="text-xs text-on-surface-muted">
            Chưa có kết quả trích xuất AI. Nhấn <strong>Trích xuất AI</strong> để hệ thống đề xuất dữ liệu (không tự động ghi đè biểu mẫu).
          </p>
        )}
      </Card>

      {/* 3-Layer Reconciliation Card */}
      <Card className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-title text-title-md text-on-surface">Đối soát 3 lớp</h3>
            {reconciliation && (
              <StatusBadge
                label={reconciliation.canSubmitForApproval ? 'Đủ điều kiện trình duyệt' : 'Đang bị chặn bởi cảnh báo'}
                tone={reconciliation.canSubmitForApproval ? 'success' : 'error'}
              />
            )}
          </div>
          <div className="flex items-center gap-2">
            {isAccountant && (
              <Button size="sm" variant="secondary" icon="rule" loading={rerunning} onClick={handleRerunReconciliation}>
                Chạy đối soát lại
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => navigate('/reconciliation')}>
              Tất cả cảnh báo
            </Button>
          </div>
        </div>

        {reconciliation && reconciliation.alerts.length > 0 ? (
          <div className="flex flex-col gap-2">
            {reconciliation.alerts.map((a) => (
              <div
                key={a.alertId}
                className="p-3 rounded-md border border-outline-subtle bg-surface flex flex-col gap-1.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <StatusBadge
                      label={a.severity}
                      tone={a.severity === 'CRITICAL' ? 'error' : a.severity === 'WARNING' ? 'warning' : 'primary'}
                    />
                    <StatusBadge
                      label={a.blockingPolicy}
                      tone={a.blockingPolicy === 'HARD_BLOCK' ? 'error' : a.blockingPolicy === 'SOFT_OVERRIDE' ? 'warning' : 'neutral'}
                    />
                    <StatusBadge
                      label={a.status}
                      tone={a.status === 'RESOLVED' ? 'success' : a.status === 'OPEN' ? 'warning' : 'primary'}
                    />
                    <span className="font-mono text-on-surface-muted">{a.ruleCode}</span>
                  </div>
                  {isAccountant && a.status === 'OPEN' && a.blockingPolicy === 'NON_BLOCKING' && (
                    <Button size="sm" variant="ghost" onClick={() => handleAcknowledge(a)}>
                      Xác nhận đã đọc
                    </Button>
                  )}
                  {isAccountant && a.status === 'OPEN' && a.blockingPolicy === 'SOFT_OVERRIDE' && (
                    <Button size="sm" variant="secondary" onClick={() => setOverrideTarget(a)}>
                      Giải trình (Override)
                    </Button>
                  )}
                </div>
                <p className="text-body-sm text-on-surface">{a.message}</p>
                {a.overrideReason && (
                  <p className="text-xs text-on-surface-muted">
                    <strong>Giải trình ({a.handledByName ?? 'Kế toán'}):</strong> {a.overrideReason}
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-on-surface-muted">
            Chưa có cảnh báo đối soát nào. Nhấn <strong>Chạy đối soát lại</strong> để kiểm tra trùng lặp, công thức thuế và hồ sơ NCC.
          </p>
        )}

        <p className="text-[11px] text-on-surface-muted border-t border-outline-subtle pt-2">
          {reconciliation?.legalLayerNotice ??
            'Lớp 3 (Xác minh pháp lý): Tính hợp pháp hóa đơn trên Cổng Tổng cục Thuế và chữ ký số thuộc trách nhiệm kiểm tra của Kế toán & Quản lý.'}
        </p>
      </Card>

      <ConfirmDialog
        open={applyConfirmOpen}
        onClose={() => setApplyConfirmOpen(false)}
        onConfirm={handleConfirmApplyAi}
        title="Xác nhận áp dụng dữ liệu AI vào hóa đơn"
        description="Hệ thống sẽ điền dữ liệu AI đề xuất vào hóa đơn nháp, ghi nhận đánh giá độ chính xác từng trường và tự động chạy đối soát 3 lớp (không tự động xác nhận VERIFIED hoặc phê duyệt)."
        confirmLabel="Xác nhận áp dụng"
      />

      <ConfirmDialog
        open={overrideTarget !== null}
        onClose={() => setOverrideTarget(null)}
        onConfirm={handleConfirmOverride}
        title={`Giải trình cảnh báo ${overrideTarget?.ruleCode ?? ''}`}
        description="Nhập lý do giải trình tối thiểu 10 ký tự để bỏ qua cảnh báo SOFT_OVERRIDE này. Lý do sẽ được lưu vào lịch sử kiểm toán cho Quản lý xem xét."
        confirmLabel="Xác nhận giải trình"
        requireReason
      />
    </div>
  );
}
