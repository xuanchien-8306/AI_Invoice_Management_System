import { useState } from 'react';
import { useAppStore } from '../../../services/mock/mockStore';
import { MONTHLY_EXPENSE_SERIES } from '../../../services/mock/mockData';
import { formatDate, formatNumber, formatVnd } from '../../../utils/format';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { StatusBadge } from '../../../components/ui/Badge';
import { useToast } from '../../../components/ui/Toast';

type ReportTab = 'AGING' | 'EXPENSE' | 'VAT' | 'SUPPLIER';

export function ReportsPage() {
  const { invoices, suppliers } = useAppStore();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<ReportTab>('AGING');
  const [period, setPeriod] = useState('Tháng 12/2026');

  const validInvoices = invoices.filter((i) => i.processingStatus !== 'VOIDED');

  // AP Aging buckets
  const unpaidInvoices = validInvoices.filter((i) => i.remainingAmount > 0);
  const notDueTotal = unpaidInvoices
    .filter((i) => !i.isOverdue)
    .reduce((s, i) => s + i.remainingAmount, 0);
  const overdue1To15 = unpaidInvoices
    .filter((i) => i.isOverdue && i.overdueDays <= 15)
    .reduce((s, i) => s + i.remainingAmount, 0);
  const overdue16To30 = unpaidInvoices
    .filter((i) => i.isOverdue && i.overdueDays > 15 && i.overdueDays <= 30)
    .reduce((s, i) => s + i.remainingAmount, 0);
  const overdueOver30 = unpaidInvoices
    .filter((i) => i.isOverdue && i.overdueDays > 30)
    .reduce((s, i) => s + i.remainingAmount, 0);

  // Expense by category
  const expenseByCategory = Object.entries(
    validInvoices.reduce<Record<string, number>>((acc, inv) => {
      acc[inv.expenseCategory] = (acc[inv.expenseCategory] ?? 0) + inv.totalAmount;
      return acc;
    }, {})
  ).sort((a, b) => b[1] - a[1]);
  const totalExpense = expenseByCategory.reduce((s, [, v]) => s + v, 0) || 1;

  // VAT summary by rate
  const vatGroups = Object.entries(
    validInvoices.reduce<Record<string, { label: string; subtotal: number; vat: number; count: number }>>(
      (acc, inv) => {
        inv.lineItems.forEach((line) => {
          const key = line.taxRateCode;
          if (!acc[key]) {
            acc[key] = {
              label: `Thuế suất ${line.taxRatePercent}% (${key})`,
              subtotal: 0,
              vat: 0,
              count: 0,
            };
          }
          acc[key].subtotal += line.subtotal;
          acc[key].vat += line.vatAmount;
          acc[key].count += 1;
        });
        return acc;
      },
      {}
    )
  );

  // Supplier ranking
  const rankedSuppliers = [...suppliers].sort((a, b) => b.totalInvoiced - a.totalInvoiced);

  const handleExport = () => {
    showToast(`Đã xuất báo cáo (${activeTab}) kỳ ${period} ra file CSV`, 'success');
  };

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-md text-on-surface">
            Trung tâm báo cáo nghiệp vụ
          </h2>
          <p className="font-body text-body-sm text-on-surface-muted">
            Tổng hợp tuổi nợ (AP Aging), phân tích chi phí, bảng kê thuế GTGT (VAT) và xếp hạng nhà
            cung cấp.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Chọn kỳ báo cáo"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="rounded-md border border-outline-subtle bg-surface-card px-3 py-2 font-label text-label-md"
          >
            <option value="Tháng 12/2026">Tháng 12/2026</option>
            <option value="Quý 4/2026">Quý 4/2026</option>
            <option value="Năm 2026">Năm 2026</option>
          </select>
          <Button variant="secondary" icon="download" onClick={handleExport}>
            Xuất CSV / Excel
          </Button>
        </div>
      </section>

      {/* 4 Report Tabs matching the 4 Stitch Report screens */}
      <div className="flex flex-wrap gap-2 border-b border-outline-subtle pb-3">
        {[
          { id: 'AGING' as const, label: 'Báo cáo tuổi nợ (AP Aging)' },
          { id: 'EXPENSE' as const, label: 'Báo cáo chi phí' },
          { id: 'VAT' as const, label: 'Báo cáo thuế GTGT (VAT)' },
          { id: 'SUPPLIER' as const, label: 'Báo cáo nhà cung cấp' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-4 py-2 rounded-md font-label text-label-md transition-colors ${
              activeTab === t.id
                ? 'bg-primary text-on-primary'
                : 'bg-surface-card border border-outline-subtle text-on-surface-muted hover:text-on-surface hover:bg-surface-subtle'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: AP AGING */}
      {activeTab === 'AGING' && (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-muted">Trong hạn thanh toán</span>
              <span className="font-headline text-headline-lg text-success tabular-nums">
                {formatVnd(notDueTotal)}
              </span>
            </Card>
            <Card className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-muted">Quá hạn 1 – 15 ngày</span>
              <span className="font-headline text-headline-lg text-warning tabular-nums">
                {formatVnd(overdue1To15)}
              </span>
            </Card>
            <Card className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-muted">Quá hạn 16 – 30 ngày</span>
              <span className="font-headline text-headline-lg text-error tabular-nums">
                {formatVnd(overdue16To30)}
              </span>
            </Card>
            <Card className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-muted">Quá hạn trên 30 ngày</span>
              <span className="font-headline text-headline-lg text-error tabular-nums">
                {formatVnd(overdueOver30)}
              </span>
            </Card>
          </div>

          <Card className="flex flex-col gap-3">
            <h3 className="font-title text-title-lg text-on-surface">
              Chi tiết công nợ theo hóa đơn chưa thanh toán hết
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-subtle bg-surface">
                    <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">Mã HĐ</th>
                    <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                      Nhà cung cấp
                    </th>
                    <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                      Ngày đến hạn
                    </th>
                    <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">
                      Còn phải trả
                    </th>
                    <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                      Nhóm tuổi nợ
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-subtle">
                  {unpaidInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-surface">
                      <td className="py-3 px-3 font-label text-label-md text-primary tabular-nums">
                        {inv.code}
                      </td>
                      <td className="py-3 px-3 font-body text-body-sm">{inv.supplierName}</td>
                      <td className="py-3 px-3 font-body text-body-sm tabular-nums">
                        {formatDate(inv.dueDate)}
                      </td>
                      <td className="py-3 px-3 text-right font-label text-label-md tabular-nums">
                        {formatVnd(inv.remainingAmount)}
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge
                          label={inv.isOverdue ? `Quá hạn ${inv.overdueDays} ngày` : 'Trong hạn'}
                          tone={inv.isOverdue ? 'error' : 'success'}
                          icon={inv.isOverdue ? 'warning' : 'schedule'}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 2: EXPENSE REPORT */}
      {activeTab === 'EXPENSE' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-6 flex flex-col gap-4">
            <h3 className="font-title text-title-lg text-on-surface">Chi phí theo danh mục</h3>
            <div className="flex flex-col gap-3.5">
              {expenseByCategory.map(([cat, val]) => {
                const pct = Math.round((val / totalExpense) * 100);
                return (
                  <div key={cat} className="flex flex-col gap-1">
                    <div className="flex justify-between font-body text-body-sm">
                      <span className="font-label text-on-surface">{cat}</span>
                      <span className="tabular-nums text-on-surface-muted">
                        {formatVnd(val)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-surface-subtle overflow-hidden">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="lg:col-span-6 flex flex-col gap-4">
            <h3 className="font-title text-title-lg text-on-surface">Xu hướng chi phí 6 tháng</h3>
            <div className="flex flex-col gap-3">
              {MONTHLY_EXPENSE_SERIES.map((m) => (
                <div key={m.month} className="flex items-center gap-3">
                  <span className="w-16 font-label text-label-md text-on-surface-muted">
                    {m.month}
                  </span>
                  <div className="flex-1 h-3 rounded-full bg-surface-subtle overflow-hidden">
                    <div
                      className={`h-full rounded-full ${m.isCurrent ? 'bg-primary' : 'bg-outline'}`}
                      style={{ width: `${Math.round((m.amountMillions / 1400) * 100)}%` }}
                    />
                  </div>
                  <span className="w-24 text-right font-label text-label-md tabular-nums">
                    {formatNumber(m.amountMillions)} tr ₫
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 3: VAT REPORT */}
      {activeTab === 'VAT' && (
        <div className="flex flex-col gap-5">
          <Card className="flex flex-col gap-3">
            <h3 className="font-title text-title-lg text-on-surface">
              Tổng hợp thuế GTGT đầu vào theo mức thuế suất
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-subtle bg-surface">
                    <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                      Nhóm thuế suất
                    </th>
                    <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">
                      Số dòng hàng
                    </th>
                    <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">
                      Giá trị trước thuế
                    </th>
                    <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">
                      Tiền thuế GTGT
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-subtle">
                  {vatGroups.map(([code, g]) => (
                    <tr key={code}>
                      <td className="py-3 px-3 font-label text-label-md">{g.label}</td>
                      <td className="py-3 px-3 text-right tabular-nums">{g.count}</td>
                      <td className="py-3 px-3 text-right tabular-nums">{formatVnd(g.subtotal)}</td>
                      <td className="py-3 px-3 text-right font-label text-primary tabular-nums">
                        {formatVnd(g.vat)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="flex flex-col gap-3">
            <h3 className="font-title text-title-lg text-on-surface">
              Bảng kê hóa đơn đầu vào kê khai VAT ({validInvoices.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-subtle bg-surface">
                    <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                      Ký hiệu / Số HĐ
                    </th>
                    <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                      Ngày lập
                    </th>
                    <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                      Nhà cung cấp / MST
                    </th>
                    <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">
                      Trước thuế
                    </th>
                    <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">
                      Tiền VAT
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-subtle">
                  {validInvoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="py-2.5 px-3 font-label text-label-md tabular-nums">
                        {inv.invoiceSeries} · {inv.invoiceNumber}
                      </td>
                      <td className="py-2.5 px-3 font-body text-body-sm tabular-nums">
                        {formatDate(inv.issueDate)}
                      </td>
                      <td className="py-2.5 px-3 font-body text-body-sm">
                        {inv.supplierName}{' '}
                        <span className="text-on-surface-muted">({inv.supplierTaxCode})</span>
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums">
                        {formatVnd(inv.subtotal)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-label text-primary tabular-nums">
                        {formatVnd(inv.vatAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 4: SUPPLIER REPORT */}
      {activeTab === 'SUPPLIER' && (
        <Card className="flex flex-col gap-3">
          <h3 className="font-title text-title-lg text-on-surface">
            Xếp hạng nhà cung cấp theo giá trị giao dịch
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-subtle bg-surface">
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">#</th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Nhà cung cấp
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">
                    Số hóa đơn
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">
                    Tổng giá trị
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">
                    Công nợ hiện tại
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-subtle">
                {rankedSuppliers.map((sup, idx) => (
                  <tr key={sup.id} className="hover:bg-surface">
                    <td className="py-3 px-3 font-label text-label-md text-on-surface-muted">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-label text-label-md text-on-surface">{sup.name}</p>
                      <p className="font-body text-[12px] text-on-surface-muted">
                        MST: {sup.taxCode} · {sup.category}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">{sup.invoiceCount}</td>
                    <td className="py-3 px-3 text-right font-label text-label-md tabular-nums">
                      {formatVnd(sup.totalInvoiced)}
                    </td>
                    <td className="py-3 px-3 text-right font-label text-primary tabular-nums">
                      {formatVnd(sup.outstandingDebt)}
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
