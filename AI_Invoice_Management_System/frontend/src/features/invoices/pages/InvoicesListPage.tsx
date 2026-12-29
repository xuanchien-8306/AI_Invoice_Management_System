import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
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
import { EmptyState } from '../../../components/ui/States';
import { Pagination } from '../../../components/ui/Pagination';
import { Icon } from '../../../components/ui/Icon';
import { useToast } from '../../../components/ui/Toast';

const PAGE_SIZE = 6;

export function InvoicesListPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { invoices } = useAppStore();
  const { showToast } = useToast();

  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [processingFilter, setProcessingFilter] = useState(searchParams.get('processing') ?? 'ALL');
  const [approvalFilter, setApprovalFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [onlyOverdue, setOnlyOverdue] = useState(searchParams.get('overdue') === 'true');
  const [sortField, setSortField] = useState<'issueDate' | 'totalAmount'>('issueDate');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return invoices
      .filter((inv) => {
        if (q) {
          const hit =
            inv.code.toLowerCase().includes(q) ||
            inv.invoiceNumber.toLowerCase().includes(q) ||
            inv.supplierName.toLowerCase().includes(q) ||
            inv.supplierTaxCode.toLowerCase().includes(q);
          if (!hit) return false;
        }
        if (processingFilter !== 'ALL' && inv.processingStatus !== processingFilter) return false;
        if (approvalFilter !== 'ALL' && inv.approvalStatus !== approvalFilter) return false;
        if (paymentFilter !== 'ALL' && inv.paymentStatus !== paymentFilter) return false;
        if (onlyOverdue && !inv.isOverdue) return false;
        return true;
      })
      .sort((a, b) => {
        const cmp =
          sortField === 'totalAmount'
            ? a.totalAmount - b.totalAmount
            : a.issueDate.localeCompare(b.issueDate);
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [invoices, query, processingFilter, approvalFilter, paymentFilter, onlyOverdue, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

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
    const header = 'Mã HĐ,Số HĐ,Nhà cung cấp,MST,Ngày lập,Hạn TT,Tổng tiền,Xử lý,Phê duyệt,Thanh toán\n';
    const rows = filtered
      .map(
        (i) =>
          `${i.code},${i.invoiceNumber},"${i.supplierName}",${i.supplierTaxCode},${i.issueDate},${i.dueDate},${i.totalAmount},${i.processingStatus},${i.approvalStatus},${i.paymentStatus}`
      )
      .join('\n');
    const blob = new Blob(['\uFEFF' + header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'danh_sach_hoa_don_dau_vao.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã xuất danh sách hóa đơn ra file CSV', 'success');
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header Row */}
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-md text-on-surface">
            Quản lý hóa đơn đầu vào
          </h2>
          <p className="font-body text-body-sm text-on-surface-muted">
            Theo dõi độc lập 3 trục trạng thái: Xử lý AI, Phê duyệt và Thanh toán.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" icon="download" onClick={handleExportCsv}>
            Xuất CSV
          </Button>
          <Button icon="upload_file" onClick={() => navigate('/invoices/upload')}>
            Tải hóa đơn lên
          </Button>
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
              placeholder="Tìm mã HĐ, số HĐ, tên NCC hoặc MST..."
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
            className="rounded-md border border-outline-subtle bg-surface-card px-3 py-2 font-body text-body-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
          >
            <option value="ALL">Xử lý: Tất cả</option>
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
            className="rounded-md border border-outline-subtle bg-surface-card px-3 py-2 font-body text-body-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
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
            className="rounded-md border border-outline-subtle bg-surface-card px-3 py-2 font-body text-body-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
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
                value={`${sortField}-${sortDir}`}
                onChange={(e) => {
                  const [f, d] = e.target.value.split('-') as ['issueDate' | 'totalAmount', 'asc' | 'desc'];
                  setSortField(f);
                  setSortDir(d);
                }}
                className="rounded-md border border-outline-subtle bg-surface-card px-2.5 py-1 font-body text-body-sm text-on-surface"
              >
                <option value="issueDate-desc">Ngày lập mới nhất</option>
                <option value="issueDate-asc">Ngày lập cũ nhất</option>
                <option value="totalAmount-desc">Giá trị cao nhất</option>
                <option value="totalAmount-asc">Giá trị thấp nhất</option>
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

      {/* Table or Empty State */}
      {paged.length === 0 ? (
        <EmptyState
          icon="receipt_long"
          title="Không tìm thấy hóa đơn phù hợp"
          description="Thử xóa bớt điều kiện lọc hoặc tải lên hóa đơn đầu vào mới để AI trích xuất tự động."
          action={
            <div className="flex items-center gap-3">
              {hasActiveFilters && (
                <Button variant="secondary" onClick={clearFilters}>
                  Xóa bộ lọc
                </Button>
              )}
              <Button icon="upload_file" onClick={() => navigate('/invoices/upload')}>
                Tải hóa đơn lên
              </Button>
            </div>
          }
        />
      ) : (
        <Card className="flex flex-col gap-4">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-subtle bg-surface">
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Mã / Số HĐ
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
                    Xử lý AI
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
                {paged.map((inv) => (
                  <tr key={inv.id} className="hover:bg-surface transition-colors">
                    <td className="py-3 px-3 whitespace-nowrap">
                      <Link
                        to={`/invoices/${inv.id}`}
                        className="font-label text-label-lg text-primary hover:underline tabular-nums block"
                      >
                        {inv.code}
                      </Link>
                      <span className="font-body text-[12px] text-on-surface-muted tabular-nums">
                        {inv.invoiceSeries} · {inv.invoiceNumber}
                      </span>
                    </td>
                    <td className="py-3 px-3 min-w-[200px]">
                      <p className="font-label text-label-md text-on-surface">{inv.supplierName}</p>
                      <p className="font-body text-[12px] text-on-surface-muted tabular-nums">
                        MST: {inv.supplierTaxCode}
                      </p>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap tabular-nums">
                      <p className="font-body text-body-sm text-on-surface">
                        {formatDate(inv.issueDate)}
                      </p>
                      <p className="font-body text-[12px] text-on-surface-muted">
                        Hạn: {formatDate(inv.dueDate)}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <p className="font-label text-label-lg text-on-surface tabular-nums">
                        {formatVnd(inv.totalAmount)}
                      </p>
                      {inv.alerts.length > 0 && (
                        <StatusBadge
                          label={`${inv.alerts.length} cảnh báo`}
                          tone={
                            inv.alerts.some((a) => a.severity === 'CRITICAL') ? 'error' : 'warning'
                          }
                          icon="warning"
                          className="mt-1"
                        />
                      )}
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
                        isOverdue={inv.isOverdue}
                        overdueDays={inv.overdueDays}
                      />
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => navigate(`/invoices/${inv.id}`)}
                        >
                          Rà soát
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          icon="auto_awesome"
                          title="Xem kết quả AI"
                          onClick={() => navigate(`/invoices/${inv.id}/ai-result`)}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            currentPage={page}
            totalPages={totalPages}
            totalItems={filtered.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
            itemLabel="hóa đơn"
          />
        </Card>
      )}
    </div>
  );
}
