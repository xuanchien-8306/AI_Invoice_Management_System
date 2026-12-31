import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/context/AuthContext';
import { ApiError } from '../../../services/api/apiClient';
import { invoiceApi, type InvoiceSummaryDto } from '../../../services/api/invoiceApi';
import { formatDate, formatVnd } from '../../../utils/format';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { ApprovalStatusBadge, PaymentStatusBadge } from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';

export function ApprovalsListPage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [tab, setTab] = useState<'PENDING' | 'HISTORY'>('PENDING');

  const [pending, setPending] = useState<InvoiceSummaryDto[]>([]);
  const [history, setHistory] = useState<InvoiceSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [pendingRes, approvedRes, revRes, rejectedRes] = await Promise.all([
        invoiceApi.listInvoices({ approvalStatus: 'PENDING_APPROVAL', page: 0, size: 50 }),
        invoiceApi.listInvoices({ approvalStatus: 'APPROVED', page: 0, size: 50 }),
        invoiceApi.listInvoices({ approvalStatus: 'REVISION_REQUESTED', page: 0, size: 50 }),
        invoiceApi.listInvoices({ approvalStatus: 'REJECTED', page: 0, size: 50 }),
      ]);
      setPending(pendingRes.items);
      setHistory([...approvedRes.items, ...revRes.items, ...rejectedRes.items]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không tải được danh sách phê duyệt.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!isAuthenticated) {
    return (
      <EmptyState
        icon="lock"
        title="Vui lòng đăng nhập"
        description="Đăng nhập bằng tài khoản Kế toán hoặc Quản lý để xem danh sách phê duyệt."
        action={<Button onClick={() => navigate('/login')}>Đăng nhập</Button>}
      />
    );
  }

  if (loading) return <LoadingState message="Đang tải danh sách phê duyệt..." />;
  if (error) return <ErrorState description={error} onRetry={loadData} />;

  const rows = tab === 'PENDING' ? pending : history;
  const pendingTotal = pending.reduce((sum, i) => sum + (i.totalAmount ?? 0), 0);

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
          <span className="font-label text-label-md text-on-surface-muted">Hóa đơn đã xử lý</span>
          <span className="font-headline text-headline-lg text-on-surface tabular-nums">
            {history.length}
          </span>
        </Card>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon="fact_check"
          title={tab === 'PENDING' ? 'Không có hóa đơn chờ phê duyệt' : 'Chưa có lịch sử phê duyệt'}
          description={
            tab === 'PENDING'
              ? 'Tất cả hóa đơn đã được xử lý hoặc chưa có hóa đơn mới được trình duyệt.'
              : 'Các hóa đơn đã phê duyệt, yêu cầu chỉnh sửa hoặc từ chối sẽ hiển thị tại đây.'
          }
        />
      ) : (
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-subtle bg-surface">
                  <th className="py-3 px-4 font-label text-label-md text-on-surface-muted">Số hóa đơn</th>
                  <th className="py-3 px-4 font-label text-label-md text-on-surface-muted">Nhà cung cấp</th>
                  <th className="py-3 px-4 font-label text-label-md text-on-surface-muted">Ngày lập / Hạn TT</th>
                  <th className="py-3 px-4 font-label text-label-md text-on-surface-muted text-right">Tổng tiền</th>
                  <th className="py-3 px-4 font-label text-label-md text-on-surface-muted">Trạng thái</th>
                  <th className="py-3 px-4 font-label text-label-md text-on-surface-muted text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-subtle">
                {rows.map((inv) => (
                  <tr key={inv.id} className="hover:bg-surface">
                    <td className="py-3 px-4">
                      <Link
                        to={`/approvals/${inv.id}`}
                        className="font-label text-label-lg text-primary hover:underline"
                      >
                        {inv.invoiceSeries ? `${inv.invoiceSeries} / ${inv.invoiceNumber ?? '—'}` : `#${inv.id.slice(0, 8)}`}
                      </Link>
                    </td>
                    <td className="py-3 px-4 text-body-sm text-on-surface">
                      <div>{inv.supplierName ?? '—'}</div>
                      <div className="text-xs text-on-surface-muted">{inv.sellerTaxCode ?? ''}</div>
                    </td>
                    <td className="py-3 px-4 text-body-sm text-on-surface-muted tabular-nums">
                      <div>{inv.issueDate ? formatDate(inv.issueDate) : '—'}</div>
                      <div className="text-xs">Hạn: {inv.dueDate ? formatDate(inv.dueDate) : '—'}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-label text-label-lg text-on-surface tabular-nums">
                      {formatVnd(inv.totalAmount)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        <ApprovalStatusBadge status={inv.approvalStatus} />
                        <PaymentStatusBadge status={inv.paymentStatus} />
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Button size="sm" onClick={() => navigate(`/approvals/${inv.id}`)}>
                        {inv.approvalStatus === 'PENDING_APPROVAL' ? 'Xem & Duyệt' : 'Chi tiết'}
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
