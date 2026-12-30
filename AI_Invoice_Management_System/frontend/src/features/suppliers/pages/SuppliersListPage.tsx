import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/context/AuthContext';
import { ApiError } from '../../../services/api/apiClient';
import { supplierApi, type SupplierSummaryDto } from '../../../services/api/supplierApi';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { StatusBadge, SupplierStatusBadge } from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { Pagination } from '../../../components/ui/Pagination';
import { Icon } from '../../../components/ui/Icon';

const typeLabelMap = {
  DOMESTIC_ENTERPRISE: 'Doanh nghiệp trong nước',
  HOUSEHOLD_BUSINESS: 'Hộ kinh doanh',
  FOREIGN_VENDOR: 'NCC nước ngoài',
};

const PAGE_SIZE = 10;

export function SuppliersListPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const isAccountant = user?.role === 'ACCOUNTANT';

  const [items, setItems] = useState<SupplierSummaryDto[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchSuppliers = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await supplierApi.listSuppliers({
        q: query.trim() || undefined,
        status: statusFilter,
        type: typeFilter,
        page: page - 1,
        size: PAGE_SIZE,
        sortBy,
        sortDir,
      });
      setItems(res.items);
      setTotalElements(res.totalElements);
      setTotalPages(Math.max(1, res.totalPages));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không thể tải danh sách nhà cung cấp.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, query, statusFilter, typeFilter, page, sortBy, sortDir]);

  useEffect(() => {
    const timer = window.setTimeout(fetchSuppliers, 200);
    return () => window.clearTimeout(timer);
  }, [fetchSuppliers]);

  if (!isAuthenticated) {
    return (
      <EmptyState
        icon="lock"
        title="Vui lòng đăng nhập để quản lý Nhà cung cấp"
        description="Module Nhà cung cấp đã kết nối trực tiếp Backend PostgreSQL và yêu cầu phiên đăng nhập hợp lệ."
        action={
          <Button icon="login" onClick={() => navigate('/login', { state: { from: '/suppliers' } })}>
            Đăng nhập ngay
          </Button>
        }
      />
    );
  }

  const hasFilters = query !== '' || statusFilter !== 'ALL' || typeFilter !== 'ALL';
  const pendingBankTotal = items.reduce((sum, s) => sum + s.pendingBankCount, 0);

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-md text-on-surface">Quản lý nhà cung cấp</h2>
          <p className="font-body text-body-sm text-on-surface-muted">
            Dữ liệu trực tiếp từ PostgreSQL — quản lý hồ sơ pháp lý, chuẩn hóa MST và tài khoản
            ngân hàng Maker–Checker.
          </p>
        </div>
        {isAccountant ? (
          <Button icon="add_business" onClick={() => navigate('/suppliers/new')}>
            Thêm nhà cung cấp
          </Button>
        ) : (
          <StatusBadge
            label={`Vai trò ${user?.role}: Chỉ ACCOUNTANT được tạo/sửa NCC`}
            tone="neutral"
            icon="info"
          />
        )}
      </section>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-muted">
            Tổng nhà cung cấp (theo bộ lọc)
          </span>
          <span className="font-headline text-headline-lg text-on-surface tabular-nums">
            {totalElements}
          </span>
        </Card>
        <Card className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-muted">
            Đang hợp tác trên trang hiện tại
          </span>
          <span className="font-headline text-headline-lg text-success tabular-nums">
            {items.filter((i) => i.status === 'ACTIVE').length}
          </span>
        </Card>
        <Card className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-muted">STK chờ xác minh</span>
          <span className="font-headline text-headline-lg text-warning tabular-nums">
            {pendingBankTotal} tài khoản
          </span>
        </Card>
      </div>

      {/* Filter & Sort Bar */}
      <Card className="flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[240px] flex items-center bg-surface border border-outline-subtle rounded-md px-3 py-2 focus-within:border-primary">
          <Icon name="search" className="text-on-surface-muted mr-2" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm tên nhà cung cấp, MST hoặc email..."
            className="w-full bg-transparent border-0 p-0 font-body text-body-sm focus:ring-0"
          />
        </div>
        <select
          aria-label="Lọc loại nhà cung cấp"
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-outline-subtle bg-surface-card px-3 py-2 font-body text-body-sm"
        >
          <option value="ALL">Loại NCC: Tất cả</option>
          <option value="DOMESTIC_ENTERPRISE">Doanh nghiệp trong nước</option>
          <option value="HOUSEHOLD_BUSINESS">Hộ kinh doanh</option>
          <option value="FOREIGN_VENDOR">NCC nước ngoài</option>
        </select>
        <select
          aria-label="Lọc trạng thái nhà cung cấp"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-outline-subtle bg-surface-card px-3 py-2 font-body text-body-sm"
        >
          <option value="ALL">Trạng thái: Tất cả</option>
          <option value="ACTIVE">Đang hợp tác</option>
          <option value="SUSPENDED">Tạm khóa</option>
          <option value="INACTIVE">Ngừng giao dịch</option>
          <option value="BLACKLISTED">Cảnh báo rủi ro</option>
        </select>
        <select
          aria-label="Sắp xếp"
          value={`${sortBy}:${sortDir}`}
          onChange={(e) => {
            const [f, d] = e.target.value.split(':') as [string, 'asc' | 'desc'];
            setSortBy(f);
            setSortDir(d);
            setPage(1);
          }}
          className="rounded-md border border-outline-subtle bg-surface-card px-3 py-2 font-body text-body-sm"
        >
          <option value="createdAt:desc">Mới tạo nhất</option>
          <option value="name:asc">Tên A → Z</option>
          <option value="name:desc">Tên Z → A</option>
          <option value="defaultPaymentTermsDays:desc">Hạn TT giảm dần</option>
        </select>
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            icon="filter_alt_off"
            onClick={() => {
              setQuery('');
              setStatusFilter('ALL');
              setTypeFilter('ALL');
              setPage(1);
            }}
          >
            Xóa bộ lọc
          </Button>
        )}
      </Card>

      {loading ? (
        <LoadingState message="Đang tải danh sách nhà cung cấp..." />
      ) : error ? (
        <ErrorState description={error} onRetry={fetchSuppliers} />
      ) : items.length === 0 ? (
        <EmptyState
          icon="storefront"
          title="Không tìm thấy nhà cung cấp"
          description="Thay đổi điều kiện lọc hoặc thêm mới hồ sơ nhà cung cấp."
          action={
            isAccountant ? (
              <Button icon="add_business" onClick={() => navigate('/suppliers/new')}>
                Thêm nhà cung cấp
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
                    Nhà cung cấp
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Mã số thuế
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Phân loại
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Hạn TT
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    STK Ngân hàng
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
                {items.map((s) => (
                  <tr key={s.id} className="hover:bg-surface transition-colors">
                    <td className="py-3 px-3 min-w-[220px]">
                      <Link
                        to={`/suppliers/${s.id}`}
                        className="font-label text-label-lg text-primary hover:underline block"
                      >
                        {s.name}
                      </Link>
                      <span className="font-body text-[12px] text-on-surface-muted">
                        {s.contactEmail || s.contactPhone || 'Chưa có thông tin liên hệ'}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-body text-body-sm tabular-nums whitespace-nowrap">
                      {s.taxCode || '—'}
                    </td>
                    <td className="py-3 px-3 font-body text-body-sm text-on-surface-muted whitespace-nowrap">
                      {typeLabelMap[s.supplierType]}
                    </td>
                    <td className="py-3 px-3 font-body text-body-sm tabular-nums whitespace-nowrap">
                      {s.defaultPaymentTermsDays} ngày
                    </td>
                    <td className="py-3 px-3">
                      {s.pendingBankCount > 0 ? (
                        <StatusBadge
                          label={`${s.pendingBankCount} STK chờ duyệt`}
                          tone="warning"
                          icon="hourglass_top"
                        />
                      ) : s.verifiedBankCount > 0 ? (
                        <StatusBadge
                          label={`${s.verifiedBankCount} STK đã xác minh`}
                          tone="success"
                          icon="verified_user"
                        />
                      ) : (
                        <StatusBadge label="Chưa có STK" tone="neutral" icon="account_balance" />
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <SupplierStatusBadge status={s.status} />
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => navigate(`/suppliers/${s.id}`)}
                        >
                          Chi tiết
                        </Button>
                        {isAccountant && (
                          <Button
                            variant="ghost"
                            size="sm"
                            icon="edit"
                            aria-label={`Chỉnh sửa ${s.name}`}
                            onClick={() => navigate(`/suppliers/${s.id}/edit`)}
                          />
                        )}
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
            totalItems={totalElements}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
            itemLabel="nhà cung cấp"
          />
        </Card>
      )}
    </div>
  );
}
