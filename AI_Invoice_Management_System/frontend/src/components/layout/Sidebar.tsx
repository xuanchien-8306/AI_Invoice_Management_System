import { NavLink } from 'react-router-dom';
import { Icon } from '../ui/Icon';
import { NumericBadge } from '../ui/Badge';

interface SidebarProps {
  pendingApprovalsCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const primaryNav = [
  { to: '/', label: 'Tổng quan', icon: 'dashboard', end: true },
  { to: '/invoices', label: 'Hóa đơn', icon: 'description' },
  { to: '/reconciliation', label: 'Cảnh báo đối soát', icon: 'rule' },
  { to: '/suppliers', label: 'Nhà cung cấp', icon: 'storefront' },
  { to: '/approvals', label: 'Chờ phê duyệt', icon: 'fact_check', showBadge: true },
  { to: '/payments', label: 'Thanh toán', icon: 'payments' },
  { to: '/reports', label: 'Báo cáo', icon: 'bar_chart' },
  { to: '/audit', label: 'Nhật ký hoạt động', icon: 'history' },
];

const adminNav = [
  { to: '/users', label: 'Quản lý người dùng', icon: 'group' },
  { to: '/settings', label: 'Cài đặt', icon: 'settings' },
];

export function Sidebar({ pendingApprovalsCount, mobileOpen, onCloseMobile }: SidebarProps) {
  const navContent = (
    <aside className="w-sidebar-w shrink-0 min-h-screen bg-surface-card border-r border-outline-subtle flex flex-col justify-between">
      <div className="flex flex-col">
        {/* Logo & Brand */}
        <div className="h-16 px-5 border-b border-outline-subtle flex items-center justify-between gap-3">
          <NavLink to="/" onClick={onCloseMobile} className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-md bg-primary text-on-primary flex items-center justify-center shrink-0">
              <Icon name="receipt_long" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-title text-title-md text-on-surface leading-tight truncate">
                SmartBill AI
              </span>
              <span className="font-label text-label-md text-on-surface-muted leading-tight truncate">
                Hóa đơn đầu vào
              </span>
            </div>
          </NavLink>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Đóng menu"
            className="lg:hidden w-8 h-8 rounded-md inline-flex items-center justify-center text-on-surface-muted hover:bg-surface-subtle"
          >
            <Icon name="close" />
          </button>
        </div>

        {/* Main Navigation */}
        <nav aria-label="Điều hướng chính" className="p-3 flex flex-col gap-1">
          {primaryNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                `flex items-center justify-between gap-2 px-3 py-2.5 rounded-md font-label text-label-lg transition-colors duration-state-change ease-state-change ${
                  isActive
                    ? 'bg-primary-soft text-on-primary-soft'
                    : 'text-on-surface-muted hover:bg-surface-subtle hover:text-on-surface'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon name={item.icon} filled={isActive} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.showBadge && pendingApprovalsCount > 0 && (
                    <NumericBadge
                      count={pendingApprovalsCount}
                      ariaLabel={`${pendingApprovalsCount} hóa đơn chờ phê duyệt`}
                    />
                  )}
                </>
              )}
            </NavLink>
          ))}

          <div className="my-2 border-t border-outline-subtle" />

          {adminNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-md font-label text-label-lg transition-colors duration-state-change ease-state-change ${
                  isActive
                    ? 'bg-primary-soft text-on-primary-soft'
                    : 'text-on-surface-muted hover:bg-surface-subtle hover:text-on-surface'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon name={item.icon} filled={isActive} />
                  <span className="truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Company Info Card */}
      <div className="p-4 border-t border-outline-subtle">
        <div className="bg-surface rounded-md p-3 border border-outline-subtle flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-muted">Đơn vị kế toán</span>
          <span className="font-label text-label-lg text-on-surface">Công ty CP Minh Phát</span>
          <span className="font-body text-body-sm text-on-surface-muted tabular-nums">
            MST: 0312456789
          </span>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block sticky top-0 h-screen overflow-y-auto shrink-0">
        {navContent}
      </div>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden flex bg-slate-900/40"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseMobile();
          }}
        >
          <div className="h-full overflow-y-auto shadow-xl">{navContent}</div>
        </div>
      )}
    </>
  );
}
