import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/context/AuthContext';
import { ApiError } from '../../../services/api/apiClient';
import {
  reportingApi,
  type DashboardSummaryDto,
} from '../../../services/api/reportingAuditNotificationApi';
import { formatNumber, formatVnd } from '../../../utils/format';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { Icon } from '../../../components/ui/Icon';
import { StatusBadge } from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';

export function DashboardPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [summary, setSummary] = useState<DashboardSummaryDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await reportingApi.getDashboardSummary(fromDate || undefined, toDate || undefined);
      setSummary(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không tải được số liệu tổng quan.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, fromDate, toDate]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (!isAuthenticated) {
    return (
      <EmptyState
        icon="lock"
        title="Vui lòng đăng nhập"
        description="Đăng nhập để xem bảng điều khiển tổng quan theo đúng vai trò của bạn."
        action={<Button onClick={() => navigate('/login')}>Đăng nhập</Button>}
      />
    );
  }

  if (loading) return <LoadingState message="Đang tổng hợp số liệu thực tế từ hệ thống..." />;
  if (error || !summary) {
    return <ErrorState description={error || 'Không có dữ liệu tổng quan.'} onRetry={loadDashboard} />;
  }

  const maxMonthAmount = Math.max(
    ...summary.monthlySeries.map((m) => m.totalAmount),
    1,
  );

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <h2 className="font-headline text-headline-md text-on-surface">
              {summary.roleScope === 'SYSTEM'
                ? 'Bảng điều khiển Quản trị & Giám sát AI'
                : 'Tổng quan hóa đơn & công nợ phải trả'}
            </h2>
            <StatusBadge
              label={summary.roleScope === 'SYSTEM' ? 'Phạm vi Hệ thống' : 'Dữ liệu thực tế'}
              tone="primary"
            />
          </div>
          <p className="font-body text-body-sm text-on-surface-muted">
            Số liệu truy vấn trực tiếp từ PostgreSQL (loại trừ hóa đơn đã hủy VOIDED, không cộng trùng đợt thanh toán).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {summary.roleScope === 'FINANCIAL' && (
            <>
              <input
                type="date"
                aria-label="Từ ngày"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-9 px-2.5 rounded-md bg-surface-card border border-outline-subtle text-body-sm"
              />
              <input
                type="date"
                aria-label="Đến ngày"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-9 px-2.5 rounded-md bg-surface-card border border-outline-subtle text-body-sm"
              />
              {(fromDate || toDate) && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setFromDate('');
                    setToDate('');
                  }}
                >
                  Xóa lọc
                </Button>
              )}
            </>
          )}
          {user?.role === 'ACCOUNTANT' && (
            <Button icon="upload_file" onClick={() => navigate('/invoices/upload')}>
              Tải hóa đơn lên
            </Button>
          )}
        </div>
      </section>

      {summary.roleScope === 'SYSTEM' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-muted">Người dùng hoạt động</span>
            <span className="font-headline text-headline-lg text-primary tabular-nums">
              {summary.systemMetrics.activeUsers} / {summary.systemMetrics.totalUsers}
            </span>
          </Card>
          <Card className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-muted">Nhà cung cấp & Hóa đơn</span>
            <span className="font-headline text-headline-lg text-on-surface tabular-nums">
              {summary.systemMetrics.totalSuppliers} NCC · {summary.totalInvoices} HĐ
            </span>
          </Card>
          <Card className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-muted">Lượt trích xuất AI tháng này</span>
            <span className="font-headline text-headline-lg text-on-surface tabular-nums">
              {summary.systemMetrics.aiCallsThisMonth} lượt ({summary.systemMetrics.aiFailedCallsThisMonth} lỗi)
            </span>
          </Card>
          <Card className="flex flex-col gap-1 md:col-span-3">
            <span className="font-label text-label-md text-on-surface-muted">Cảnh báo đối soát đang mở</span>
            <div className="flex items-center justify-between">
              <span className="font-headline text-headline-lg text-warning tabular-nums">
                {summary.openAlertsCount} cảnh báo ({summary.criticalAlertsCount} nghiêm trọng)
              </span>
              <Button variant="secondary" onClick={() => navigate('/audit')}>
                Xem Nhật ký kiểm toán
              </Button>
            </div>
          </Card>
        </div>
      ) : (
        <>
          {/* Financial KPI Grid */}
          <section className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div onClick={() => navigate('/invoices')} className="cursor-pointer">
              <Card className="flex flex-col gap-1 h-full hover:border-primary/40 transition-colors">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-md text-on-surface-muted">Tổng hóa đơn</span>
                  <Icon name="receipt_long" className="text-primary" />
                </div>
                <span className="font-headline text-headline-lg tabular-nums">
                  {formatNumber(summary.totalInvoices)}
                </span>
                <span className="text-xs text-on-surface-muted tabular-nums">
                  Tổng giá trị: {formatVnd(summary.totalInvoiceAmount)}
                </span>
              </Card>
            </div>

            <div onClick={() => navigate('/approvals')} className="cursor-pointer">
              <Card className="flex flex-col gap-1 h-full hover:border-primary/40 transition-colors">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-md text-on-surface-muted">Chờ xử lý / Chờ duyệt</span>
                  <Icon name="fact_check" className="text-warning" />
                </div>
                <span className="font-headline text-headline-lg tabular-nums">
                  {summary.needsReviewCount} / {summary.pendingApprovalCount}
                </span>
                <span className="text-xs text-on-surface-muted">
                  Đã duyệt: {summary.approvedCount} hóa đơn
                </span>
              </Card>
            </div>

            <div onClick={() => navigate('/payments')} className="cursor-pointer">
              <Card className="flex flex-col gap-1 h-full hover:border-primary/40 transition-colors">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-md text-on-surface-muted">Đã thanh toán / Còn nợ</span>
                  <Icon name="payments" className="text-success" />
                </div>
                <span className="font-headline text-headline-lg text-success tabular-nums">
                  {formatVnd(summary.totalPaidAmount)}
                </span>
                <span className="text-xs text-primary tabular-nums">
                  Còn phải trả: {formatVnd(summary.totalUnpaidAmount)}
                </span>
              </Card>
            </div>

            <div onClick={() => navigate('/reconciliation')} className="cursor-pointer">
              <Card className="flex flex-col gap-1 h-full hover:border-primary/40 transition-colors">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-md text-on-surface-muted">Quá hạn & Cảnh báo</span>
                  <Icon name="warning" className="text-error" />
                </div>
                <span className="font-headline text-headline-lg text-error tabular-nums">
                  {summary.overdueCount} HĐ quá hạn
                </span>
                <span className="text-xs text-on-surface-muted tabular-nums">
                  {formatVnd(summary.overdueAmount)} · {summary.openAlertsCount} cảnh báo mở
                </span>
              </Card>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Monthly Invoice Value Chart */}
            <Card className="lg:col-span-2 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h3 className="font-title text-title-md text-on-surface">
                  Giá trị hóa đơn & Thanh toán theo tháng (VND)
                </h3>
                <Button size="sm" variant="ghost" onClick={() => navigate('/reports')}>
                  Xem báo cáo chi tiết
                </Button>
              </div>
              {summary.monthlySeries.length === 0 ? (
                <p className="text-body-sm text-on-surface-muted">Chưa có dữ liệu hóa đơn trong kỳ đã chọn.</p>
              ) : (
                <div className="flex flex-col gap-3">
                  {summary.monthlySeries.map((m) => {
                    const pct = Math.max(4, Math.round((m.totalAmount / maxMonthAmount) * 100));
                    const paidPct = m.totalAmount > 0 ? Math.round((m.paidAmount / m.totalAmount) * 100) : 0;
                    return (
                      <div key={m.month} className="flex flex-col gap-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-label text-on-surface">{m.month} ({m.invoiceCount} HĐ)</span>
                          <span className="tabular-nums text-on-surface-muted">
                            Tổng: <strong className="text-on-surface">{formatVnd(m.totalAmount)}</strong> · Đã trả: {formatVnd(m.paidAmount)} ({paidPct}%)
                          </span>
                        </div>
                        <div className="h-3 rounded-full bg-surface-subtle overflow-hidden">
                          <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            {/* Top Suppliers */}
            <Card className="flex flex-col gap-3">
              <h3 className="font-title text-title-md text-on-surface">Top nhà cung cấp</h3>
              {summary.topSuppliers.length === 0 ? (
                <p className="text-body-sm text-on-surface-muted">Chưa có dữ liệu nhà cung cấp.</p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {summary.topSuppliers.map((s) => (
                    <div
                      key={s.supplierId}
                      onClick={() => navigate(`/suppliers/${s.supplierId}`)}
                      className="p-2.5 rounded-md bg-surface border border-outline-subtle cursor-pointer hover:border-primary/40"
                    >
                      <div className="flex justify-between items-center text-body-sm">
                        <strong className="truncate pr-2">{s.supplierName}</strong>
                        <span className="text-xs text-on-surface-muted shrink-0">{s.invoiceCount} HĐ</span>
                      </div>
                      <div className="flex justify-between text-xs mt-1 tabular-nums">
                        <span className="text-on-surface-muted">Tổng: {formatVnd(s.totalAmount)}</span>
                        <span className="text-primary">Nợ: {formatVnd(s.remainingAmount)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
