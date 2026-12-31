import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/context/AuthContext';
import { ApiError } from '../../../services/api/apiClient';
import { invoiceApi, type InvoiceDetailDto } from '../../../services/api/invoiceApi';
import {
  aiReconciliationApi,
  MOCK_AI_SCENARIOS,
  type AiExtractionDto,
} from '../../../services/api/aiReconciliationApi';
import { formatDate, formatVnd } from '../../../utils/format';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { ProcessingStatusBadge, StatusBadge } from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { useToast } from '../../../components/ui/Toast';

const FIELD_LABELS: Record<string, string> = {
  invoiceSeries: 'Ký hiệu hóa đơn',
  invoiceNumber: 'Số hóa đơn',
  issueDate: 'Ngày lập hóa đơn',
  dueDate: 'Ngày đến hạn',
  sellerName: 'Tên nhà cung cấp',
  sellerTaxCode: 'Mã số thuế người bán',
  sellerAddress: 'Địa chỉ nhà cung cấp',
  sellerBankAccount: 'Số tài khoản người bán',
  buyerName: 'Tên đơn vị mua',
  buyerTaxCode: 'Mã số thuế người mua',
  subtotal: 'Tiền hàng trước thuế',
  vatAmount: 'Tiền thuế GTGT',
  totalAmount: 'Tổng tiền thanh toán',
};

export function AiResultPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const isAccountant = user?.role === 'ACCOUNTANT';

  const [invoice, setInvoice] = useState<InvoiceDetailDto | null>(null);
  const [extraction, setExtraction] = useState<AiExtractionDto | null>(null);
  const [history, setHistory] = useState<AiExtractionDto[]>([]);
  const [scenario, setScenario] = useState('COMPLETE_VALID');
  const [loading, setLoading] = useState(true);
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!id || !isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const inv = await invoiceApi.getInvoice(id);
      setInvoice(inv);
      try {
        const [latest, hist] = await Promise.all([
          aiReconciliationApi.getLatestExtraction(id),
          aiReconciliationApi.getExtractionHistory(id),
        ]);
        setExtraction(latest);
        setHistory(hist);
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          setExtraction(null);
          setHistory([]);
        } else {
          throw err;
        }
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không tải được dữ liệu trích xuất AI.');
    } finally {
      setLoading(false);
    }
  }, [id, isAuthenticated]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRunExtraction = async () => {
    if (!id) return;
    setExtracting(true);
    try {
      const res = await aiReconciliationApi.triggerExtraction(id, { scenario });
      setExtraction(res);
      showToast(
        res.jobStatus === 'SUCCEEDED'
          ? 'Đã hoàn tất trích xuất AI (Mock AI — dữ liệu giả lập)'
          : `Trích xuất AI thất bại: ${res.errorMessage ?? res.errorCode}`,
        res.jobStatus === 'SUCCEEDED' ? 'success' : 'error',
      );
      await loadData();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Không thể chạy trích xuất AI', 'error');
    } finally {
      setExtracting(false);
    }
  };

  const handleMarkEvaluation = async (fieldName: string, confirmedValue: string | null) => {
    if (!id) return;
    try {
      await aiReconciliationApi.evaluateFields(id, [{ fieldName, confirmedValue }]);
      showToast(`Đã ghi nhận đánh giá cho trường ${FIELD_LABELS[fieldName] ?? fieldName}`, 'success');
      await loadData();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Không lưu được đánh giá', 'error');
    }
  };

  if (!isAuthenticated) {
    return (
      <EmptyState
        icon="lock"
        title="Vui lòng đăng nhập"
        description="Đăng nhập để xem kết quả trích xuất AI của hóa đơn."
        action={<Button onClick={() => navigate('/login')}>Đăng nhập</Button>}
      />
    );
  }

  if (loading) return <LoadingState message="Đang tải kết quả trích xuất AI..." />;
  if (error || !invoice) {
    return <ErrorState description={error || 'Không tìm thấy hóa đơn.'} onRetry={loadData} />;
  }

  const data = extraction?.extractedData;
  const rows = data
    ? [
        { key: 'invoiceSeries', aiVal: data.invoiceSeries, currentVal: invoice.invoiceSeries },
        { key: 'invoiceNumber', aiVal: data.invoiceNumber, currentVal: invoice.invoiceNumber },
        { key: 'issueDate', aiVal: data.issueDate, currentVal: invoice.issueDate },
        { key: 'dueDate', aiVal: data.dueDate, currentVal: invoice.dueDate },
        { key: 'sellerName', aiVal: data.sellerName, currentVal: invoice.sellerNameRaw },
        { key: 'sellerTaxCode', aiVal: data.sellerTaxCode, currentVal: invoice.sellerTaxCode },
        { key: 'sellerAddress', aiVal: data.sellerAddress, currentVal: invoice.sellerAddressRaw },
        { key: 'sellerBankAccount', aiVal: data.sellerBankAccount, currentVal: invoice.sellerBankAccountRaw },
        { key: 'buyerTaxCode', aiVal: data.buyerTaxCode, currentVal: invoice.buyerTaxCode },
        { key: 'subtotal', aiVal: data.subtotal != null ? formatVnd(data.subtotal) : null, currentVal: formatVnd(invoice.subtotal) },
        { key: 'vatAmount', aiVal: data.vatAmount != null ? formatVnd(data.vatAmount) : null, currentVal: formatVnd(invoice.vatAmount) },
        { key: 'totalAmount', aiVal: data.totalAmount != null ? formatVnd(data.totalAmount) : null, currentVal: formatVnd(invoice.totalAmount) },
      ]
    : [];

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-headline text-headline-md text-on-surface">
              Kết quả trích xuất AI — {invoice.invoiceSeries ? `${invoice.invoiceSeries} / ${invoice.invoiceNumber ?? '—'}` : `HĐ #${invoice.id.slice(0, 8)}`}
            </h2>
            <ProcessingStatusBadge status={invoice.processingStatus} />
            {extraction?.simulated && (
              <StatusBadge label="MOCK AI — Dữ liệu giả lập" tone="warning" icon="science" />
            )}
          </div>
          <p className="font-body text-body-sm text-on-surface-muted">
            Nhà cung cấp AI: <strong>{extraction?.provider ?? 'MOCK_AI'}</strong> (Adapter Pattern — hỗ trợ chuyển sang PaddleOCR / Gemini / OpenAI).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {isAccountant && (
            <>
              <select
                value={scenario}
                onChange={(e) => setScenario(e.target.value)}
                aria-label="Kịch bản Mock AI"
                className="h-9 px-3 rounded-md bg-surface-card border border-outline-subtle text-body-sm text-on-surface"
              >
                {MOCK_AI_SCENARIOS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
              <Button variant="secondary" icon="auto_awesome" loading={extracting} onClick={handleRunExtraction}>
                {extraction ? 'Chạy lại AI' : 'Yêu cầu AI trích xuất'}
              </Button>
            </>
          )}
          <Button icon="splitscreen" onClick={() => navigate(`/invoices/${invoice.id}`)}>
            Vào màn hình rà soát Split-Screen
          </Button>
        </div>
      </section>

      {extraction?.legalNotice && (
        <div className="p-3.5 rounded-lg border border-warning bg-warning-soft/40 text-body-sm text-on-surface">
          <strong>Lưu ý nghiệp vụ:</strong> {extraction.legalNotice}
        </div>
      )}

      {!extraction ? (
        <EmptyState
          icon="auto_awesome"
          title="Chưa có lượt trích xuất AI nào"
          description="Nhấn 'Yêu cầu AI trích xuất' để Mock AI phân tích cấu trúc hóa đơn. Kết quả sẽ không tự động ghi đè dữ liệu hóa đơn hiện tại."
          action={
            isAccountant ? (
              <Button icon="auto_awesome" loading={extracting} onClick={handleRunExtraction}>
                Yêu cầu AI trích xuất
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-muted">Trạng thái Job</span>
              <span className="font-headline text-headline-lg text-on-surface">{extraction.jobStatus}</span>
            </Card>
            <Card className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-muted">Độ tin cậy trung bình</span>
              <span className="font-headline text-headline-lg tabular-nums text-primary">
                {extraction.avgConfidence != null ? `${Math.round(extraction.avgConfidence * 100)}%` : '—'}
              </span>
            </Card>
            <Card className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-muted">Lần trích xuất</span>
              <span className="font-headline text-headline-lg tabular-nums text-on-surface">
                Lần #{extraction.attemptNo} ({history.length} lịch sử)
              </span>
            </Card>
            <Card className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-muted">Thời gian xử lý</span>
              <span className="font-headline text-headline-lg tabular-nums text-on-surface">
                {extraction.processingMs != null ? `${extraction.processingMs} ms` : '—'}
              </span>
            </Card>
          </div>

          {extraction.jobStatus === 'FAILED' ? (
            <ErrorState
              title={`Trích xuất thất bại (${extraction.errorCode ?? 'AI_ERROR'})`}
              description={extraction.errorMessage ?? 'Đã xảy ra lỗi trong quá trình trích xuất AI. Dữ liệu hóa đơn gốc vẫn được giữ nguyên.'}
              onRetry={isAccountant ? handleRunExtraction : undefined}
            />
          ) : (
            <Card className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-title text-title-lg text-on-surface">
                  So sánh dữ liệu AI đề xuất & dữ liệu hóa đơn hiện tại
                </h3>
                <div className="flex gap-2 flex-wrap">
                  {extraction.imageQualityWarnings.map((w) => (
                    <StatusBadge key={w} label={w} tone="warning" icon="warning" />
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-outline-subtle bg-surface">
                      <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">Trường dữ liệu</th>
                      <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">Giá trị AI đề xuất</th>
                      <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">Giá trị hiện tại</th>
                      <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted w-48">Độ tin cậy</th>
                      <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">Đánh giá</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-subtle">
                    {rows.map((row) => {
                      const entry = extraction.confidenceMap[row.key];
                      const pct = entry ? Math.round(entry.score * 100) : 0;
                      const isMissing = !row.aiVal;
                      const tone = isMissing || pct < 60 ? 'error' : pct < 85 ? 'warning' : 'success';
                      const label = isMissing ? 'Thiếu dữ liệu' : pct >= 85 ? 'Tin cậy cao' : 'Cần kiểm tra';
                      return (
                        <tr key={row.key} className="hover:bg-surface">
                          <td className="py-2.5 px-3 font-label text-label-md text-on-surface">
                            {FIELD_LABELS[row.key] ?? row.key}
                          </td>
                          <td className="py-2.5 px-3 font-body text-body-sm text-on-surface">
                            {row.aiVal ?? <span className="text-error italic">Không xác định (null)</span>}
                          </td>
                          <td className="py-2.5 px-3 font-body text-body-sm text-on-surface-muted">
                            {row.currentVal ?? '—'}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-2 rounded-full bg-surface-subtle overflow-hidden">
                                <div
                                  className={`h-full ${tone === 'success' ? 'bg-success' : tone === 'warning' ? 'bg-warning' : 'bg-error'}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="font-label text-label-md tabular-nums w-10 text-right">{pct}%</span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2">
                              <StatusBadge label={label} tone={tone} />
                              {isAccountant && row.aiVal && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleMarkEvaluation(row.key, row.aiVal)}
                                >
                                  Đúng
                                </Button>
                              )}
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

          {history.length > 0 && (
            <Card className="flex flex-col gap-3">
              <h3 className="font-title text-title-md text-on-surface">Lịch sử các lượt trích xuất AI</h3>
              <div className="flex flex-col gap-2">
                {history.map((h) => (
                  <div
                    key={h.jobId}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-md bg-surface border border-outline-subtle text-body-sm"
                  >
                    <div className="flex items-center gap-2">
                      <StatusBadge
                        label={`Lần #${h.attemptNo} • ${h.jobStatus}`}
                        tone={h.jobStatus === 'SUCCEEDED' ? 'success' : 'error'}
                      />
                      <span className="text-on-surface">{h.provider} ({h.modelName})</span>
                    </div>
                    <div className="text-on-surface-muted tabular-nums">
                      {h.avgConfidence != null ? `Tin cậy TB: ${Math.round(h.avgConfidence * 100)}% • ` : ''}
                      {formatDate(h.createdAt)}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
