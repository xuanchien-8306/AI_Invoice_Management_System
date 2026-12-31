import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/context/AuthContext';
import { ApiError } from '../../../services/api/apiClient';
import {
  reportingApi,
  type ApAgingReportDto,
  type ExpenseReportDto,
  type InputVatReportDto,
  type SupplierSummaryReportDto,
} from '../../../services/api/reportingAuditNotificationApi';
import { formatDate, formatVnd } from '../../../utils/format';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { PaymentStatusBadge, StatusBadge } from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { useToast } from '../../../components/ui/Toast';

type ReportTab = 'AP_AGING' | 'EXPENSE' | 'INPUT_VAT' | 'SUPPLIER';

export function ReportsPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<ReportTab>('AP_AGING');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [agingBucket, setAgingBucket] = useState('');
  const [taxRateCode, setTaxRateCode] = useState('');
  const [query, setQuery] = useState('');

  const [agingReport, setAgingReport] = useState<ApAgingReportDto | null>(null);
  const [expenseReport, setExpenseReport] = useState<ExpenseReportDto | null>(null);
  const [vatReport, setVatReport] = useState<InputVatReportDto | null>(null);
  const [supplierReport, setSupplierReport] = useState<SupplierSummaryReportDto | null>(null);

  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  const canViewReports = user?.role === 'ACCOUNTANT' || user?.role === 'MANAGER';

  const loadReport = useCallback(async () => {
    if (!isAuthenticated || !canViewReports) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      if (activeTab === 'AP_AGING') {
        setAgingReport(await reportingApi.getApAging({ agingBucket: agingBucket || undefined, asOfDate: toDate || undefined }));
      } else if (activeTab === 'EXPENSE') {
        setExpenseReport(await reportingApi.getExpenses({ fromDate: fromDate || undefined, toDate: toDate || undefined }));
      } else if (activeTab === 'INPUT_VAT') {
        setVatReport(
          await reportingApi.getInputVat({
            fromDate: fromDate || undefined,
            toDate: toDate || undefined,
            taxRateCode: taxRateCode || undefined,
          }),
        );
      } else {
        setSupplierReport(
          await reportingApi.getSuppliers({
            fromDate: fromDate || undefined,
            toDate: toDate || undefined,
            query: query.trim() || undefined,
          }),
        );
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không tải được dữ liệu báo cáo.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, canViewReports, activeTab, fromDate, toDate, agingBucket, taxRateCode, query]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const clearFilters = () => {
    setFromDate('');
    setToDate('');
    setAgingBucket('');
    setTaxRateCode('');
    setQuery('');
  };

  const handleExport = async (format: 'CSV' | 'XLSX') => {
    setExporting(true);
    try {
      await reportingApi.exportReport(activeTab, format, {
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        agingBucket: agingBucket || undefined,
        taxRateCode: taxRateCode || undefined,
        query: query.trim() || undefined,
      });
      showToast(`Đã xuất báo cáo ${activeTab} ra file ${format}`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Xuất báo cáo thất bại', 'error');
    } finally {
      setExporting(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <EmptyState
        icon="lock"
        title="Vui lòng đăng nhập"
        description="Đăng nhập bằng tài khoản Kế toán hoặc Quản lý để xem và xuất báo cáo."
        action={<Button onClick={() => navigate('/login')}>Đăng nhập</Button>}
      />
    );
  }

  if (!canViewReports) {
    return (
      <EmptyState
        icon="block"
        title="Không có quyền truy cập báo cáo tài chính"
        description="Chỉ Kế toán (ACCOUNTANT) và Quản lý (MANAGER) mới được xem và xuất 4 báo cáo nghiệp vụ."
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-md text-on-surface">Trung tâm báo cáo nghiệp vụ</h2>
          <p className="font-body text-body-sm text-on-surface-muted">
            4 báo cáo chuẩn từ dữ liệu PostgreSQL thật, hỗ trợ xuất CSV (UTF-8 BOM) và Excel (.xlsx).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon="download" loading={exporting} onClick={() => handleExport('CSV')}>
            Xuất CSV
          </Button>
          <Button icon="table_view" loading={exporting} onClick={() => handleExport('XLSX')}>
            Xuất Excel (.xlsx)
          </Button>
        </div>
      </section>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-outline-subtle pb-2">
        {(
          [
            { key: 'AP_AGING', label: '1. Tuổi nợ phải trả (AP Aging)' },
            { key: 'EXPENSE', label: '2. Báo cáo chi phí' },
            { key: 'INPUT_VAT', label: '3. Bảng kê VAT đầu vào' },
            { key: 'SUPPLIER', label: '4. Tổng hợp nhà cung cấp' },
          ] as Array<{ key: ReportTab; label: string }>
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key)}
            className={`px-3.5 py-2 rounded-md font-label text-label-md transition-colors ${
              activeTab === t.key
                ? 'bg-primary text-on-primary'
                : 'bg-surface-card border border-outline-subtle text-on-surface-muted hover:text-on-surface'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <Card className="flex flex-wrap items-end gap-3">
        {activeTab !== 'AP_AGING' && (
          <div>
            <label className="block text-xs text-on-surface-muted mb-1">Từ ngày</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-9 px-2.5 rounded-md bg-surface border border-outline-subtle text-body-sm"
            />
          </div>
        )}
        <div>
          <label className="block text-xs text-on-surface-muted mb-1">
            {activeTab === 'AP_AGING' ? 'Tính đến ngày' : 'Đến ngày'}
          </label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="h-9 px-2.5 rounded-md bg-surface border border-outline-subtle text-body-sm"
          />
        </div>
        {activeTab === 'AP_AGING' && (
          <div>
            <label className="block text-xs text-on-surface-muted mb-1">Nhóm tuổi nợ</label>
            <select
              value={agingBucket}
              onChange={(e) => setAgingBucket(e.target.value)}
              className="h-9 px-2.5 rounded-md bg-surface border border-outline-subtle text-body-sm"
            >
              <option value="">Tất cả nhóm</option>
              <option value="NOT_DUE">Chưa đến hạn</option>
              <option value="OVERDUE_1_15">Quá hạn 1–15 ngày</option>
              <option value="OVERDUE_16_30">Quá hạn 16–30 ngày</option>
              <option value="OVERDUE_OVER_30">Quá hạn &gt; 30 ngày</option>
              <option value="NO_DUE_DATE">Chưa có ngày đến hạn</option>
            </select>
          </div>
        )}
        {activeTab === 'INPUT_VAT' && (
          <div>
            <label className="block text-xs text-on-surface-muted mb-1">Mức thuế suất</label>
            <select
              value={taxRateCode}
              onChange={(e) => setTaxRateCode(e.target.value)}
              className="h-9 px-2.5 rounded-md bg-surface border border-outline-subtle text-body-sm"
            >
              <option value="">Tất cả thuế suất</option>
              <option value="VAT_0">VAT 0%</option>
              <option value="VAT_5">VAT 5%</option>
              <option value="VAT_8">VAT 8%</option>
              <option value="VAT_10">VAT 10%</option>
              <option value="KCT">Không chịu thuế (KCT)</option>
              <option value="KKKNT">KKKNT</option>
            </select>
          </div>
        )}
        {activeTab === 'SUPPLIER' && (
          <div className="min-w-[200px]">
            <label className="block text-xs text-on-surface-muted mb-1">Tìm nhà cung cấp</label>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tên hoặc mã số thuế..."
              className="w-full h-9 px-2.5 rounded-md bg-surface border border-outline-subtle text-body-sm"
            />
          </div>
        )}
        <Button variant="ghost" icon="filter_alt_off" onClick={clearFilters}>
          Xóa bộ lọc
        </Button>
      </Card>

      {loading ? (
        <LoadingState message="Đang truy vấn dữ liệu báo cáo..." />
      ) : error ? (
        <ErrorState description={error} onRetry={loadReport} />
      ) : activeTab === 'AP_AGING' && agingReport ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="flex flex-col gap-1">
              <span className="text-xs text-on-surface-muted">Chưa đến hạn ({agingReport.summary.notDueCount})</span>
              <strong className="text-title-lg tabular-nums">{formatVnd(agingReport.summary.notDueAmount)}</strong>
            </Card>
            <Card className="flex flex-col gap-1">
              <span className="text-xs text-on-surface-muted">Quá hạn 1–15 ngày ({agingReport.summary.overdue1To15Count})</span>
              <strong className="text-title-lg text-warning tabular-nums">{formatVnd(agingReport.summary.overdue1To15Amount)}</strong>
            </Card>
            <Card className="flex flex-col gap-1">
              <span className="text-xs text-on-surface-muted">Quá hạn 16–30 ngày ({agingReport.summary.overdue16To30Count})</span>
              <strong className="text-title-lg text-error tabular-nums">{formatVnd(agingReport.summary.overdue16To30Amount)}</strong>
            </Card>
            <Card className="flex flex-col gap-1">
              <span className="text-xs text-on-surface-muted">Quá hạn &gt; 30 ngày ({agingReport.summary.overdueOver30Count})</span>
              <strong className="text-title-lg text-error tabular-nums">{formatVnd(agingReport.summary.overdueOver30Amount)}</strong>
            </Card>
          </div>
          <Card className="p-0 overflow-hidden">
            {agingReport.items.length === 0 ? (
              <EmptyState icon="verified" title="Không có công nợ tồn đọng" description="Tất cả hóa đơn trong phạm vi lọc đã được thanh toán đủ." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-outline-subtle bg-surface text-xs text-on-surface-muted">
                      <th className="py-2.5 px-3">Hóa đơn</th>
                      <th className="py-2.5 px-3">Nhà cung cấp</th>
                      <th className="py-2.5 px-3">Hạn TT</th>
                      <th className="py-2.5 px-3 text-right">Tổng tiền</th>
                      <th className="py-2.5 px-3 text-right">Đã trả</th>
                      <th className="py-2.5 px-3 text-right">Còn lại</th>
                      <th className="py-2.5 px-3">Quá hạn</th>
                      <th className="py-2.5 px-3">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-subtle text-body-sm">
                    {agingReport.items.map((i) => (
                      <tr key={i.invoiceId} className="hover:bg-surface">
                        <td className="py-2.5 px-3">
                          <button type="button" onClick={() => navigate(`/invoices/${i.invoiceId}`)} className="text-primary hover:underline font-label">
                            {i.invoiceSeries ? `${i.invoiceSeries}/${i.invoiceNumber ?? ''}` : `#${i.invoiceId.slice(0, 8)}`}
                          </button>
                        </td>
                        <td className="py-2.5 px-3">{i.supplierName}</td>
                        <td className="py-2.5 px-3 tabular-nums">{i.dueDate ? formatDate(i.dueDate) : 'Chưa có'}</td>
                        <td className="py-2.5 px-3 text-right tabular-nums">{formatVnd(i.totalAmount)}</td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-success">{formatVnd(i.paidAmount)}</td>
                        <td className="py-2.5 px-3 text-right tabular-nums font-label text-primary">{formatVnd(i.remainingAmount)}</td>
                        <td className="py-2.5 px-3 tabular-nums">{i.overdueDays > 0 ? `${i.overdueDays} ngày` : '—'}</td>
                        <td className="py-2.5 px-3"><PaymentStatusBadge status={i.paymentStatus} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      ) : activeTab === 'EXPENSE' && expenseReport ? (
        <Card className="p-0 overflow-hidden">
          {expenseReport.items.length === 0 ? (
            <EmptyState icon="bar_chart" title="Chưa có dữ liệu chi phí" description="Thử mở rộng khoảng ngày hoặc xóa bộ lọc." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-subtle bg-surface text-xs text-on-surface-muted">
                    <th className="py-2.5 px-3">Hóa đơn</th>
                    <th className="py-2.5 px-3">Ngày lập</th>
                    <th className="py-2.5 px-3">Nhà cung cấp</th>
                    <th className="py-2.5 px-3">Danh mục</th>
                    <th className="py-2.5 px-3 text-right">Trước thuế</th>
                    <th className="py-2.5 px-3 text-right">VAT</th>
                    <th className="py-2.5 px-3 text-right">Tổng tiền</th>
                    <th className="py-2.5 px-3 text-right">Còn nợ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-subtle text-body-sm">
                  {expenseReport.items.map((i) => (
                    <tr key={i.invoiceId} className="hover:bg-surface">
                      <td className="py-2.5 px-3 font-label">{i.invoiceSeries ? `${i.invoiceSeries}/${i.invoiceNumber ?? ''}` : `#${i.invoiceId.slice(0, 8)}`}</td>
                      <td className="py-2.5 px-3 tabular-nums">{i.issueDate ? formatDate(i.issueDate) : '—'}</td>
                      <td className="py-2.5 px-3">{i.supplierName}</td>
                      <td className="py-2.5 px-3">{i.categoryName}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums">{formatVnd(i.subtotal)}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums">{formatVnd(i.vatAmount)}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums font-label">{formatVnd(i.totalAmount)}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-primary">{formatVnd(i.remainingAmount)}</td>
                    </tr>
                  ))}
                  <tr className="bg-surface font-label">
                    <td colSpan={4} className="py-3 px-3">TỔNG CỘNG ({expenseReport.items.length} hóa đơn)</td>
                    <td className="py-3 px-3 text-right tabular-nums">{formatVnd(expenseReport.totalSubtotal)}</td>
                    <td className="py-3 px-3 text-right tabular-nums">{formatVnd(expenseReport.totalVat)}</td>
                    <td className="py-3 px-3 text-right tabular-nums">{formatVnd(expenseReport.totalAmount)}</td>
                    <td className="py-3 px-3 text-right tabular-nums text-primary">{formatVnd(expenseReport.totalRemaining)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : activeTab === 'INPUT_VAT' && vatReport ? (
        <Card className="p-0 overflow-hidden">
          {vatReport.items.length === 0 ? (
            <EmptyState
              icon="receipt"
              title="Chưa có dữ liệu VAT đầu vào"
              description="Bảng kê VAT đầu vào chỉ tổng hợp các hóa đơn đã được phê duyệt (APPROVED) và chưa hủy."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-subtle bg-surface text-xs text-on-surface-muted">
                    <th className="py-2.5 px-3">Hóa đơn</th>
                    <th className="py-2.5 px-3">Ngày lập</th>
                    <th className="py-2.5 px-3">Nhà cung cấp & MST</th>
                    <th className="py-2.5 px-3">Thuế suất</th>
                    <th className="py-2.5 px-3 text-right">Giá trị trước thuế</th>
                    <th className="py-2.5 px-3 text-right">Tiền VAT</th>
                    <th className="py-2.5 px-3 text-right">Tổng có thuế</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-subtle text-body-sm">
                  {vatReport.items.map((i, idx) => (
                    <tr key={`${i.invoiceId}-${i.taxRateCode}-${idx}`} className="hover:bg-surface">
                      <td className="py-2.5 px-3 font-label">{i.invoiceSeries ? `${i.invoiceSeries}/${i.invoiceNumber ?? ''}` : `#${i.invoiceId.slice(0, 8)}`}</td>
                      <td className="py-2.5 px-3 tabular-nums">{i.issueDate ? formatDate(i.issueDate) : '—'}</td>
                      <td className="py-2.5 px-3">
                        <div>{i.sellerName}</div>
                        <div className="text-xs text-on-surface-muted">{i.sellerTaxCode ?? ''}</div>
                      </td>
                      <td className="py-2.5 px-3"><StatusBadge label={i.taxRateLabel} tone="primary" /></td>
                      <td className="py-2.5 px-3 text-right tabular-nums">{formatVnd(i.taxableAmount)}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums">{formatVnd(i.vatAmount)}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums font-label">{formatVnd(i.totalWithVat)}</td>
                    </tr>
                  ))}
                  <tr className="bg-surface font-label">
                    <td colSpan={4} className="py-3 px-3">TỔNG CỘNG</td>
                    <td className="py-3 px-3 text-right tabular-nums">{formatVnd(vatReport.totalTaxableAmount)}</td>
                    <td className="py-3 px-3 text-right tabular-nums">{formatVnd(vatReport.totalVatAmount)}</td>
                    <td className="py-3 px-3 text-right tabular-nums">{formatVnd(vatReport.totalWithVat)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : activeTab === 'SUPPLIER' && supplierReport ? (
        <Card className="p-0 overflow-hidden">
          {supplierReport.items.length === 0 ? (
            <EmptyState icon="storefront" title="Chưa có nhà cung cấp nào" description="Không có nhà cung cấp khớp điều kiện lọc." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-subtle bg-surface text-xs text-on-surface-muted">
                    <th className="py-2.5 px-3">Nhà cung cấp</th>
                    <th className="py-2.5 px-3">MST</th>
                    <th className="py-2.5 px-3">Trạng thái</th>
                    <th className="py-2.5 px-3 text-right">Số HĐ</th>
                    <th className="py-2.5 px-3 text-right">Tổng hóa đơn</th>
                    <th className="py-2.5 px-3 text-right">Đã thanh toán</th>
                    <th className="py-2.5 px-3 text-right">Còn nợ</th>
                    <th className="py-2.5 px-3 text-right">Quá hạn</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-subtle text-body-sm">
                  {supplierReport.items.map((s) => (
                    <tr key={s.supplierId} className="hover:bg-surface">
                      <td className="py-2.5 px-3 font-label">{s.supplierName}</td>
                      <td className="py-2.5 px-3 tabular-nums">{s.taxCode}</td>
                      <td className="py-2.5 px-3"><StatusBadge label={s.status} tone={s.status === 'ACTIVE' ? 'success' : 'warning'} /></td>
                      <td className="py-2.5 px-3 text-right tabular-nums">{s.invoiceCount}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums">{formatVnd(s.totalInvoiced)}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-success">{formatVnd(s.totalPaid)}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-primary font-label">{formatVnd(s.totalRemaining)}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-error">{s.overdueCount}</td>
                    </tr>
                  ))}
                  <tr className="bg-surface font-label">
                    <td colSpan={3} className="py-3 px-3">TỔNG CỘNG ({supplierReport.totalSuppliers} NCC)</td>
                    <td className="py-3 px-3 text-right tabular-nums">{supplierReport.totalInvoices}</td>
                    <td className="py-3 px-3 text-right tabular-nums">{formatVnd(supplierReport.totalInvoiced)}</td>
                    <td className="py-3 px-3 text-right tabular-nums text-success">{formatVnd(supplierReport.totalPaid)}</td>
                    <td className="py-3 px-3 text-right tabular-nums text-primary">{formatVnd(supplierReport.totalRemaining)}</td>
                    <td />
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : null}
    </div>
  );
}
