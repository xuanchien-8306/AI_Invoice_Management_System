import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppStore } from '../../../services/mock/mockStore';
import { formatDate, formatVnd } from '../../../utils/format';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { ApprovalStatusBadge, StatusBadge } from '../../../components/ui/Badge';
import { EmptyState } from '../../../components/ui/States';

export function ApprovalsListPage() {
  const navigate = useNavigate();
  const { invoices } = useAppStore();
  const [tab, setTab] = useState<'PENDING' | 'HISTORY'>('PENDING');

  const pending = invoices.filter((i) => i.approvalStatus === 'PENDING_APPROVAL');
  const history = invoices.filter(
    (i) =>
      i.approvalStatus === 'APPROVED' ||
      i.approvalStatus === 'REJECTED' ||
      i.approvalStatus === 'REVISION_REQUESTED'
  );
  const rows = tab === 'PENDING' ? pending : history;
  const pendingTotal = pending.reduce((sum, i) => sum + i.totalAmount, 0);

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-md text-on-surface">
            {pending.length} hóa đơn đang chờ phê duyệt
          </h2>
          <p className="font-body text-body-sm text-on-surface-muted">
            Tuân thủ nguyên tắc phân tách nhiệm vụ (SoD): Người tạo hoặc trình duyệt không được tự
            phê duyệt hóa đơn của mình.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-lg bg-surface-card border border-outline-subtle p-1">
          <button
            type="button"
            onClick={() => setTab('PENDING')}
            className={`px-3 py-1.5 rounded-md font-label text-label-md transition-colors ${
              tab === 'PENDING'
                ? 'bg-primary-soft text-on-primary-soft'
                : 'text-on-surface-muted hover:text-on-surface'
            }`}
          >
            Chờ phê duyệt ({pending.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('HISTORY')}
            className={`px-3 py-1.5 rounded-md font-label text-label-md transition-colors ${
              tab === 'HISTORY'
                ? 'bg-primary-soft text-on-primary-soft'
                : 'text-on-surface-muted hover:text-on-surface'
            }`}
          >
            Đã xử lý ({history.length})
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-muted">Hóa đơn chờ duyệt</span>
          <span className="font-headline text-headline-lg text-warning tabular-nums">
            {pending.length}
          </span>
        </Card>
        <Card className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-muted">
            Tổng giá trị chờ duyệt
          </span>
          <span className="font-headline text-headline-lg text-primary tabular-nums">
            {formatVnd(pendingTotal)}
          </span>
        </Card>
        <Card className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-muted">
            Có cảnh báo / giải trình
          </span>
          <span className="font-headline text-headline-lg text-on-surface tabular-nums">
            {pending.filter((i) => i.alerts.length > 0).length} hóa đơn
          </span>
        </Card>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon="fact_check"
          title="Không có hóa đơn chờ phê duyệt"
          description="Tất cả hóa đơn đã trình duyệt đều đã được xử lý."
          action={
            <Button variant="secondary" onClick={() => navigate('/invoices')}>
              Xem danh sách hóa đơn
            </Button>
          }
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-subtle bg-surface">
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Mã hóa đơn
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Nhà cung cấp
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Người trình duyệt
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">
                    Tổng tiền
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Cảnh báo / Giải trình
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
                {rows.map((inv) => (
                  <tr key={inv.id} className="hover:bg-surface">
                    <td className="py-3 px-3 whitespace-nowrap">
                      <Link
                        to={`/approvals/${inv.id}`}
                        className="font-label text-label-lg text-primary hover:underline tabular-nums block"
                      >
                        {inv.code}
                      </Link>
                      <span className="font-body text-[12px] text-on-surface-muted tabular-nums">
                        Hạn TT: {formatDate(inv.dueDate)}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-label text-label-md text-on-surface">{inv.supplierName}</p>
                      <p className="font-body text-[12px] text-on-surface-muted">
                        {inv.expenseCategory}
                      </p>
                    </td>
                    <td className="py-3 px-3 font-body text-body-sm">
                      {inv.submittedBy || inv.createdBy}
                    </td>
                    <td className="py-3 px-3 text-right font-label text-label-lg tabular-nums whitespace-nowrap">
                      {formatVnd(inv.totalAmount)}
                    </td>
                    <td className="py-3 px-3">
                      {inv.alerts.length > 0 ? (
                        <StatusBadge
                          label={`${inv.alerts.length} lưu ý cần xem`}
                          tone="warning"
                          icon="warning"
                        />
                      ) : (
                        <StatusBadge label="Không có ngoại lệ" tone="success" icon="check_circle" />
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <ApprovalStatusBadge status={inv.approvalStatus} />
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <Button size="sm" onClick={() => navigate(`/approvals/${inv.id}`)}>
                        {inv.approvalStatus === 'PENDING_APPROVAL' ? 'Xem & Duyệt' : 'Xem chi tiết'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
