import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/context/AuthContext';
import { ApiError } from '../../../services/api/apiClient';
import { invoiceApi, type InvoiceDetailDto } from '../../../services/api/invoiceApi';
import {
  approvalPaymentApi,
  type InvoiceApprovalHistoryDto,
} from '../../../services/api/approvalPaymentApi';
import {
  aiReconciliationApi,
  type InvoiceReconciliationDto,
} from '../../../services/api/aiReconciliationApi';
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
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { useToast } from '../../../components/ui/Toast';

export function ApprovalDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const isManager = user?.role === 'MANAGER';

  const [invoice, setInvoice] = useState<InvoiceDetailDto | null>(null);
  const [history, setHistory] = useState<InvoiceApprovalHistoryDto | null>(null);
  const [reconciliation, setReconciliation] = useState<InvoiceReconciliationDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalAction, setModalAction] = useState<'APPROVE' | 'REVISION' | 'REJECT' | 'REVOKE' | null>(null);

  const loadData = useCallback(async () => {
    if (!id || !isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [inv, hist, rec] = await Promise.all([
        invoiceApi.getInvoice(id),
        approvalPaymentApi.getApprovalHistory(id),
        aiReconciliationApi.getInvoiceReconciliation(id).catch(() => null),
      ]);
      setInvoice(inv);
      setHistory(hist);
      setReconciliation(rec);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không tải được hồ sơ phê duyệt.');
    } finally {
      setLoading(false);
    }
  }, [id, isAuthenticated]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleConfirmAction = async (reason?: string) => {
    if (!id || !modalAction) return;
    const action = modalAction;
    setModalAction(null);
    try {
      if (action === 'APPROVE') {
        await approvalPaymentApi.approveInvoice(id, reason);
        showToast('Đã phê duyệt hóa đơn thành công (dữ liệu tài chính đã được khóa)', 'success');
      } else if (action === 'REVISION') {
        await approvalPaymentApi.requestRevision(id, reason ?? '');
        showToast('Đã gửi yêu cầu chỉnh sửa về Kế toán', 'info');
      } else if (action === 'REJECT') {
        await approvalPaymentApi.rejectInvoice(id, reason ?? '');
        showToast('Đã từ chối hóa đơn', 'warning');
      } else if (action === 'REVOKE') {
        await approvalPaymentApi.revokeApproval(id, reason ?? '');
        showToast('Đã thu hồi phê duyệt hóa đơn (chuyển về REVISION_REQUESTED)', 'warning');
      }
      await loadData();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Thực hiện thao tác phê duyệt thất bại', 'error');
    }
  };

  if (!isAuthenticated) {
    return (
      <EmptyState
        icon="lock"
        title="Vui lòng đăng nhập"
        description="Đăng nhập để xem chi tiết hồ sơ phê duyệt."
        action={<Button onClick={() => navigate('/login')}>Đăng nhập</Button>}
      />
    );
  }

  if (loading) return <LoadingState message="Đang tải hồ sơ phê duyệt..." />;
  if (error || !invoice) {
    return <ErrorState description={error || 'Không tìm thấy hóa đơn.'} onRetry={loadData} />;
  }

  const isSelfActor =
    user?.id === invoice.createdBy || (history?.submittedBy != null && user?.id === history.submittedBy);

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-headline text-headline-md text-on-surface">
              Hồ sơ phê duyệt — {invoice.invoiceSeries ? `${invoice.invoiceSeries} / ${invoice.invoiceNumber ?? '—'}` : `#${invoice.id.slice(0, 8)}`}
            </h2>
            <ProcessingStatusBadge status={invoice.processingStatus} />
            <ApprovalStatusBadge status={invoice.approvalStatus} />
            <PaymentStatusBadge status={invoice.paymentStatus} />
          </div>
          <p className="font-body text-body-sm text-on-surface-muted">
            Nhà cung cấp: <strong>{invoice.supplierName ?? invoice.sellerNameRaw ?? '—'}</strong> (MST: {invoice.sellerTaxCode ?? '—'}) •
            Tổng tiền: <strong className="text-primary tabular-nums">{formatVnd(invoice.totalAmount)}</strong>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" icon="splitscreen" onClick={() => navigate(`/invoices/${invoice.id}`)}>
            Xem chứng từ & chi tiết
          </Button>
          {isManager && invoice.approvalStatus === 'PENDING_APPROVAL' && !isSelfActor && (
            <>
              <Button variant="secondary" onClick={() => setModalAction('REVISION')}>
                Yêu cầu sửa
              </Button>
              <Button variant="danger" onClick={() => setModalAction('REJECT')}>
                Từ chối
              </Button>
              <Button icon="check_circle" onClick={() => setModalAction('APPROVE')}>
                Phê duyệt
              </Button>
            </>
          )}
          {isManager && invoice.approvalStatus === 'APPROVED' && invoice.paymentStatus === 'UNPAID' && (
            <Button variant="danger" icon="undo" onClick={() => setModalAction('REVOKE')}>
              Thu hồi phê duyệt
            </Button>
          )}
        </div>
      </section>

      {isManager && invoice.approvalStatus === 'PENDING_APPROVAL' && isSelfActor && (
        <div className="p-3.5 rounded-lg border border-error bg-error-soft/30 text-body-sm text-on-surface">
          <strong>Kiểm soát phân tách nhiệm vụ (SoD):</strong> Bạn là người tạo hoặc người trình duyệt hóa đơn này nên không được phép tự phê duyệt.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Approval Steps History */}
        <Card className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="font-title text-title-md text-on-surface">
              Lịch sử & Cấp phê duyệt (Lượt #{history?.currentRound ?? 0})
            </h3>
            {history?.currentPendingStepOrder != null && (
              <StatusBadge
                label={`Đang chờ Cấp ${history.currentPendingStepOrder}/${history.totalStepsInCurrentRound}`}
                tone="warning"
              />
            )}
          </div>
          {history && history.steps.length > 0 ? (
            <div className="flex flex-col gap-2.5">
              {history.steps.map((s) => (
                <div key={s.id} className="p-3 rounded-md bg-surface border border-outline-subtle text-body-sm">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <StatusBadge
                        label={`Lượt ${s.submissionRound} · Cấp ${s.stepOrder}`}
                        tone="neutral"
                      />
                      <StatusBadge
                        label={s.decision}
                        tone={
                          s.decision === 'APPROVED'
                            ? 'success'
                            : s.decision === 'PENDING'
                              ? 'warning'
                              : 'error'
                        }
                      />
                    </div>
                    <span className="text-xs text-on-surface-muted tabular-nums">
                      {s.decidedAt ? formatDate(s.decidedAt) : 'Đang chờ'}
                    </span>
                  </div>
                  <div className="text-xs text-on-surface-muted mt-1">
                    Vai trò yêu cầu: <strong>{s.requiredRole}</strong>
                    {s.approverName ? ` • Người xử lý: ${s.approverName}` : ''}
                  </div>
                  {s.reason && (
                    <div className="text-body-sm text-on-surface mt-1.5">
                      <strong>Ghi chú / Lý do:</strong> {s.reason}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-body-sm text-on-surface-muted">Hóa đơn chưa được trình duyệt.</p>
          )}
        </Card>

        {/* Reconciliation Alerts */}
        <Card className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="font-title text-title-md text-on-surface">Kết quả đối soát 3 lớp</h3>
            {reconciliation && (
              <StatusBadge
                label={reconciliation.canSubmitForApproval ? 'Đạt đối soát' : 'Còn cảnh báo chặn'}
                tone={reconciliation.canSubmitForApproval ? 'success' : 'error'}
              />
            )}
          </div>
          {reconciliation && reconciliation.alerts.length > 0 ? (
            <div className="flex flex-col gap-2">
              {reconciliation.alerts.map((a) => (
                <div key={a.alertId} className="p-3 rounded-md bg-surface border border-outline-subtle text-xs">
                  <div className="flex items-center gap-1.5 flex-wrap mb-1">
                    <StatusBadge
                      label={a.severity}
                      tone={a.severity === 'CRITICAL' ? 'error' : a.severity === 'WARNING' ? 'warning' : 'primary'}
                    />
                    <StatusBadge label={a.blockingPolicy} tone={a.blockingPolicy === 'HARD_BLOCK' ? 'error' : 'neutral'} />
                    <StatusBadge label={a.status} tone={a.status === 'RESOLVED' ? 'success' : 'primary'} />
                  </div>
                  <p className="text-body-sm text-on-surface">{a.message}</p>
                  {a.overrideReason && (
                    <p className="text-on-surface-muted mt-1">
                      <strong>Giải trình kế toán:</strong> {a.overrideReason}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-body-sm text-on-surface-muted">Không có cảnh báo đối soát nào.</p>
          )}
        </Card>
      </div>

      <ConfirmDialog
        open={modalAction === 'APPROVE'}
        onClose={() => setModalAction(null)}
        onConfirm={handleConfirmAction}
        title="Xác nhận phê duyệt hóa đơn"
        description="Sau khi phê duyệt hoàn tất, dữ liệu tài chính hóa đơn sẽ bị khóa chỉnh sửa và sẵn sàng ghi nhận thanh toán."
        confirmLabel="Xác nhận phê duyệt"
      />

      <ConfirmDialog
        open={modalAction === 'REVISION'}
        onClose={() => setModalAction(null)}
        onConfirm={handleConfirmAction}
        title="Yêu cầu Kế toán chỉnh sửa"
        description="Nhập lý do yêu cầu chỉnh sửa (tối thiểu 10 ký tự). Hóa đơn sẽ mở khóa về trạng thái REVISION_REQUESTED."
        confirmLabel="Gửi yêu cầu sửa"
        requireReason
      />

      <ConfirmDialog
        open={modalAction === 'REJECT'}
        onClose={() => setModalAction(null)}
        onConfirm={handleConfirmAction}
        title="Từ chối hóa đơn"
        description="Nhập lý do từ chối hóa đơn (tối thiểu 10 ký tự). Thao tác sẽ được ghi vào Nhật ký kiểm toán."
        confirmLabel="Xác nhận từ chối"
        variant="danger"
        requireReason
      />

      <ConfirmDialog
        open={modalAction === 'REVOKE'}
        onClose={() => setModalAction(null)}
        onConfirm={handleConfirmAction}
        title="Thu hồi phê duyệt (Revoke Approval)"
        description="Chỉ áp dụng khi hóa đơn chưa phát sinh thanh toán (UNPAID). Nhập lý do thu hồi (tối thiểu 10 ký tự) để trả hóa đơn về REVISION_REQUESTED."
        confirmLabel="Xác nhận thu hồi"
        variant="danger"
        requireReason
      />
    </div>
  );
}
