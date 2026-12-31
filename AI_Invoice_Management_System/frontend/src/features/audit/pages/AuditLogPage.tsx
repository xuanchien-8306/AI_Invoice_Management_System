import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/context/AuthContext';
import { ApiError } from '../../../services/api/apiClient';
import {
  auditApi,
  type AuditLogDto,
  type HashChainVerificationDto,
} from '../../../services/api/reportingAuditNotificationApi';
import { formatDate } from '../../../utils/format';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { StatusBadge } from '../../../components/ui/Badge';
import { Modal } from '../../../components/ui/Modal';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { useToast } from '../../../components/ui/Toast';

export function AuditLogPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const canAdminAudit = user?.role === 'ADMIN' || user?.role === 'MANAGER';

  const [logs, setLogs] = useState<AuditLogDto[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [query, setQuery] = useState('');
  const [entityType, setEntityType] = useState('');
  const [sensitivityLevel, setSensitivityLevel] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [selectedLog, setSelectedLog] = useState<AuditLogDto | null>(null);
  const [chainResult, setChainResult] = useState<HashChainVerificationDto | null>(null);
  const [verifying, setVerifying] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLogs = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await auditApi.listAuditLogs({
        query: query.trim() || undefined,
        entityType: entityType || undefined,
        sensitivityLevel: sensitivityLevel || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        page,
        size: 20,
      });
      setLogs(res.items);
      setTotalElements(res.totalElements);
      setTotalPages(res.totalPages);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không tải được Nhật ký kiểm toán.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, query, entityType, sensitivityLevel, fromDate, toDate, page]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const handleVerifyChain = async () => {
    setVerifying(true);
    try {
      const res = await auditApi.verifyChain();
      setChainResult(res);
      showToast(res.message, res.valid ? 'success' : 'error');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Không thể xác minh chuỗi băm', 'error');
    } finally {
      setVerifying(false);
    }
  };

  const handleExport = async () => {
    try {
      await auditApi.exportCsv({
        query: query.trim() || undefined,
        entityType: entityType || undefined,
        sensitivityLevel: sensitivityLevel || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
      showToast('Đã xuất Nhật ký kiểm toán ra file CSV (UTF-8 BOM)', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Xuất CSV thất bại', 'error');
    }
  };

  const clearFilters = () => {
    setQuery('');
    setEntityType('');
    setSensitivityLevel('');
    setFromDate('');
    setToDate('');
    setPage(0);
  };

  if (!isAuthenticated) {
    return (
      <EmptyState
        icon="lock"
        title="Vui lòng đăng nhập"
        description="Đăng nhập để tra cứu Nhật ký kiểm toán (Audit Log)."
        action={<Button onClick={() => navigate('/login')}>Đăng nhập</Button>}
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-md text-on-surface">
            Nhật ký kiểm toán (Audit Log — {totalElements})
          </h2>
          <p className="font-body text-body-sm text-on-surface-muted">
            Bản ghi bất biến (append-only, chuỗi băm SHA-256).{' '}
            {user?.role === 'ACCOUNTANT' && 'Bạn đang xem các thao tác do chính mình thực hiện.'}
          </p>
        </div>
        {canAdminAudit && (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon="verified_user" loading={verifying} onClick={handleVerifyChain}>
              Xác minh chuỗi băm SHA-256
            </Button>
            <Button variant="secondary" icon="download" onClick={handleExport}>
              Xuất CSV
            </Button>
          </div>
        )}
      </section>

      {chainResult && (
        <div
          className={`p-3.5 rounded-lg border text-body-sm ${
            chainResult.valid
              ? 'border-success bg-success-soft/30 text-on-surface'
              : 'border-error bg-error-soft/30 text-error'
          }`}
        >
          <strong>Kết quả kiểm tra toàn vẹn:</strong> {chainResult.message} (Đã kiểm tra {chainResult.totalChecked} bản ghi).
        </div>
      )}

      <Card className="flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs text-on-surface-muted mb-1">Tìm kiếm</label>
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            placeholder="Hành động, mã đối tượng, lý do..."
            className="w-full h-9 px-2.5 rounded-md bg-surface border border-outline-subtle text-body-sm"
          />
        </div>
        <div>
          <label className="block text-xs text-on-surface-muted mb-1">Phân hệ</label>
          <select
            value={entityType}
            onChange={(e) => {
              setEntityType(e.target.value);
              setPage(0);
            }}
            className="h-9 px-2.5 rounded-md bg-surface border border-outline-subtle text-body-sm"
          >
            <option value="">Tất cả</option>
            <option value="INVOICE">INVOICE</option>
            <option value="APPROVAL">APPROVAL</option>
            <option value="PAYMENT">PAYMENT</option>
            <option value="AI_EXTRACTION">AI_EXTRACTION</option>
            <option value="RECONCILIATION">RECONCILIATION</option>
            <option value="SUPPLIER">SUPPLIER</option>
            <option value="SETTINGS">SETTINGS</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-on-surface-muted mb-1">Mức nhạy cảm</label>
          <select
            value={sensitivityLevel}
            onChange={(e) => {
              setSensitivityLevel(e.target.value);
              setPage(0);
            }}
            className="h-9 px-2.5 rounded-md bg-surface border border-outline-subtle text-body-sm"
          >
            <option value="">Tất cả</option>
            <option value="NORMAL">NORMAL</option>
            <option value="HIGH_SENSITIVITY">HIGH_SENSITIVITY</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-on-surface-muted mb-1">Từ ngày</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(0);
            }}
            className="h-9 px-2.5 rounded-md bg-surface border border-outline-subtle text-body-sm"
          />
        </div>
        <div>
          <label className="block text-xs text-on-surface-muted mb-1">Đến ngày</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(0);
            }}
            className="h-9 px-2.5 rounded-md bg-surface border border-outline-subtle text-body-sm"
          />
        </div>
        <Button variant="ghost" icon="filter_alt_off" onClick={clearFilters}>
          Xóa lọc
        </Button>
      </Card>

      {loading ? (
        <LoadingState message="Đang tải nhật ký kiểm toán..." />
      ) : error ? (
        <ErrorState description={error} onRetry={loadLogs} />
      ) : logs.length === 0 ? (
        <EmptyState icon="history" title="Chưa có bản ghi nhật ký phù hợp" description="Thử thay đổi bộ lọc tìm kiếm." />
      ) : (
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-subtle bg-surface text-xs text-on-surface-muted">
                  <th className="py-2.5 px-3">ID / Thời điểm</th>
                  <th className="py-2.5 px-3">Người thực hiện</th>
                  <th className="py-2.5 px-3">Phân hệ & Hành động</th>
                  <th className="py-2.5 px-3">Mức nhạy cảm</th>
                  <th className="py-2.5 px-3">Lý do / Ghi chú</th>
                  <th className="py-2.5 px-3 text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-subtle text-body-sm">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-surface">
                    <td className="py-2.5 px-3 tabular-nums">
                      <div className="font-label">#{log.id}</div>
                      <div className="text-xs text-on-surface-muted">{formatDate(log.createdAt)}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div>{log.actorName}</div>
                      <div className="text-xs text-on-surface-muted">{log.actorRole ?? 'SYSTEM'}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-label">{log.action}</div>
                      <div className="text-xs text-on-surface-muted font-mono">
                        {log.entityType} · {log.entityId.slice(0, 14)}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusBadge
                        label={log.sensitivityLevel === 'HIGH_SENSITIVITY' ? 'Nhạy cảm cao' : 'Thông thường'}
                        tone={log.sensitivityLevel === 'HIGH_SENSITIVITY' ? 'error' : 'neutral'}
                      />
                    </td>
                    <td className="py-2.5 px-3 max-w-xs truncate text-on-surface-muted">{log.reason ?? '—'}</td>
                    <td className="py-2.5 px-3 text-right">
                      <Button size="sm" variant="secondary" onClick={() => setSelectedLog(log)}>
                        Xem JSON
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-outline-subtle">
              <span className="text-xs text-on-surface-muted">
                Trang {page + 1} / {totalPages} ({totalElements} bản ghi)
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
        open={selectedLog !== null}
        onClose={() => setSelectedLog(null)}
        title={selectedLog ? `Chi tiết Audit Log #${selectedLog.id} — ${selectedLog.action}` : ''}
        size="lg"
      >
        {selectedLog && (
          <div className="flex flex-col gap-3 text-xs">
            <div className="grid grid-cols-2 gap-2 p-3 rounded-md bg-surface border border-outline-subtle">
              <div><strong>Người thực hiện:</strong> {selectedLog.actorName} ({selectedLog.actorRole})</div>
              <div><strong>Đối tượng:</strong> {selectedLog.entityType} / {selectedLog.entityId}</div>
              <div className="col-span-2 font-mono break-all"><strong>Prev Hash:</strong> {selectedLog.prevHash}</div>
              <div className="col-span-2 font-mono break-all"><strong>Record Hash:</strong> {selectedLog.recordHash}</div>
            </div>
            {selectedLog.reason && (
              <div>
                <strong>Lý do / Ghi chú:</strong> {selectedLog.reason}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <div className="font-label text-on-surface-muted mb-1">Dữ liệu trước (Before JSON)</div>
                <pre className="p-2.5 rounded bg-surface border border-outline-subtle max-h-60 overflow-auto whitespace-pre-wrap break-all font-mono">
                  {selectedLog.beforeJson ?? 'null'}
                </pre>
              </div>
              <div>
                <div className="font-label text-on-surface-muted mb-1">Dữ liệu sau (After JSON)</div>
                <pre className="p-2.5 rounded bg-surface border border-outline-subtle max-h-60 overflow-auto whitespace-pre-wrap break-all font-mono">
                  {selectedLog.afterJson ?? 'null'}
                </pre>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
