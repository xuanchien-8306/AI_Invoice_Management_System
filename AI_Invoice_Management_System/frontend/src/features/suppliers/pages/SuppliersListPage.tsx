import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppStore } from '../../../services/mock/mockStore';
import { formatVnd } from '../../../utils/format';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { StatusBadge, SupplierStatusBadge } from '../../../components/ui/Badge';
import { EmptyState } from '../../../components/ui/States';
import { Icon } from '../../../components/ui/Icon';

const typeLabelMap = {
  DOMESTIC_ENTERPRISE: 'Doanh nghiệp trong nước',
  HOUSEHOLD_BUSINESS: 'Hộ kinh doanh',
  FOREIGN_VENDOR: 'NCC nước ngoài',
};

export function SuppliersListPage() {
  const navigate = useNavigate();
  const { suppliers } = useAppStore();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return suppliers.filter((s) => {
      if (q) {
        const hit =
          s.name.toLowerCase().includes(q) ||
          s.taxCode.toLowerCase().includes(q) ||
          s.code.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (typeFilter !== 'ALL' && s.type !== typeFilter) return false;
      return true;
    });
  }, [suppliers, query, statusFilter, typeFilter]);

  const totalDebt = suppliers.reduce((sum, s) => sum + s.outstandingDebt, 0);
  const pendingBankCount = suppliers.reduce(
    (sum, s) => sum + s.bankAccounts.filter((b) => b.status === 'PENDING_VERIFICATION').length,
    0
  );

  const hasFilters = query !== '' || statusFilter !== 'ALL' || typeFilter !== 'ALL';

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-md text-on-surface">Quản lý nhà cung cấp</h2>
          <p className="font-body text-body-sm text-on-surface-muted">
            Quản lý hồ sơ pháp lý, mã số thuế, công nợ và xác minh tài khoản ngân hàng (Maker–Checker).
          </p>
        </div>
        <Button icon="add_business" onClick={() => navigate('/suppliers/new')}>
          Thêm nhà cung cấp
        </Button>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-muted">Tổng nhà cung cấp</span>
          <span className="font-headline text-headline-lg text-on-surface tabular-nums">
            {suppliers.length}
          </span>
        </Card>
        <Card className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-muted">Tổng công nợ phải trả</span>
          <span className="font-headline text-headline-lg text-primary tabular-nums">
            {formatVnd(totalDebt)}
          </span>
        </Card>
        <Card className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-muted">STK chờ xác minh</span>
          <span className="font-headline text-headline-lg text-warning tabular-nums">
            {pendingBankCount} tài khoản
          </span>
        </Card>
      </div>

      <Card className="flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[240px] flex items-center bg-surface border border-outline-subtle rounded-md px-3 py-2 focus-within:border-primary">
          <Icon name="search" className="text-on-surface-muted mr-2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm tên nhà cung cấp, mã NCC hoặc MST..."
            className="w-full bg-transparent border-0 p-0 font-body text-body-sm focus:ring-0"
          />
        </div>
        <select
          aria-label="Lọc loại nhà cung cấp"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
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
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-outline-subtle bg-surface-card px-3 py-2 font-body text-body-sm"
        >
          <option value="ALL">Trạng thái: Tất cả</option>
          <option value="ACTIVE">Đang hợp tác</option>
          <option value="SUSPENDED">Tạm khóa</option>
          <option value="INACTIVE">Ngừng giao dịch</option>
          <option value="BLACKLISTED">Cảnh báo rủi ro</option>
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
            }}
          >
            Xóa bộ lọc
          </Button>
        )}
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon="storefront"
          title="Không tìm thấy nhà cung cấp"
          description="Thay đổi điều kiện lọc hoặc thêm mới hồ sơ nhà cung cấp."
          action={
            <Button icon="add_business" onClick={() => navigate('/suppliers/new')}>
              Thêm nhà cung cấp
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
                    Nhà cung cấp
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Mã số thuế
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Phân loại
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">
                    Công nợ hiện tại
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
                {filtered.map((s) => {
                  const hasPendingBank = s.bankAccounts.some(
                    (b) => b.status === 'PENDING_VERIFICATION'
                  );
                  return (
                    <tr key={s.id} className="hover:bg-surface transition-colors">
                      <td className="py-3 px-3 min-w-[220px]">
                        <Link
                          to={`/suppliers/${s.id}`}
                          className="font-label text-label-lg text-primary hover:underline block"
                        >
                          {s.name}
                        </Link>
                        <span className="font-body text-[12px] text-on-surface-muted">
                          {s.code} · {s.category}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-body text-body-sm tabular-nums whitespace-nowrap">
                        {s.taxCode || '—'}
                      </td>
                      <td className="py-3 px-3 font-body text-body-sm text-on-surface-muted whitespace-nowrap">
                        {typeLabelMap[s.type]}
                      </td>
                      <td className="py-3 px-3 text-right font-label text-label-lg tabular-nums whitespace-nowrap">
                        {formatVnd(s.outstandingDebt)}
                      </td>
                      <td className="py-3 px-3">
                        {hasPendingBank ? (
                          <StatusBadge label="Có STK chờ duyệt" tone="warning" icon="hourglass_top" />
                        ) : s.bankAccounts.length > 0 ? (
                          <StatusBadge
                            label={`${s.bankAccounts.length} STK đã xác minh`}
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
                          <Button
                            variant="ghost"
                            size="sm"
                            icon="edit"
                            aria-label={`Chỉnh sửa ${s.name}`}
                            onClick={() => navigate(`/suppliers/${s.id}/edit`)}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
