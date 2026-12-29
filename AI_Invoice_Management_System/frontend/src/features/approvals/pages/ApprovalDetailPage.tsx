import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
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

export function ApprovalDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { invoices, currentUser, decideApproval, revokeApproval } = useAppStore();
  const { showToast } = useToast();

  const invoice = invoices.find((i) => i.id === id) ?? invoices[0];

  const [dialogType, setDialogType] = useState<
    null | 'APPROVE' | 'REVISION_REQUESTED' | 'REJECTED' | 'REVOKE'
  >(null);

  if (!invoice) {
    return (
      <EmptyState
        title="Không tìm thấy hóa đơn"
        description="Hóa đơn không tồn tại trong hàng chờ phê duyệt."
        action={<Button onClick={() => navigate('/approvals')}>Quay lại hàng chờ</Button>}
      />
    );
  }

  const isSelfSubmitted =
    invoice.createdBy === currentUser.name || invoice.submittedBy === currentUser.name;

  const handleConfirmDecision = (reason?: string) => {
    if (!dialogType) return;
    const res =
      dialogType === 'REVOKE'
        ? revokeApproval(invoice.id, reason || '')
        : decideApproval(
            invoice.id,
            dialogType === 'APPROVE' ? 'APPROVED' : dialogType,
            reason
          );
    setDialogType(null);
    if (!res.ok) {
      showToast('Thao tác bị từ chối', 'error', res.error);
      return;
    }
    const msgMap = {
      APPROVE: 'Đã phê duyệt hóa đơn và khóa dữ liệu tài chính',
      REVISION_REQUESTED: 'Đã gửi yêu cầu bổ sung về cho Kế toán',
      REJECTED: 'Đã từ chối hóa đơn và ghi Nhật ký kiểm toán',
      REVOKE: 'Đã hủy phê duyệt và mở lại hồ sơ để Kế toán chỉnh sửa',
    };
    showToast(msgMap[dialogType], dialogType === 'APPROVE' ? 'success' : 'warning');
  };

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-headline text-headline-md text-on-surface tabular-nums">
              Hóa đơn {invoice.code} · Số {invoice.invoiceNumber}
            </h2>
            <ProcessingStatusBadge status={invoice.processingStatus} />
            <ApprovalStatusBadge status={invoice.approvalStatus} />
            <PaymentStatusBadge status={invoice.paymentStatus} isOverdue={invoice.isOverdue} />
          </div>
          <p className="font-body text-body-sm text-on-surface-muted">
            Người tạo: <strong>{invoice.createdBy}</strong> · Người trình duyệt:{' '}
            <strong>{invoice.submittedBy || invoice.createdBy}</strong> · Người duyệt hiện tại:{' '}
            <strong>{currentUser.name}</strong>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon="splitscreen"
            onClick={() => navigate(`/invoices/${invoice.id}`)}
          >
            Xem bản gốc & Rà soát
          </Button>
          <Button variant="secondary" size="sm" icon="arrow_back" onClick={() => navigate('/approvals')}>
            Hàng chờ duyệt
          </Button>
        </div>
      </section>

      {isSelfSubmitted && (
        <div className="rounded-lg bg-error-container text-on-error-container px-4 py-3 flex items-center gap-2.5 font-label text-label-md">
          <Icon name="gpp_maybe" />
          <span>
            Kiểm soát SoD: Bạn là người tạo/trình duyệt hóa đơn này nên không được phép tự phê duyệt.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 flex flex-col gap-4">
          {/* Summary info */}
          <Card className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <span className="font-label text-label-md text-on-surface-muted">Nhà cung cấp</span>
              <p className="font-title text-title-md text-on-surface mt-0.5">{invoice.supplierName}</p>
              <p className="font-body text-body-sm text-on-surface-muted tabular-nums">
                MST: {invoice.supplierTaxCode}
              </p>
            </div>
            <div>
              <span className="font-label text-label-md text-on-surface-muted">Giá trị hóa đơn</span>
              <p className="font-headline text-headline-lg text-primary tabular-nums mt-0.5">
                {formatVnd(invoice.totalAmount)}
              </p>
              <p className="font-body text-body-sm text-on-surface-muted tabular-nums">
                Trước thuế: {formatVnd(invoice.subtotal)} · VAT: {formatVnd(invoice.vatAmount)}
              </p>
            </div>
            <div>
              <span className="font-label text-label-md text-on-surface-muted">Ngày lập / Hạn thanh toán</span>
              <p className="font-body text-body-md text-on-surface tabular-nums mt-0.5">
                {formatDate(invoice.issueDate)} → {formatDate(invoice.dueDate)}
              </p>
            </div>
            <div>
              <span className="font-label text-label-md text-on-surface-muted">Loại chi phí</span>
              <p className="font-body text-body-md text-on-surface mt-0.5">
                {invoice.expenseCategory}
              </p>
            </div>
          </Card>

          {/* Reconciliation alerts & override explanations */}
          {invoice.alerts.length > 0 && (
            <Card className="flex flex-col gap-3">
              <h3 className="font-title text-title-md text-on-surface">
                Cảnh báo đối soát & Giải trình của Kế toán
              </h3>
              {invoice.alerts.map((al) => (
                <div
                  key={al.id}
                  className="rounded-lg border border-warning/30 bg-warning-container/40 p-3.5 flex flex-col gap-1.5"
                >
                  <div className="flex items-center gap-2">
                    <StatusBadge
                      label={al.severity === 'CRITICAL' ? 'Nghiêm trọng' : 'Cảnh báo'}
                      tone={al.severity === 'CRITICAL' ? 'error' : 'warning'}
                    />
                    <span className="font-label text-label-md text-on-surface">{al.title}</span>
                  </div>
                  <p className="font-body text-body-sm text-on-surface-muted">{al.detail}</p>
                  {al.overrideReason && (
                    <p className="font-body text-body-sm text-on-surface bg-surface-card rounded-md px-3 py-2 border border-outline-subtle mt-1">
                      <strong>Giải trình kế toán:</strong> {al.overrideReason}
                    </p>
                  )}
                </div>
              ))}
            </Card>
          )}

          {/* Line items */}
          <Card className="flex flex-col gap-3">
            <h3 className="font-title text-title-md text-on-surface">Chi tiết hàng hóa / dịch vụ</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-subtle bg-surface">
                    <th className="py-2 px-3 font-label text-label-md text-on-surface-muted">Mô tả</th>
                    <th className="py-2 px-3 font-label text-label-md text-on-surface-muted text-right">
                      Trước thuế
                    </th>
                    <th className="py-2 px-3 font-label text-label-md text-on-surface-muted text-right">
                      VAT
                    </th>
                    <th className="py-2 px-3 font-label text-label-md text-on-surface-muted text-right">
                      Thành tiền
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-subtle">
                  {invoice.lineItems.map((line) => (
                    <tr key={line.id}>
                      <td className="py-2.5 px-3 font-body text-body-sm">{line.description}</td>
                      <td className="py-2.5 px-3 text-right font-body text-body-sm tabular-nums">
                        {formatVnd(line.subtotal)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-body text-body-sm tabular-nums">
                        {formatVnd(line.vatAmount)} ({line.taxRatePercent}%)
                      </td>
                      <td className="py-2.5 px-3 text-right font-label text-label-md tabular-nums">
                        {formatVnd(line.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* Right: Revision Timeline & Decision Box */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          <Card className="flex flex-col gap-3">
            <h3 className="font-title text-title-md text-on-surface">Hành động phê duyệt</h3>
            {invoice.approvalStatus === 'PENDING_APPROVAL' ? (
              <div className="flex flex-col gap-2.5">
                <Button
                  icon="check_circle"
                  disabled={isSelfSubmitted}
                  onClick={() => setDialogType('APPROVE')}
                >
                  Phê duyệt hóa đơn
                </Button>
                <Button
                  variant="secondary"
                  icon="edit_note"
                  disabled={isSelfSubmitted}
                  onClick={() => setDialogType('REVISION_REQUESTED')}
                >
                  Yêu cầu bổ sung / sửa
                </Button>
                <Button
                  variant="danger-soft"
                  icon="cancel"
                  disabled={isSelfSubmitted}
                  onClick={() => setDialogType('REJECTED')}
                >
                  Từ chối hóa đơn
                </Button>
              </div>
            ) : invoice.approvalStatus === 'APPROVED' && invoice.paymentStatus === 'UNPAID' ? (
              <div className="flex flex-col gap-2.5">
                <p className="font-body text-body-sm text-on-surface-muted">
                  Hóa đơn đã được phê duyệt bởi <strong>{invoice.approvedBy}</strong> và chưa phát
                  sinh thanh toán.
                </p>
                <Button
                  variant="danger-soft"
                  icon="undo"
                  onClick={() => setDialogType('REVOKE')}
                >
                  Hủy phê duyệt (Revoke)
                </Button>
                <Button icon="payments" onClick={() => navigate('/payments')}>
                  Đi tới thanh toán
                </Button>
              </div>
            ) : (
              <p className="font-body text-body-sm text-on-surface-muted">
                Hóa đơn hiện không ở trạng thái chờ phê duyệt.
              </p>
            )}
          </Card>

          <Card className="flex flex-col gap-3">
            <h3 className="font-title text-title-md text-on-surface">
              Lịch sử phiên bản ({invoice.revisions.length})
            </h3>
            <ol className="flex flex-col gap-3">
              {invoice.revisions.map((rev) => (
                <li
                  key={rev.version}
                  className="border-l-2 border-primary/40 pl-3 flex flex-col gap-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-md text-on-surface">
                      v{rev.version} · {rev.milestone}
                    </span>
                    <span className="font-body text-[11px] text-on-surface-muted tabular-nums">
                      {rev.timestamp}
                    </span>
                  </div>
                  <span className="font-body text-[12px] text-on-surface-muted">{rev.actor}</span>
                  <p className="font-body text-body-sm text-on-surface">{rev.note}</p>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={dialogType !== null}
        onClose={() => setDialogType(null)}
        onConfirm={handleConfirmDecision}
        title={
          dialogType === 'APPROVE'
            ? 'Xác nhận phê duyệt hóa đơn'
            : dialogType === 'REVISION_REQUESTED'
              ? 'Yêu cầu kế toán bổ sung / chỉnh sửa'
              : dialogType === 'REJECTED'
                ? 'Xác nhận từ chối hóa đơn'
                : 'Xác nhận hủy phê duyệt (Revoke)'
        }
        description={
          dialogType === 'APPROVE'
            ? `Sau khi phê duyệt hóa đơn ${invoice.code} (${formatVnd(invoice.totalAmount)}), toàn bộ dữ liệu tài chính sẽ được khóa cứng và sẵn sàng thanh toán.`
            : `Vui lòng nhập lý do cụ thể cho hóa đơn ${invoice.code}. Thao tác này sẽ được ghi nhận vào Nhật ký kiểm toán bất biến.`
        }
        confirmLabel={
          dialogType === 'APPROVE'
            ? 'Phê duyệt ngay'
            : dialogType === 'REVISION_REQUESTED'
              ? 'Gửi yêu cầu sửa'
              : dialogType === 'REJECTED'
                ? 'Xác nhận từ chối'
                : 'Hủy phê duyệt'
        }
        variant={dialogType === 'APPROVE' ? 'primary' : 'danger'}
        requireReason={dialogType !== 'APPROVE'}
      />
    </div>
  );
}
