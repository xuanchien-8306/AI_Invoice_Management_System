import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/context/AuthContext';
import { ApiError } from '../../../services/api/apiClient';
import {
  aiReconciliationApi,
  type AlertSeverity,
  type AlertStatus,
  type BlockingPolicy,
  type ReconciliationAlertDto,
} from '../../../services/api/aiReconciliationApi';
import { formatDate, formatVnd } from '../../../utils/format';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { StatusBadge } from '../../../components/ui/Badge';
import { Modal } from '../../../components/ui/Modal';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { useToast } from '../../../components/ui/Toast';

const SEVERITY_META: Record<AlertSeverity, { label: string; tone: 'error' | 'warning' | 'primary' }> = {
  CRITICAL: { label: 'Nghiêm trọng', tone: 'error' },
  WARNING: { label: 'Cảnh báo', tone: 'warning' },
  INFO: { label: 'Thông tin', tone: 'primary' },
};

const POLICY_META: Record<BlockingPolicy, { label: string; tone: 'error' | 'warning' | 'neutral' }> = {
  HARD_BLOCK: { label: 'Chặn cứng', tone: 'error' },
  SOFT_OVERRIDE: { label: 'Cần giải trình', tone: 'warning' },
  NON_BLOCKING: { label: 'Không chặn', tone: 'neutral' },
};

const STATUS_META: Record<AlertStatus, { label: string; tone: 'warning' | 'primary' | 'success' }> = {
  OPEN: { label: 'Chưa xử lý', tone: 'warning' },
  ACKNOWLEDGED: { label: 'Đã xác nhận đọc', tone: 'primary' },
  OVERRIDDEN: { label: 'Đã giải trình', tone: 'primary' },
  RESOLVED: { label: 'Đã khắc phục', tone: 'success' },
};

export function ReconciliationAlertsPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const isAccountant = user?.role === 'ACCOUNTANT';

  const [alerts, setAlerts] = useState<ReconciliationAlertDto[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [query, setQuery] = useState('');
  const [severity, setSeverity] = useState<AlertSeverity | ''>('');
  const [status, setStatus] = useState<AlertStatus | ''>('');
  const [blockingPolicy, setBlockingPolicy] = useState<BlockingPolicy | ''>('');

  const [selectedAlert, setSelectedAlert] = useState<ReconciliationAlertDto | null>(null);
  const [handleReason, setHandleReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAlerts = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await aiReconciliationApi.listAlerts({
        query: query.trim() || undefined,
        severity,
        status,
        blockingPolicy,
        page,
        size: 15,
      });
      setAlerts(res.items);
      setTotalElements(res.totalElements);
      setTotalPages(res.totalPages);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không tải được danh sách cảnh báo đối soát.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, query, severity, status, blockingPolicy, page]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const clearFilters = () => {
    setQuery('');
    setSeverity('');
    setStatus('');
    setBlockingPolicy('');
    setPage(0);
  };

  const handleResolveAlert = async (alert: ReconciliationAlertDto, action: 'ACKNOWLEDGE' | 'OVERRIDE') => {
    setSubmitting(true);
    try {
      await aiReconciliationApi.handleAlert(alert.alertId, {
        action,
        reason: handleReason.trim() || undefined,
      });
      showToast(
        action === 'OVERRIDE'
          ? 'Đã ghi nhận giải trình (SOFT_OVERRIDE) cho cảnh báo'
          : 'Đã xác nhận đã đọc cảnh báo đối soát',
        'success',
      );
      setSelectedAlert(null);
      setHandleReason('');
      await loadAlerts();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Xử lý cảnh báo thất bại', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <EmptyState
        icon="lock"
        title="Vui lòng đăng nhập"
        description="Đăng nhập bằng tài khoản Kế toán hoặc Quản lý để theo dõi cảnh báo đối soát."
        action={<Button onClick={() => navigate('/login')}>Đăng nhập</Button>}
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="font-headline text-headline-md text-on-surface">
            Cảnh báo đối soát 3 lớp ({totalElements})
          </h2>
          <p className="font-body text-body-sm text-on-surface-muted">
            Theo dõi sai lệch công thức, thuế GTGT, hóa đơn trùng (Hard/Soft Duplicate) và đối chiếu hồ sơ nhà cung cấp.
          </p>
        </div>
      </section>

      <Card className="flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[200px]">
          <label className="block font-label text-label-md text-on-surface-muted mb-1">Tìm kiếm</label>
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            placeholder="Mã quy tắc, nội dung cảnh báo, tên trường..."
            className="w-full h-9 px-3 rounded-md bg-surface border border-outline-subtle text-body-sm text-on-surface"
          />
        </div>
        <div className="w-40">
          <label className="block font-label text-label-md text-on-surface-muted mb-1">Mức độ</label>
          <select
            value={severity}
            onChange={(e) => {
              setSeverity(e.target.value as AlertSeverity | '');
              setPage(0);
            }}
            className="w-full h-9 px-3 rounded-md bg-surface border border-outline-subtle text-body-sm text-on-surface"
          >
            <option value="">Tất cả</option>
            <option value="CRITICAL">Nghiêm trọng</option>
            <option value="WARNING">Cảnh báo</option>
            <option value="INFO">Thông tin</option>
          </select>
        </div>
        <div className="w-44">
          <label className="block font-label text-label-md text-on-surface-muted mb-1">Trạng thái</label>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as AlertStatus | '');
              setPage(0);
            }}
            className="w-full h-9 px-3 rounded-md bg-surface border border-outline-subtle text-body-sm text-on-surface"
          >
            <option value="">Tất cả</option>
            <option value="OPEN">Chưa xử lý</option>
            <option value="ACKNOWLEDGED">Đã xác nhận đọc</option>
            <option value="OVERRIDDEN">Đã giải trình</option>
            <option value="RESOLVED">Đã khắc phục</option>
          </select>
        </div>
        <div className="w-44">
          <label className="block font-label text-label-md text-on-surface-muted mb-1">Chính sách chặn</label>
          <select
            value={blockingPolicy}
            onChange={(e) => {
              setBlockingPolicy(e.target.value as BlockingPolicy | '');
              setPage(0);
            }}
            className="w-full h-9 px-3 rounded-md bg-surface border border-outline-subtle text-body-sm text-on-surface"
          >
            <option value="">Tất cả</option>
            <option value="HARD_BLOCK">Chặn cứng</option>
            <option value="SOFT_OVERRIDE">Cần giải trình</option>
            <option value="NON_BLOCKING">Không chặn</option>
          </select>
        </div>
        <Button variant="ghost" icon="filter_alt_off" onClick={clearFilters}>
          Xóa bộ lọc
        </Button>
      </Card>

      {loading ? (
        <LoadingState message="Đang tải danh sách cảnh báo đối soát..." />
      ) : error ? (
        <ErrorState description={error} onRetry={loadAlerts} />
      ) : alerts.length === 0 ? (
        <EmptyState
          icon="verified"
          title="Không có cảnh báo đối soát phù hợp"
          description="Chưa có sai lệch nào được ghi nhận hoặc không có kết quả khớp bộ lọc hiện tại."
        />
      ) : (
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-subtle bg-surface">
                  <th className="py-3 px-4 font-label text-label-md text-on-surface-muted">Hóa đơn</th>
                  <th className="py-3 px-4 font-label text-label-md text-on-surface-muted">Quy tắc & Mức độ</th>
                  <th className="py-3 px-4 font-label text-label-md text-on-surface-muted">Nội dung sai lệch</th>
                  <th className="py-3 px-4 font-label text-label-md text-on-surface-muted">Trạng thái</th>
                  <th className="py-3 px-4 font-label text-label-md text-on-surface-muted text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-subtle">
                {alerts.map((a) => {
                  const sev = SEVERITY_META[a.severity];
                  const pol = POLICY_META[a.blockingPolicy];
                  const st = STATUS_META[a.status];
                  return (
                    <tr key={a.alertId} className="hover:bg-surface">
                      <td className="py-3 px-4 text-body-sm">
                        <button
                          type="button"
                          onClick={() => navigate(`/invoices/${a.invoiceId}`)}
                          className="font-label text-primary hover:underline text-left"
                        >
                          {a.invoiceSeries ? `${a.invoiceSeries} / ${a.invoiceNumber ?? '—'}` : `#${a.invoiceId.slice(0, 8)}`}
                        </button>
                        <div className="text-on-surface-muted text-xs">
                          {a.sellerName ?? 'Chưa gắn NCC'} {a.totalAmount != null ? `• ${formatVnd(a.totalAmount)}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <StatusBadge label={sev.label} tone={sev.tone} />
                            <StatusBadge label={pol.label} tone={pol.tone} />
                          </div>
                          <span className="text-xs text-on-surface-muted font-mono">{a.ruleCode}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-body-sm text-on-surface max-w-md">{a.message}</td>
                      <td className="py-3 px-4">
                        <StatusBadge label={st.label} tone={st.tone} />
                        {a.handledByName && (
                          <div className="text-xs text-on-surface-muted mt-1">
                            {a.handledByName} • {a.handledAt ? formatDate(a.handledAt) : ''}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setSelectedAlert(a);
                              setHandleReason(a.overrideReason ?? '');
                            }}
                          >
                            Chi tiết
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => navigate(`/invoices/${a.invoiceId}`)}>
                            Mở HĐ
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-outline-subtle">
              <span className="text-body-sm text-on-surface-muted">
                Trang {page + 1} / {totalPages} ({totalElements} cảnh báo)
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={page <= 0} onClick={() => setPage((p) => p - 1)}>
                  Trước
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Sau
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      <Modal
        open={selectedAlert !== null}
        title={selectedAlert ? `Chi tiết cảnh báo: ${selectedAlert.ruleCode}` : ''}
        onClose={() => setSelectedAlert(null)}
      >
        {selectedAlert && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              <StatusBadge label={SEVERITY_META[selectedAlert.severity].label} tone={SEVERITY_META[selectedAlert.severity].tone} />
              <StatusBadge label={POLICY_META[selectedAlert.blockingPolicy].label} tone={POLICY_META[selectedAlert.blockingPolicy].tone} />
              <StatusBadge label={STATUS_META[selectedAlert.status].label} tone={STATUS_META[selectedAlert.status].tone} />
            </div>
            <p className="text-body-sm text-on-surface">{selectedAlert.message}</p>

            {Object.keys(selectedAlert.details ?? {}).length > 0 && (
              <div className="p-3 rounded-md bg-surface border border-outline-subtle text-xs">
                <div className="font-label text-on-surface-muted mb-1.5">Dữ liệu đối chiếu (Expected vs Actual)</div>
                <pre className="whitespace-pre-wrap break-all font-mono text-on-surface">
                  {JSON.stringify(selectedAlert.details, null, 2)}
                </pre>
              </div>
            )}

            {selectedAlert.handledByName && (
              <div className="p-3 rounded-md bg-primary-soft/30 text-body-sm">
                <strong>Người xử lý:</strong> {selectedAlert.handledByName} ({selectedAlert.handledAt ? formatDate(selectedAlert.handledAt) : '—'})
                {selectedAlert.overrideReason && (
                  <div className="mt-1">
                    <strong>Ghi chú / Giải trình:</strong> {selectedAlert.overrideReason}
                  </div>
                )}
              </div>
            )}

            {isAccountant && selectedAlert.status === 'OPEN' && selectedAlert.blockingPolicy !== 'HARD_BLOCK' && (
              <div className="flex flex-col gap-2 pt-2 border-t border-outline-subtle">
                <label className="font-label text-label-md text-on-surface">
                  {selectedAlert.blockingPolicy === 'SOFT_OVERRIDE'
                    ? 'Lý do giải trình bắt buộc (tối thiểu 10 ký tự)'
                    : 'Ghi chú xác nhận (không bắt buộc)'}
                </label>
                <textarea
                  rows={3}
                  value={handleReason}
                  onChange={(e) => setHandleReason(e.target.value)}
                  placeholder="Nhập lý do hoặc ghi chú kiểm tra của kế toán..."
                  className="w-full p-2.5 rounded-md bg-surface border border-outline-subtle text-body-sm text-on-surface"
                />
                <div className="flex justify-end gap-2">
                  {selectedAlert.blockingPolicy === 'SOFT_OVERRIDE' ? (
                    <Button
                      loading={submitting}
                      onClick={() => handleResolveAlert(selectedAlert, 'OVERRIDE')}
                    >
                      Xác nhận giải trình (Override)
                    </Button>
                  ) : (
                    <Button
                      loading={submitting}
                      onClick={() => handleResolveAlert(selectedAlert, 'ACKNOWLEDGE')}
                    >
                      Xác nhận đã đọc
                    </Button>
                  )}
                </div>
              </div>
            )}

            {selectedAlert.blockingPolicy === 'HARD_BLOCK' && selectedAlert.status === 'OPEN' && (
              <div className="p-3 rounded-md border border-error bg-error-soft/30 text-body-sm text-on-surface">
                Cảnh báo chặn cứng (<strong>HARD_BLOCK</strong>) không thể bỏ qua. Vui lòng mở hóa đơn để sửa dữ liệu gốc.
              </div>
            )}

            <div className="flex justify-end">
              <Button variant="secondary" onClick={() => navigate(`/invoices/${selectedAlert.invoiceId}`)}>
                Mở hóa đơn liên quan
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
