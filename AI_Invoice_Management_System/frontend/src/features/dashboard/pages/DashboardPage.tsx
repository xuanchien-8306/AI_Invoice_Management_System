import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppStore } from '../../../services/mock/mockStore';
import { MONTHLY_EXPENSE_SERIES } from '../../../services/mock/mockData';
import { formatNumber, formatVnd } from '../../../utils/format';
import { Button } from '../../../components/ui/Button';
import { Icon } from '../../../components/ui/Icon';
import { NumericBadge, StatusBadge } from '../../../components/ui/Badge';

export function DashboardPage() {
  const navigate = useNavigate();
  const { invoices, auditLogs } = useAppStore();
  const [period, setPeriod] = useState('Tháng 12/2026');

  const totalInvoicesCount = 1275 + invoices.length;
  const needsReviewCount = invoices.filter(
    (i) => i.processingStatus === 'NEEDS_REVIEW' || i.processingStatus === 'AI_FAILED'
  ).length;
  const pendingApprovalCount = invoices.filter(
    (i) => i.approvalStatus === 'PENDING_APPROVAL'
  ).length;
  const overdueInvoices = invoices.filter((i) => i.isOverdue);
  const overdueTotal = overdueInvoices.reduce((sum, i) => sum + i.remainingAmount, 0);
  const payableTotal = invoices
    .filter((i) => i.approvalStatus === 'APPROVED' && i.paymentStatus !== 'PAID')
    .reduce((sum, i) => sum + i.remainingAmount, 0);

  const avgSixMonths =
    MONTHLY_EXPENSE_SERIES.reduce((sum, item) => sum + item.amountMillions, 0) /
    MONTHLY_EXPENSE_SERIES.length;

  return (
    <div className="flex flex-col gap-5">
      {/* Period summary & primary CTA */}
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-md text-on-surface">
            Tình hình hóa đơn {period.toLowerCase()}
          </h2>
          <p className="font-body text-body-sm text-on-surface-muted">
            Cập nhật tự động từ hóa đơn đầu vào PDF/JPG/PNG qua quy trình đối soát 3 lớp.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <select
            aria-label="Chọn kỳ kế toán"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="rounded-md bg-surface-card text-on-surface border border-outline-subtle px-3 py-2 font-label text-label-lg focus:border-primary focus:ring-1 focus:ring-primary"
          >
            <option value="Tháng 12/2026">Tháng 12/2026</option>
            <option value="Tháng 11/2026">Tháng 11/2026</option>
            <option value="Quý 4/2026">Quý 4/2026</option>
          </select>
          <Button icon="upload_file" onClick={() => navigate('/invoices/upload')}>
            Tải hóa đơn lên
          </Button>
        </div>
      </section>

      {/* 5 KPI Cards (Exact Stitch 6-col grid) */}
      <section aria-label="Chỉ số tổng quan hóa đơn" className="grid grid-cols-1 md:grid-cols-6 gap-4 items-stretch">
        <article
          onClick={() => navigate('/invoices')}
          className="md:col-span-2 bg-surface-card border border-outline-subtle rounded-lg p-card-pad flex flex-col justify-between gap-3 h-full cursor-pointer hover:border-primary/40 transition-colors"
        >
          <header className="flex items-center justify-between gap-2">
            <h3 className="font-label text-label-lg text-on-surface-muted">Tổng số hóa đơn</h3>
            <span className="w-9 h-9 rounded-md bg-primary-soft text-primary flex items-center justify-center shrink-0">
              <Icon name="receipt_long" />
            </span>
          </header>
          <div className="flex flex-col gap-1">
            <p className="font-headline text-headline-lg text-on-surface tabular-nums">
              {formatNumber(totalInvoicesCount)}
            </p>
            <p className="font-body text-body-sm text-success">Tăng 12,4% so với tháng 11</p>
          </div>
        </article>

        <article
          onClick={() => navigate('/invoices?processing=NEEDS_REVIEW')}
          className="md:col-span-2 bg-surface-card border border-outline-subtle rounded-lg p-card-pad flex flex-col justify-between gap-3 h-full cursor-pointer hover:border-primary/40 transition-colors"
        >
          <header className="flex items-center justify-between gap-2">
            <h3 className="font-label text-label-lg text-on-surface-muted">Hóa đơn chờ xử lý</h3>
            <span className="w-9 h-9 rounded-md bg-surface-subtle text-on-surface-subtle flex items-center justify-center shrink-0">
              <Icon name="hourglass_top" />
            </span>
          </header>
          <div className="flex flex-col gap-1">
            <p className="font-headline text-headline-lg text-on-surface tabular-nums">
              {needsReviewCount}
            </p>
            <p className="font-body text-body-sm text-on-surface-muted">
              Cần kế toán rà soát AI hoặc bổ sung dữ liệu
            </p>
          </div>
        </article>

        <article
          onClick={() => navigate('/approvals')}
          className="md:col-span-2 bg-surface-card border border-outline-subtle rounded-lg p-card-pad flex flex-col justify-between gap-3 h-full cursor-pointer hover:border-primary/40 transition-colors"
        >
          <header className="flex items-center justify-between gap-2">
            <h3 className="font-label text-label-lg text-on-surface-muted">
              Hóa đơn chờ phê duyệt
            </h3>
            <span className="w-9 h-9 rounded-md bg-warning-container text-on-warning-container flex items-center justify-center shrink-0">
              <Icon name="fact_check" />
            </span>
          </header>
          <div className="flex flex-col gap-1">
            <p className="font-headline text-headline-lg text-on-surface tabular-nums">
              {pendingApprovalCount}
            </p>
            <p className="font-body text-body-sm text-warning">
              Đang chờ Quản lý kiểm tra và duyệt chi
            </p>
          </div>
        </article>

        <article
          onClick={() => navigate('/payments')}
          className="md:col-span-3 bg-surface-card border border-outline-subtle rounded-lg p-card-pad flex flex-col justify-between gap-3 h-full cursor-pointer hover:border-primary/40 transition-colors"
        >
          <header className="flex items-center justify-between gap-2">
            <h3 className="font-label text-label-lg text-on-surface-muted">
              Tổng tiền cần thanh toán
            </h3>
            <span className="w-9 h-9 rounded-md bg-primary-soft text-primary flex items-center justify-center shrink-0">
              <Icon name="account_balance_wallet" />
            </span>
          </header>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-headline text-headline-lg text-on-surface tabular-nums">
              {formatVnd(payableTotal)}
            </p>
            <span className="font-body text-body-sm text-on-surface-muted">
              Từ các hóa đơn đã phê duyệt chưa thanh toán hết
            </span>
          </div>
        </article>

        <article
          onClick={() => navigate('/invoices?overdue=true')}
          className="md:col-span-3 bg-surface-card border border-outline-subtle rounded-lg p-card-pad flex flex-col justify-between gap-3 h-full cursor-pointer hover:border-error/40 transition-colors"
        >
          <header className="flex items-center justify-between gap-2">
            <h3 className="font-label text-label-lg text-on-surface-muted">Hóa đơn quá hạn</h3>
            <span className="w-9 h-9 rounded-md bg-error-container text-on-error-container flex items-center justify-center shrink-0">
              <Icon name="warning" />
            </span>
          </header>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-headline text-headline-lg text-error tabular-nums">
              {overdueInvoices.length} hóa đơn
            </p>
            <span className="font-body text-body-sm text-error tabular-nums">
              Tổng giá trị {formatVnd(overdueTotal)} cần ưu tiên
            </span>
          </div>
        </article>
      </section>

      {/* Row 3: Monthly Expense Bar Chart & Actionable Tasks */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <article className="lg:col-span-7 bg-surface-card border border-outline-subtle rounded-lg p-card-pad flex flex-col justify-between gap-4 h-full">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <h3 className="font-title text-title-lg text-on-surface">
                Biểu đồ chi phí theo tháng
              </h3>
              <p className="font-body text-body-sm text-on-surface-muted">
                Tổng giá trị hóa đơn đầu vào 6 tháng gần nhất (triệu đồng)
              </p>
            </div>
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface-muted">
                <span className="w-2.5 h-2.5 rounded-sm bg-primary inline-block" />
                Tháng hiện tại
              </span>
              <span className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface-muted">
                <span className="w-2.5 h-2.5 rounded-sm bg-outline inline-block" />
                Các tháng trước
              </span>
            </div>
          </header>

          <div className="w-full pt-2">
            <svg
              viewBox="0 0 600 230"
              className="w-full h-56 overflow-visible"
              role="img"
              aria-label="Biểu đồ chi phí hóa đơn từ tháng 7 đến tháng 12 năm 2026"
            >
              {[20, 65, 110, 155].map((y) => (
                <line
                  key={y}
                  x1="48"
                  y1={y}
                  x2="584"
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray="3 3"
                />
              ))}
              <line x1="48" y1="195" x2="584" y2="195" stroke="#CBD5E1" />

              {[
                { y: 24, label: '1.400' },
                { y: 69, label: '1.050' },
                { y: 114, label: '700' },
                { y: 159, label: '350' },
                { y: 199, label: '0' },
              ].map((tick) => (
                <text
                  key={tick.label}
                  x="40"
                  y={tick.y}
                  textAnchor="end"
                  fill="#64748B"
                  fontSize="11"
                  fontFamily="Inter, sans-serif"
                >
                  {tick.label}
                </text>
              ))}

              {MONTHLY_EXPENSE_SERIES.map((item, idx) => {
                const x = 76 + idx * 88;
                const maxVal = 1400;
                const barHeight = Math.round((item.amountMillions / maxVal) * 175);
                const y = 195 - barHeight;
                return (
                  <g key={item.month}>
                    <rect
                      x={x}
                      y={y}
                      width="44"
                      height={barHeight}
                      rx="6"
                      fill={item.isCurrent ? '#2563EB' : '#CBD5E1'}
                    />
                    <text
                      x={x + 22}
                      y={y - 8}
                      textAnchor="middle"
                      fill={item.isCurrent ? '#1E293B' : '#475569'}
                      fontSize={item.isCurrent ? '12' : '11'}
                      fontWeight={item.isCurrent ? '700' : '600'}
                      fontFamily="Inter, sans-serif"
                    >
                      {formatNumber(item.amountMillions)} tr
                    </text>
                    <text
                      x={x + 22}
                      y="216"
                      textAnchor="middle"
                      fill={item.isCurrent ? '#1E293B' : '#64748B'}
                      fontSize="12"
                      fontWeight={item.isCurrent ? '600' : '400'}
                      fontFamily="Inter, sans-serif"
                    >
                      {item.month}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <footer className="pt-3 border-t border-outline-subtle flex flex-wrap items-center justify-between gap-2">
            <span className="font-body text-body-sm text-on-surface-muted">
              Trung bình 6 tháng:{' '}
              <strong className="text-on-surface tabular-nums">
                {avgSixMonths.toFixed(1).replace('.', ',')} triệu ₫/tháng
              </strong>
            </span>
            <Link to="/reports" className="font-label text-label-md text-primary hover:underline">
              Xem báo cáo chi tiết
            </Link>
          </footer>
        </article>

        {/* Actionable Tasks List */}
        <article className="lg:col-span-5 bg-surface-card border border-outline-subtle rounded-lg p-card-pad flex flex-col justify-between gap-4 h-full">
          <header className="flex items-center justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <h3 className="font-title text-title-lg text-on-surface">
                Danh sách công việc cần xử lý
              </h3>
              <p className="font-body text-body-sm text-on-surface-muted">
                Ưu tiên xử lý theo hạn thanh toán và phê duyệt
              </p>
            </div>
            <NumericBadge count={4} ariaLabel="4 công việc ưu tiên" />
          </header>

          <ul className="flex flex-col divide-y divide-outline-subtle">
            <li className="py-3 first:pt-0 flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1 min-w-0">
                <span className="font-label text-label-lg text-on-surface">
                  Xử lý {overdueInvoices.length} hóa đơn quá hạn thanh toán
                </span>
                <span className="font-body text-body-sm text-on-surface-muted">
                  Viettel Telecom, Logistics Á Châu · {formatVnd(overdueTotal)}
                </span>
              </div>
              <Button variant="danger-soft" size="sm" onClick={() => navigate('/payments')}>
                Xử lý ngay
              </Button>
            </li>

            <li className="py-3 flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1 min-w-0">
                <span className="font-label text-label-lg text-on-surface">
                  Phê duyệt {pendingApprovalCount} hóa đơn đã đối chiếu
                </span>
                <span className="font-body text-body-sm text-on-surface-muted">
                  Chi phí vận chuyển & thiết bị văn phòng tháng 12
                </span>
              </div>
              <Button variant="primary" size="sm" onClick={() => navigate('/approvals')}>
                Phê duyệt
              </Button>
            </li>

            <li className="py-3 flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1 min-w-0">
                <span className="font-label text-label-lg text-on-surface">
                  Rà soát hóa đơn AI trích xuất cần kiểm tra
                </span>
                <span className="font-body text-body-sm text-on-surface-muted">
                  HD-2026-0892 (91%) và HD-2026-0857 (ảnh mờ)
                </span>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => navigate('/invoices/inv-0892')}
              >
                Kiểm tra
              </Button>
            </li>

            <li className="py-3 last:pb-0 flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1 min-w-0">
                <span className="font-label text-label-lg text-on-surface">
                  Xác minh STK ngân hàng Logistics Á Châu
                </span>
                <span className="font-body text-body-sm text-on-surface-muted">
                  Quy trình Maker–Checker chờ Quản lý duyệt
                </span>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => navigate('/suppliers/sup-1')}
              >
                Xem chi tiết
              </Button>
            </li>
          </ul>

          <footer className="pt-3 border-t border-outline-subtle flex items-center justify-between">
            <span className="font-body text-body-sm text-on-surface-muted">
              Cập nhật theo thời gian thực
            </span>
            <Link to="/approvals" className="font-label text-label-md text-primary hover:underline">
              Xem tất cả
            </Link>
          </footer>
        </article>
      </section>

      {/* Row 4: Recent Activities */}
      <section className="bg-surface-card border border-outline-subtle rounded-lg p-card-pad flex flex-col gap-4">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-col gap-0.5">
            <h3 className="font-title text-title-lg text-on-surface">Hoạt động gần đây</h3>
            <p className="font-body text-body-sm text-on-surface-muted">
              Theo dõi thao tác của kế toán viên, quản lý và hệ thống AI trên hóa đơn đầu vào
            </p>
          </div>
          <Link to="/audit" className="font-label text-label-md text-primary hover:underline">
            Xem toàn bộ nhật ký
          </Link>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-outline-subtle bg-surface">
                <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                  Thời gian
                </th>
                <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                  Người thực hiện
                </th>
                <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                  Đối tượng
                </th>
                <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                  Nội dung
                </th>
                <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                  Mức độ
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-subtle">
              {auditLogs.slice(0, 5).map((log) => (
                <tr key={log.id} className="hover:bg-surface transition-colors duration-state-change">
                  <td className="py-3 px-3 font-body text-body-sm text-on-surface-muted tabular-nums whitespace-nowrap">
                    {log.timestamp}
                  </td>
                  <td
                    className={`py-3 px-3 font-label text-label-md whitespace-nowrap ${
                      log.actorRole === 'SYSTEM_AI' ? 'text-primary' : 'text-on-surface'
                    }`}
                  >
                    {log.actor}
                  </td>
                  <td className="py-3 px-3 font-label text-label-md text-on-surface tabular-nums whitespace-nowrap">
                    {log.targetCode}
                  </td>
                  <td className="py-3 px-3 font-body text-body-sm text-on-surface">
                    {log.summary}
                  </td>
                  <td className="py-3 px-3">
                    <StatusBadge
                      label={log.sensitivity === 'HIGH' ? 'Nhạy cảm cao' : 'Thông thường'}
                      tone={log.sensitivity === 'HIGH' ? 'warning' : 'success'}
                      icon={log.sensitivity === 'HIGH' ? 'shield' : 'check_circle'}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
