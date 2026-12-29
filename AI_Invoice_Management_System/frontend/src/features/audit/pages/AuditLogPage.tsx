import { useMemo, useState } from 'react';
import { useAppStore } from '../../../services/mock/mockStore';
import type { AuditLogEntry } from '../../../services/mock/mockData';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { StatusBadge } from '../../../components/ui/Badge';
import { Modal } from '../../../components/ui/Modal';
import { EmptyState } from '../../../components/ui/States';
import { Icon } from '../../../components/ui/Icon';
import { useToast } from '../../../components/ui/Toast';

export function AuditLogPage() {
  const { auditLogs } = useAppStore();
  const { showToast } = useToast();

  const [query, setQuery] = useState('');
  const [moduleFilter, setModuleFilter] = useState('ALL');
  const [sensitivityFilter, setSensitivityFilter] = useState('ALL');
  const [selectedLog, setSelectedLog] = useState<AuditLogEntry | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (q) {
        const hit =
          log.actor.toLowerCase().includes(q) ||
          log.summary.toLowerCase().includes(q) ||
          log.targetCode.toLowerCase().includes(q) ||
          log.action.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (moduleFilter !== 'ALL' && log.module !== moduleFilter) return false;
      if (sensitivityFilter !== 'ALL' && log.sensitivity !== sensitivityFilter) return false;
      return true;
    });
  }, [auditLogs, query, moduleFilter, sensitivityFilter]);

  const hasFilters = query !== '' || moduleFilter !== 'ALL' || sensitivityFilter !== 'ALL';

  const handleExport = () => {
    showToast(`Đã xuất ${filtered.length} dòng Nhật ký kiểm toán ra file CSV`, 'success');
  };

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-md text-on-surface">
            Lịch sử thao tác hệ thống (Audit Log)
          </h2>
          <p className="font-body text-body-sm text-on-surface-muted">
            Nhật ký kiểm toán bất biến (append-only, chỉ đọc) — không cho phép chỉnh sửa hoặc xóa
            tùy tiện.
          </p>
        </div>
        <Button variant="secondary" icon="download" onClick={handleExport}>
          Xuất nhật ký CSV
        </Button>
      </section>

      <Card className="flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[240px] flex items-center bg-surface border border-outline-subtle rounded-md px-3 py-2 focus-within:border-primary">
          <Icon name="search" className="text-on-surface-muted mr-2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm người thực hiện, mã đối tượng, hành động..."
            className="w-full bg-transparent border-0 p-0 font-body text-body-sm focus:ring-0"
          />
        </div>
        <select
          aria-label="Lọc theo phân hệ"
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value)}
          className="rounded-md border border-outline-subtle bg-surface-card px-3 py-2 font-body text-body-sm"
        >
          <option value="ALL">Phân hệ: Tất cả</option>
          <option value="INVOICE">Hóa đơn</option>
          <option value="APPROVAL">Phê duyệt</option>
          <option value="PAYMENT">Thanh toán</option>
          <option value="SUPPLIER">Nhà cung cấp</option>
          <option value="AI">Trích xuất AI</option>
          <option value="USER">Người dùng & RBAC</option>
          <option value="SETTINGS">Cài đặt</option>
        </select>
        <select
          aria-label="Lọc mức độ nhạy cảm"
          value={sensitivityFilter}
          onChange={(e) => setSensitivityFilter(e.target.value)}
          className="rounded-md border border-outline-subtle bg-surface-card px-3 py-2 font-body text-body-sm"
        >
          <option value="ALL">Mức độ: Tất cả</option>
          <option value="HIGH">Nhạy cảm cao (Tài chính / Phân quyền)</option>
          <option value="NORMAL">Thông thường</option>
        </select>
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            icon="filter_alt_off"
            onClick={() => {
              setQuery('');
              setModuleFilter('ALL');
              setSensitivityFilter('ALL');
            }}
          >
            Xóa bộ lọc
          </Button>
        )}
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon="history"
          title="Không có bản ghi nhật ký phù hợp"
          description="Thử xóa bộ lọc để xem toàn bộ lịch sử kiểm toán."
        />
      ) : (
        <Card>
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
                    Phân hệ / Hành động
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Đối tượng
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Nội dung chi tiết
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Mức độ
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">
                    Chi tiết
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-subtle">
                {filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-surface">
                    <td className="py-3 px-3 font-body text-body-sm text-on-surface-muted tabular-nums whitespace-nowrap">
                      {log.timestamp}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <p className="font-label text-label-md text-on-surface">{log.actor}</p>
                      <p className="font-body text-[11px] text-on-surface-muted">
                        {log.actorRole} · IP {log.ipAddress}
                      </p>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="font-label text-label-md text-on-surface block">
                        {log.action}
                      </span>
                      <span className="font-body text-[11px] text-on-surface-muted">
                        {log.module}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-label text-label-md text-primary tabular-nums whitespace-nowrap">
                      {log.targetCode}
                    </td>
                    <td className="py-3 px-3 font-body text-body-sm text-on-surface">
                      {log.summary}
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge
                        label={log.sensitivity === 'HIGH' ? 'Nhạy cảm cao' : 'Thông thường'}
                        tone={log.sensitivity === 'HIGH' ? 'warning' : 'neutral'}
                        icon={log.sensitivity === 'HIGH' ? 'shield' : 'info'}
                      />
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <Button variant="ghost" size="sm" onClick={() => setSelectedLog(log)}>
                        Xem Diff
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title={`Chi tiết bản ghi kiểm toán — ${selectedLog?.action ?? ''}`}
        subtitle={
          selectedLog
            ? `${selectedLog.timestamp} · ${selectedLog.actor} (${selectedLog.ipAddress})`
            : undefined
        }
        size="lg"
      >
        {selectedLog && (
          <div className="flex flex-col gap-4">
            <p className="font-body text-body-md text-on-surface">{selectedLog.summary}</p>
            {selectedLog.reason && (
              <div className="rounded-lg bg-surface border border-outline-subtle p-3">
                <span className="font-label text-label-md text-on-surface-muted block">
                  Lý do giải trình
                </span>
                <p className="font-body text-body-sm text-on-surface mt-1">{selectedLog.reason}</p>
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-lg bg-surface border border-outline-subtle p-3">
                <span className="font-label text-label-md text-on-surface-muted block mb-1.5">
                  Trước thay đổi (Before)
                </span>
                <pre className="text-[12px] text-on-surface whitespace-pre-wrap font-mono">
                  {selectedLog.beforeJson || 'Không có dữ liệu trước đó'}
                </pre>
              </div>
              <div className="rounded-lg bg-surface border border-outline-subtle p-3">
                <span className="font-label text-label-md text-on-surface-muted block mb-1.5">
                  Sau thay đổi (After)
                </span>
                <pre className="text-[12px] text-on-surface whitespace-pre-wrap font-mono">
                  {selectedLog.afterJson || 'Không có dữ liệu snapshot'}
                </pre>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
