import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../auth/context/AuthContext';
import { ApiError } from '../../../services/api/apiClient';
import { invoiceApi, type InvoiceSummaryDto } from '../../../services/api/invoiceApi';
import { formatDate, formatVnd } from '../../../utils/format';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import {
  ApprovalStatusBadge,
  PaymentStatusBadge,
  ProcessingStatusBadge,
  StatusBadge,
} from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { Pagination } from '../../../components/ui/Pagination';
import { Icon } from '../../../components/ui/Icon';
import { useToast } from '../../../components/ui/Toast';

const PAGE_SIZE = 10;

export function InvoicesListPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const isAccountant = user?.role === 'ACCOUNTANT';
  const canView = user?.role === 'ACCOUNTANT' || user?.role === 'MANAGER';

  const [items, setItems] = useState<InvoiceSummaryDto[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);

  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [processingFilter, setProcessingFilter] = useState(searchParams.get('processing') ?? 'ALL');
  const [approvalFilter, setApprovalFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [onlyOverdue, setOnlyOverdue] = useState(searchParams.get('overdue') === 'true');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchInvoices = useCallback(async () => {
    if (!isAuthenticated || !canView) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await invoiceApi.listInvoices({
        q: query.trim() || undefined,
        processingStatus: processingFilter,
        approvalStatus: approvalFilter,
        paymentStatus: paymentFilter,
        onlyOverdue,
        page: page - 1,
        size: PAGE_SIZE,
        sortBy,
        sortDir,
      });
      setItems(res.items);
      setTotalElements(res.totalElements);
      setTotalPages(Math.max(1, res.totalPages));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không thể tải danh sách hóa đơn.');
    } finally {
      setLoading(false);
    }
  }, [
    isAuthenticated,
    canView,
    query,
    processingFilter,
    approvalFilter,
    paymentFilter,
    onlyOverdue,
    page,
    sortBy,
    sortDir,
  ]);

  useEffect(() => {
    const timer = window.setTimeout(fetchInvoices, 200);
    return () => window.clearTimeout(timer);
  }, [fetchInvoices]);

  if (!isAuthenticated) {
    return (
      <EmptyState
        icon="lock"
        title="Vui lòng đăng nhập để quản lý Hóa đơn"
        description="Module Quản lý hóa đơn kết nối trực tiếp Backend PostgreSQL + MinIO."
        action={
          <Button icon="login" onClick={() => navigate('/login', { state: { from: '/invoices' } })}>
            Đăng nhập ngay
          </Button>
        }
      />
    );
  }

  if (!canView) {
    return (
      <EmptyState
        icon="gpp_maybe"
        title="Không có quyền truy cập chứng từ hóa đơn"
        description="Theo ma trận RBAC trong SRS, chỉ vai trò Kế toán viên (ACCOUNTANT) và Quản lý (MANAGER) được xem và xử lý hóa đơn."
      />
    );
  }

  const hasActiveFilters =
    query !== '' ||
    processingFilter !== 'ALL' ||
    approvalFilter !== 'ALL' ||
    paymentFilter !== 'ALL' ||
    onlyOverdue;

  const clearFilters = () => {
    setQuery('');
    setProcessingFilter('ALL');
    setApprovalFilter('ALL');
    setPaymentFilter('ALL');
    setOnlyOverdue(false);
    setPage(1);
    setSearchParams({});
  };

  const handleExportCsv = () => {
    const header =
      'Ký hiệu,Số HĐ,Nhà cung cấp,MST,Ngày lập,Hạn TT,Tổng tiền,Xử lý,Phê duyệt,Thanh toán\n';
    const rows = items
      .map(
        (i) =>
          `${i.invoiceSeries ?? ''},${i.invoiceNumber ?? ''},"${i.supplierName ?? ''}",${i.sellerTaxCode ?? ''},${i.issueDate ?? ''},${i.dueDate ?? ''},${i.totalAmount},${i.processingStatus},${i.approvalStatus},${i.paymentStatus}`
      )
      .join('\n');
    const blob = new Blob(['\uFEFF' + header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'danh_sach_hoa_don_dau_vao.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã xuất danh sách hóa đơn trang hiện tại ra file CSV', 'success');
  };

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-md text-on-surface">
            Quản lý hóa đơn đầu vào
          </h2>
          <p className="font-body text-body-sm text-on-surface-muted">
            Dữ liệu trực tiếp từ PostgreSQL — theo dõi độc lập 3 trục trạng thái: Xử lý, Phê duyệt
            và Thanh toán.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" icon="download" onClick={handleExportCsv}>
            Xuất CSV
          </Button>
          {isAccountant && (
            <Button icon="upload_file" onClick={() => navigate('/invoices/upload')}>
              Tải hóa đơn lên
            </Button>
          )}
        </div>
      </section>

      {/* Filter Bar */}
      <Card className="flex flex-col gap-4">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
          <div className="xl:col-span-2 relative flex items-center bg-surface border border-outline-subtle rounded-md px-3 py-2 focus-within:border-primary">
            <Icon name="search" className="text-on-surface-muted mr-2" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm ký hiệu, số HĐ, tên NCC hoặc MST..."
              className="w-full bg-transparent border-0 p-0 font-body text-body-sm text-on-surface placeholder:text-on-surface-muted focus:ring-0"
            />
          </div>

          <select
            aria-label="Lọc trạng thái xử lý"
            value={processingFilter}
            onChange={(e) => {
              setProcessingFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-outline-subtle bg-surface-card px-3 py-2 font-body text-body-sm"
          >
            <option value="ALL">Xử lý: Tất cả</option>
            <option value="UPLOADED">Mới tải lên</option>
            <option value="NEEDS_REVIEW">Cần rà soát</option>
            <option value="AI_FAILED">Lỗi đọc AI</option>
            <option value="VERIFIED">Đã xác nhận</option>
            <option value="VOIDED">Đã hủy</option>
          </select>

          <select
            aria-label="Lọc trạng thái phê duyệt"
            value={approvalFilter}
            onChange={(e) => {
              setApprovalFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-outline-subtle bg-surface-card px-3 py-2 font-body text-body-sm"
          >
            <option value="ALL">Phê duyệt: Tất cả</option>
            <option value="NOT_SUBMITTED">Chưa trình duyệt</option>
            <option value="PENDING_APPROVAL">Chờ phê duyệt</option>
            <option value="APPROVED">Đã phê duyệt</option>
            <option value="REVISION_REQUESTED">Yêu cầu bổ sung</option>
            <option value="REJECTED">Từ chối</option>
          </select>

          <select
            aria-label="Lọc trạng thái thanh toán"
            value={paymentFilter}
            onChange={(e) => {
              setPaymentFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-outline-subtle bg-surface-card px-3 py-2 font-body text-body-sm"
          >
            <option value="ALL">Thanh toán: Tất cả</option>
            <option value="UNPAID">Chưa thanh toán</option>
            <option value="PARTIALLY_PAID">Thanh toán một phần</option>
            <option value="PAID">Đã thanh toán</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-outline-subtle">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 font-label text-label-md text-on-surface cursor-pointer">
              <input
                type="checkbox"
                checked={onlyOverdue}
                onChange={(e) => {
                  setOnlyOverdue(e.target.checked);
                  setPage(1);
                }}
                className="rounded border-outline text-primary focus:ring-primary"
              />
              <span>Chỉ xem hóa đơn quá hạn</span>
            </label>

            <div className="flex items-center gap-2">
              <span className="font-label text-label-md text-on-surface-muted">Sắp xếp:</span>
              <select
                aria-label="Sắp xếp hóa đơn"
                value={`${sortBy}:${sortDir}`}
                onChange={(e) => {
                  const [f, d] = e.target.value.split(':') as [string, 'asc' | 'desc'];
                  setSortBy(f);
                  setSortDir(d);
                  setPage(1);
                }}
                className="rounded-md border border-outline-subtle bg-surface-card px-2.5 py-1 font-body text-body-sm"
              >
                <option value="createdAt:desc">Mới tạo nhất</option>
                <option value="issueDate:desc">Ngày lập mới nhất</option>
                <option value="totalAmount:desc">Giá trị cao nhất</option>
                <option value="dueDate:asc">Hạn thanh toán sớm nhất</option>
              </select>
            </div>
          </div>

          {hasActiveFilters && (
            <Button variant="ghost" size="sm" icon="filter_alt_off" onClick={clearFilters}>
              Xóa bộ lọc
            </Button>
          )}
        </div>
      </Card>

      {loading ? (
        <LoadingState message="Đang tải danh sách hóa đơn từ máy chủ..." />
      ) : error ? (
        <ErrorState description={error} onRetry={fetchInvoices} />
      ) : items.length === 0 ? (
        <EmptyState
          icon="receipt_long"
          title="Chưa có hóa đơn phù hợp"
          description="Tải lên hóa đơn đầu vào mới (PDF, JPG, PNG) để lưu vào MinIO Private Bucket và quản lý tập trung."
          action={
            isAccountant ? (
              <Button icon="upload_file" onClick={() => navigate('/invoices/upload')}>
                Tải hóa đơn lên
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card className="flex flex-col gap-4">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-subtle bg-surface">
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Ký hiệu / Số HĐ
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Nhà cung cấp
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Ngày lập / Hạn TT
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">
                    Tổng thanh toán
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Xử lý
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Phê duyệt
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Thanh toán
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-subtle">
                {items.map((inv) => (
                  <tr key={inv.id} className="hover:bg-surface transition-colors">
                    <td className="py-3 px-3 whitespace-nowrap">
                      <Link
                        to={`/invoices/${inv.id}`}
                        className="font-label text-label-lg text-primary hover:underline tabular-nums block"
                      >
                        {inv.invoiceNumber ? `${inv.invoiceSeries ?? ''} · ${inv.invoiceNumber}` : 'Bản nháp mới'}
                      </Link>
                      {inv.fileCount > 0 && (
                        <StatusBadge
                          label={`${inv.fileCount} tệp`}
                          tone="neutral"
                          icon="attach_file"
                          className="mt-1"
                        />
                      )}
                    </td>
                    <td className="py-3 px-3 min-w-[200px]">
                      <p className="font-label text-label-md text-on-surface">
                        {inv.supplierName || 'Chưa gắn nhà cung cấp'}
                      </p>
                      <p className="font-body text-[12px] text-on-surface-muted tabular-nums">
                        {inv.sellerTaxCode ? `MST: ${inv.sellerTaxCode}` : '—'}
                      </p>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap tabular-nums">
                      <p className="font-body text-body-sm text-on-surface">
                        {inv.issueDate ? formatDate(inv.issueDate) : '—'}
                      </p>
                      <p className="font-body text-[12px] text-on-surface-muted">
                        Hạn: {inv.dueDate ? formatDate(inv.dueDate) : '—'}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-right font-label text-label-lg tabular-nums whitespace-nowrap">
                      {formatVnd(inv.totalAmount)}
                    </td>
                    <td className="py-3 px-3">
                      <ProcessingStatusBadge status={inv.processingStatus} />
                    </td>
                    <td className="py-3 px-3">
                      <ApprovalStatusBadge status={inv.approvalStatus} />
                    </td>
                    <td className="py-3 px-3">
                      <PaymentStatusBadge
                        status={inv.paymentStatus}
                        isOverdue={inv.overdue}
                        overdueDays={inv.overdueDays}
                      />
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => navigate(`/invoices/${inv.id}`)}
                      >
                        Chi tiết
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            currentPage={page}
            totalPages={totalPages}
            totalItems={totalElements}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
            itemLabel="hóa đơn"
          />
        </Card>
      )}
    </div>
  );
}
