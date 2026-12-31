import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/context/AuthContext';
import { ApiError } from '../../../services/api/apiClient';
import {
  auditApi,
  type AuditLogDto,
  type HashChainVerificationDto,
} from '../../../services/api/reportingAuditNotificationApi';
import {
  buildHumanReadableDiff,
  cleanActorName,
  ENTITY_TYPE_LABELS,
  extractFriendlyObjectSubtitle,
  formatAuditDateTime,
  getActionMeta,
  getEntityTypeLabel,
  getRoleLabel,
} from '../auditFormatter';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { StatusBadge } from '../../../components/ui/Badge';
import { Modal } from '../../../components/ui/Modal';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { useToast } from '../../../components/ui/Toast';

const FILTER_ENTITY_OPTIONS = [
  'INVOICE',
  'INVOICE_FILE',
  'APPROVAL',
  'PAYMENT',
  'AI_EXTRACTION',
  'RECONCILIATION',
  'RECONCILIATION_ALERT',
  'SUPPLIER',
  'SUPPLIER_BANK_ACCOUNT',
  'COMPANY_PROFILE',
  'SYSTEM_CONFIG',
  'TAX_RATE',
  'EXPENSE_CATEGORY',
];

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
  const [showTechnical, setShowTechnical] = useState(false);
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
      setError(err instanceof ApiError ? err.message : 'Không tải được Nhật ký hoạt động.');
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
      showToast(err instanceof ApiError ? err.message : 'Không thể xác minh tính toàn vẹn nhật ký', 'error');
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
      showToast('Đã xuất Nhật ký hoạt động ra file CSV', 'success');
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

  const openLogDetail = (log: AuditLogDto) => {
    setSelectedLog(log);
    setShowTechnical(false);
  };

  if (!isAuthenticated) {
    return (
      <EmptyState
        icon="lock"
        title="Vui lòng đăng nhập"
        description="Đăng nhập để theo dõi Nhật ký hoạt động hệ thống."
        action={<Button onClick={() => navigate('/login')}>Đăng nhập</Button>}
      />
    );
  }

  const selectedMeta = selectedLog ? getActionMeta(selectedLog.action) : null;
  const selectedSubtitle = selectedLog ? extractFriendlyObjectSubtitle(selectedLog) : null;
  const selectedDiff = selectedLog ? buildHumanReadableDiff(selectedLog) : null;

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-md text-on-surface">
            Nhật ký hoạt động ({totalElements})
          </h2>
          <p className="font-body text-body-sm text-on-surface-muted">
            Ghi nhận đầy đủ lịch sử thao tác của người dùng (chỉ đọc, không thể chỉnh sửa hoặc xóa).{' '}
            {user?.role === 'ACCOUNTANT' && 'Bạn đang xem các hoạt động do chính mình thực hiện.'}
          </p>
        </div>
        {canAdminAudit && (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon="verified_user" loading={verifying} onClick={handleVerifyChain}>
              Kiểm tra toàn vẹn nhật ký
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
            placeholder="Tìm theo hành động, lý do, ghi chú..."
            className="w-full h-9 px-2.5 rounded-md bg-surface border border-outline-subtle text-body-sm"
          />
        </div>
        <div>
          <label className="block text-xs text-on-surface-muted mb-1">Đối tượng</label>
          <select
            value={entityType}
            onChange={(e) => {
              setEntityType(e.target.value);
              setPage(0);
            }}
            className="h-9 px-2.5 rounded-md bg-surface border border-outline-subtle text-body-sm"
          >
            <option value="">Tất cả đối tượng</option>
            {FILTER_ENTITY_OPTIONS.map((code) => (
              <option key={code} value={code}>
                {ENTITY_TYPE_LABELS[code] ?? code}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-on-surface-muted mb-1">Mức độ quan trọng</label>
          <select
            value={sensitivityLevel}
            onChange={(e) => {
              setSensitivityLevel(e.target.value);
              setPage(0);
            }}
            className="h-9 px-2.5 rounded-md bg-surface border border-outline-subtle text-body-sm"
          >
            <option value="">Tất cả mức độ</option>
            <option value="NORMAL">Hoạt động thông thường</option>
            <option value="HIGH_SENSITIVITY">Thao tác quan trọng</option>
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
          Xóa bộ lọc
        </Button>
      </Card>

      {loading ? (
        <LoadingState message="Đang tải nhật ký hoạt động..." />
      ) : error ? (
        <ErrorState description={error} onRetry={loadLogs} />
      ) : logs.length === 0 ? (
        <EmptyState icon="history" title="Chưa có hoạt động nào phù hợp" description="Thử mở rộng khoảng ngày hoặc xóa bộ lọc." />
      ) : (
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-subtle bg-surface text-xs text-on-surface-muted">
                  <th className="py-3 px-4">Thời gian</th>
                  <th className="py-3 px-4">Người thực hiện</th>
                  <th className="py-3 px-4">Hành động</th>
                  <th className="py-3 px-4">Đối tượng</th>
                  <th className="py-3 px-4">Kết quả</th>
                  <th className="py-3 px-4 text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-subtle text-body-sm">
                {logs.map((log) => {
                  const meta = getActionMeta(log.action);
                  const subtitle = extractFriendlyObjectSubtitle(log);
                  const resultTone =
                    meta.resultLabel === 'Thất bại'
                      ? 'error'
                      : meta.resultLabel === 'Thành công'
                        ? 'success'
                        : 'neutral';
                  return (
                    <tr key={log.id} className="hover:bg-surface">
                      <td className="py-3 px-4 tabular-nums whitespace-nowrap">
                        <div className="text-on-surface">{formatAuditDateTime(log.createdAt)}</div>
                        <div className="text-xs text-on-surface-muted">Bản ghi #{log.id}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-label text-on-surface">{cleanActorName(log.actorName)}</div>
                        <div className="text-xs text-on-surface-muted">{getRoleLabel(log.actorRole)}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-label text-on-surface">{meta.label}</span>
                          {log.sensitivityLevel === 'HIGH_SENSITIVITY' && (
                            <StatusBadge label="Quan trọng" tone="warning" />
                          )}
                          {meta.unclassified && (
                            <StatusBadge label="Chưa phân loại" tone="neutral" />
                          )}
                        </div>
                        {log.reason && (
                          <div className="text-xs text-on-surface-muted mt-0.5 max-w-xs truncate">
                            Ghi chú: {log.reason}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-on-surface">{getEntityTypeLabel(log.entityType)}</div>
                        {subtitle && (
                          <div className="text-xs text-on-surface-muted max-w-xs truncate">
                            {subtitle.label}: {subtitle.value}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge label={meta.resultLabel ?? 'Đã ghi nhận'} tone={resultTone} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button size="sm" variant="secondary" onClick={() => openLogDetail(log)}>
                          Xem chi tiết
                        </Button>
                      </td>
                    </tr>
                  );
                })}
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

      {/* Two-Layer Audit Log Detail Modal */}
      <Modal
        open={selectedLog !== null}
        onClose={() => setSelectedLog(null)}
        title={selectedLog ? `Nhật ký hoạt động #${selectedLog.id}` : ''}
        size="lg"
      >
        {selectedLog && selectedMeta && selectedDiff && (
          <div className="flex flex-col gap-4">
            {/* Layer 1: Human-friendly summary */}
            <div className="p-4 rounded-lg bg-surface border border-outline-subtle flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-title text-title-md text-on-surface">
                  {cleanActorName(selectedLog.actorName)} {selectedMeta.pastTensePhrase}
                </h3>
                <div className="flex items-center gap-1.5">
                  <StatusBadge
                    label={selectedMeta.resultLabel ?? 'Đã ghi nhận'}
                    tone={
                      selectedMeta.resultLabel === 'Thất bại'
                        ? 'error'
                        : selectedMeta.resultLabel === 'Thành công'
                          ? 'success'
                          : 'primary'
                    }
                  />
                  {selectedLog.sensitivityLevel === 'HIGH_SENSITIVITY' && (
                    <StatusBadge label="Thao tác quan trọng" tone="warning" />
                  )}
                </div>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-body-sm">
                <div>
                  <dt className="text-xs text-on-surface-muted">Người thực hiện</dt>
                  <dd className="font-label text-on-surface">{cleanActorName(selectedLog.actorName)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-on-surface-muted">Vai trò</dt>
                  <dd className="text-on-surface">{getRoleLabel(selectedLog.actorRole)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-on-surface-muted">Đối tượng</dt>
                  <dd className="text-on-surface">{getEntityTypeLabel(selectedLog.entityType)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-on-surface-muted">Thời gian thực hiện</dt>
                  <dd className="text-on-surface tabular-nums">{formatAuditDateTime(selectedLog.createdAt)}</dd>
                </div>
                {selectedSubtitle && (
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-on-surface-muted">{selectedSubtitle.label}</dt>
                    <dd className="font-label text-on-surface">{selectedSubtitle.value}</dd>
                  </div>
                )}
                {selectedLog.reason && (
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-on-surface-muted">Lý do / Ghi chú</dt>
                    <dd className="text-on-surface">{selectedLog.reason}</dd>
                  </div>
                )}
              </dl>
            </div>

            {/* Layer 1: Human-readable content / changes */}
            <div className="flex flex-col gap-2.5">
              <h4 className="font-title text-title-sm text-on-surface">Nội dung thao tác & Thay đổi dữ liệu</h4>
              <p className="text-body-sm text-on-surface-muted">{selectedDiff.summaryText}</p>

              {selectedDiff.mode === 'access_event' || selectedDiff.mode === 'no_change' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-body-sm">
                  <div className="p-3 rounded-md bg-surface border border-outline-subtle">
                    <div className="text-xs font-label text-on-surface-muted mb-1">Dữ liệu trước thao tác</div>
                    <div className="text-on-surface">{selectedDiff.beforeText}</div>
                  </div>
                  <div className="p-3 rounded-md bg-surface border border-outline-subtle">
                    <div className="text-xs font-label text-on-surface-muted mb-1">Dữ liệu sau thao tác</div>
                    <div className="text-on-surface">{selectedDiff.afterText}</div>
                  </div>
                </div>
              ) : selectedDiff.mode === 'simple_transition' || selectedDiff.mode === 'raw_safe' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-body-sm">
                  <div className="p-3 rounded-md bg-surface border border-outline-subtle">
                    <div className="text-xs font-label text-on-surface-muted mb-1">Trước khi thay đổi</div>
                    <div className="text-on-surface break-words">{selectedDiff.beforeText}</div>
                  </div>
                  <div className="p-3 rounded-md bg-primary-soft/20 border border-primary/30">
                    <div className="text-xs font-label text-primary mb-1">Sau khi thay đổi</div>
                    <div className="font-label text-on-surface break-words">{selectedDiff.afterText}</div>
                  </div>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-md border border-outline-subtle">
                  <table className="w-full text-left border-collapse text-body-sm">
                    <thead>
                      <tr className="bg-surface border-b border-outline-subtle text-xs text-on-surface-muted">
                        <th className="py-2 px-3">Trường thông tin</th>
                        <th className="py-2 px-3">Trước khi thay đổi</th>
                        <th className="py-2 px-3">Sau khi thay đổi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-subtle">
                      {selectedDiff.rows.map((r) => (
                        <tr key={r.fieldKey} className={r.changed ? 'bg-primary-soft/20' : ''}>
                          <td className="py-2 px-3 font-label text-on-surface">{r.fieldLabel}</td>
                          <td className="py-2 px-3 text-on-surface-muted">{r.beforeDisplay}</td>
                          <td className={`py-2 px-3 ${r.changed ? 'font-label text-primary' : 'text-on-surface'}`}>
                            {r.afterDisplay}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Layer 2: Technical details (collapsed by default) */}
            <div className="border-t border-outline-subtle pt-3">
              <button
                type="button"
                onClick={() => setShowTechnical((v) => !v)}
                className="text-xs font-label text-on-surface-muted hover:text-primary flex items-center gap-1.5"
              >
                <span>{showTechnical ? '▼' : '▶'}</span>
                <span>Thông tin kỹ thuật (dành cho quản trị viên)</span>
              </button>

              {showTechnical && (
                <div className="mt-3 flex flex-col gap-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-md bg-surface border border-outline-subtle">
                    <div><strong>Action Code:</strong> <span className="font-mono">{selectedLog.action}</span></div>
                    <div><strong>Object Type:</strong> <span className="font-mono">{selectedLog.entityType}</span></div>
                    <div className="sm:col-span-2 break-all"><strong>Object ID:</strong> <span className="font-mono">{selectedLog.entityId}</span></div>
                    {selectedLog.ipAddress && <div><strong>IP Address:</strong> <span className="font-mono">{selectedLog.ipAddress}</span></div>}
                    {selectedLog.correlationId && <div><strong>Correlation ID:</strong> <span className="font-mono">{selectedLog.correlationId}</span></div>}
                    <div className="sm:col-span-2 font-mono break-all"><strong>Prev Hash:</strong> {selectedLog.prevHash ?? '—'}</div>
                    <div className="sm:col-span-2 font-mono break-all"><strong>Record Hash:</strong> {selectedLog.recordHash}</div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <div className="font-label text-on-surface-muted mb-1">Before JSON gốc</div>
                      <pre className="p-2.5 rounded bg-surface border border-outline-subtle max-h-48 overflow-auto whitespace-pre-wrap break-all font-mono">
                        {selectedLog.beforeJson ?? 'null'}
                      </pre>
                    </div>
                    <div>
                      <div className="font-label text-on-surface-muted mb-1">After JSON gốc</div>
                      <pre className="p-2.5 rounded bg-surface border border-outline-subtle max-h-48 overflow-auto whitespace-pre-wrap break-all font-mono">
                        {selectedLog.afterJson ?? 'null'}
                      </pre>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
