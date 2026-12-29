import { useNavigate, useParams } from 'react-router-dom';
import { useAppStore } from '../../../services/mock/mockStore';
import { formatDate, formatVnd } from '../../../utils/format';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { ProcessingStatusBadge, StatusBadge } from '../../../components/ui/Badge';
import { useToast } from '../../../components/ui/Toast';

export function AiResultPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { invoices } = useAppStore();
  const { showToast } = useToast();

  const invoice = invoices.find((i) => i.id === id) ?? invoices[0];

  const extractedFields = [
    { field: 'Số hóa đơn', value: invoice.invoiceNumber, confidence: 99 },
    { field: 'Ký hiệu hóa đơn', value: invoice.invoiceSeries, confidence: 98 },
    { field: 'Tên nhà cung cấp', value: invoice.supplierName, confidence: 96 },
    {
      field: 'Mã số thuế người bán',
      value: invoice.supplierTaxCode,
      confidence: invoice.processingStatus === 'AI_FAILED' ? 54 : 97,
    },
    { field: 'Mã số thuế người mua', value: invoice.buyerTaxCode, confidence: 99 },
    { field: 'Ngày lập hóa đơn', value: formatDate(invoice.issueDate), confidence: 95 },
    { field: 'Tiền hàng trước thuế', value: formatVnd(invoice.subtotal), confidence: 92 },
    { field: 'Thuế GTGT (VAT)', value: formatVnd(invoice.vatAmount), confidence: 91 },
    { field: 'Tổng tiền thanh toán', value: formatVnd(invoice.totalAmount), confidence: 94 },
  ];

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <h2 className="font-headline text-headline-md text-on-surface">
              Tiến trình đọc và kiểm tra hóa đơn {invoice.code}
            </h2>
            <ProcessingStatusBadge status={invoice.processingStatus} />
          </div>
          <p className="font-body text-body-sm text-on-surface-muted">
            Nhà cung cấp AI: <strong>{invoice.aiProvider}</strong> (Adapter Pattern — hỗ trợ chuyển
            sang PaddleOCR / Gemini / OpenAI).
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            icon="refresh"
            onClick={() =>
              showToast('Đã gửi yêu cầu đọc lại bằng Mock AI', 'info', 'Kết quả sẽ cập nhật ngay.')
            }
          >
            Thử đọc lại AI
          </Button>
          <Button icon="splitscreen" onClick={() => navigate(`/invoices/${invoice.id}`)}>
            Vào màn hình rà soát
          </Button>
        </div>
      </section>

      {/* Pipeline Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { label: 'Độ tin cậy trung bình', value: `${invoice.aiConfidence}%`, tone: invoice.aiConfidence >= 90 ? 'text-success' : 'text-warning' },
          { label: 'Số trang đã xử lý', value: `${invoice.filePages} trang`, tone: 'text-on-surface' },
          { label: 'Số cảnh báo đối soát', value: `${invoice.alerts.length} mục`, tone: invoice.alerts.length > 0 ? 'text-warning' : 'text-success' },
          { label: 'Thời gian trích xuất', value: '1,8 giây', tone: 'text-on-surface' },
        ].map((kpi) => (
          <Card key={kpi.label} className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-muted">{kpi.label}</span>
            <span className={`font-headline text-headline-lg tabular-nums ${kpi.tone}`}>
              {kpi.value}
            </span>
          </Card>
        ))}
      </div>

      {/* Field-level confidence table */}
      <Card className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-title text-title-lg text-on-surface">
            Chi tiết trường dữ liệu AI trích xuất
          </h3>
          <StatusBadge label="Strict JSON Schema" tone="primary" icon="code" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-outline-subtle bg-surface">
                <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                  Trường dữ liệu
                </th>
                <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                  Giá trị AI đề xuất
                </th>
                <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted w-56">
                  Độ tin cậy (Confidence)
                </th>
                <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                  Đánh giá
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-subtle">
              {extractedFields.map((row) => {
                const tone =
                  row.confidence >= 90 ? 'success' : row.confidence >= 70 ? 'warning' : 'error';
                const barColor =
                  row.confidence >= 90
                    ? 'bg-success'
                    : row.confidence >= 70
                      ? 'bg-warning'
                      : 'bg-error';
                return (
                  <tr key={row.field} className="hover:bg-surface">
                    <td className="py-3 px-3 font-label text-label-md text-on-surface">
                      {row.field}
                    </td>
                    <td className="py-3 px-3 font-body text-body-sm text-on-surface tabular-nums">
                      {row.value}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 h-2 rounded-full bg-surface-subtle overflow-hidden">
                          <div
                            className={`h-full rounded-full ${barColor}`}
                            style={{ width: `${row.confidence}%` }}
                          />
                        </div>
                        <span className="font-label text-label-md tabular-nums w-10 text-right">
                          {row.confidence}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge
                        label={
                          tone === 'success'
                            ? 'Tin cậy cao'
                            : tone === 'warning'
                              ? 'Cần đối chiếu'
                              : 'Độ tin cậy thấp'
                        }
                        tone={tone}
                        icon={
                          tone === 'success'
                            ? 'check_circle'
                            : tone === 'warning'
                              ? 'warning'
                              : 'error'
                        }
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
