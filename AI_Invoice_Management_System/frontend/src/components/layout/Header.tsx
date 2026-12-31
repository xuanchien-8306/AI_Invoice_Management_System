import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { BreadcrumbItem, NotificationItem } from '../../types/common';
import { useAuth } from '../../features/auth/context/AuthContext';
import { FINANCIAL_ROLES, hasAllowedRole } from '../../features/auth/rbac';
import { Icon } from '../ui/Icon';
import { Button } from '../ui/Button';

interface HeaderProps {
  title: string;
  breadcrumbs: BreadcrumbItem[];
  onOpenMobileMenu: () => void;
  notifications: NotificationItem[];
  onMarkRead?: (id: string) => void;
  onMarkAllRead: () => void;
}

const roleLabelMap = {
  ADMIN: 'Quản trị hệ thống',
  ACCOUNTANT: 'Kế toán viên',
  MANAGER: 'Quản lý duyệt chi',
};

export function Header({
  title,
  breadcrumbs,
  onOpenMobileMenu,
  notifications,
  onMarkRead,
  onMarkAllRead,
}: HeaderProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, logout } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/invoices?q=${encodeURIComponent(q)}` : '/invoices');
  };

  const displayName = user?.fullName || 'Chưa đăng nhập';
  const displayRole = user ? roleLabelMap[user.role] : 'Chế độ xem nhanh';
  const initials = user
    ? user.fullName
        .split(/\s+/)
        .slice(-2)
        .map((w) => w[0])
        .join('')
        .toUpperCase()
    : 'KH';

  return (
    <header className="h-16 bg-surface-card border-b border-outline-subtle px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Mở menu điều hướng"
          className="lg:hidden w-10 h-10 rounded-md border border-outline-subtle bg-surface-card text-on-surface-muted inline-flex items-center justify-center hover:bg-surface-subtle shrink-0"
        >
          <Icon name="menu" />
        </button>

        <div className="flex flex-col min-w-0">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-on-surface-muted font-label text-label-md overflow-hidden"
          >
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <span key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1.5 min-w-0">
                  {idx > 0 && <span aria-hidden="true">/</span>}
                  {crumb.to && !isLast ? (
                    <Link to={crumb.to} className="hover:text-on-surface truncate">
                      {crumb.label}
                    </Link>
                  ) : (
                    <span
                      className={isLast ? 'text-on-surface truncate' : 'truncate'}
                      aria-current={isLast ? 'page' : undefined}
                    >
                      {crumb.label}
                    </span>
                  )}
                </span>
              );
            })}
          </nav>
          <h1 className="font-title text-title-lg text-on-surface truncate">{title}</h1>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {hasAllowedRole(user?.role, FINANCIAL_ROLES) && (
          <form
            role="search"
            onSubmit={handleSearch}
            className="hidden md:flex items-center w-64 xl:w-80 bg-surface border border-outline-subtle rounded-md px-3 py-2 focus-within:border-primary"
          >
            <button
              type="submit"
              aria-label="Tìm kiếm"
              className="text-on-surface-muted flex items-center mr-2"
            >
              <Icon name="search" />
            </button>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Tìm kiếm hóa đơn hoặc nhà cung cấp"
              placeholder="Tìm số hóa đơn, MST, nhà cung cấp..."
              className="w-full bg-transparent border-0 p-0 font-body text-body-sm text-on-surface placeholder:text-on-surface-muted focus:ring-0"
            />
          </form>
        )}

        {/* Notifications Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((v) => !v)}
            aria-label="Thông báo mới"
            className="relative inline-flex items-center justify-center w-10 h-10 rounded-md bg-surface-card text-on-surface-muted border border-outline-subtle transition-colors duration-state-change ease-state-change hover:bg-surface-subtle hover:text-on-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Icon name="notifications" />
            {unreadCount > 0 && (
              <span
                role="status"
                aria-label={`Có ${unreadCount} thông báo chưa đọc`}
                className="absolute top-2 right-2 inline-block w-2 h-2 rounded-full bg-error"
              />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-surface-card border border-outline-subtle rounded-xl shadow-xl z-30 overflow-hidden">
              <div className="px-4 py-3 border-b border-outline-subtle flex items-center justify-between">
                <span className="font-title text-title-md text-on-surface">
                  Thông báo ({unreadCount} chưa đọc)
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="font-label text-label-md text-primary hover:underline"
                  >
                    Đánh dấu đã đọc
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-outline-subtle">
                {notifications.length === 0 ? (
                  <div className="px-4 py-6 text-center font-body text-body-sm text-on-surface-muted">
                    Chưa có thông báo nào.
                  </div>
                ) : (
                  notifications.map((item) => (
                    <Link
                      key={item.id}
                      to={item.linkTo}
                      onClick={() => {
                        if (!item.read && onMarkRead) onMarkRead(item.id);
                        setNotifOpen(false);
                      }}
                      className={`block px-4 py-3 hover:bg-surface transition-colors ${
                        !item.read ? 'bg-primary-soft/30' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-label text-label-md text-on-surface">{item.title}</span>
                        <span className="font-body text-[11px] text-on-surface-muted shrink-0">
                          {item.timeAgo}
                        </span>
                      </div>
                      <p className="font-body text-body-sm text-on-surface-muted mt-0.5">
                        {item.description}
                      </p>
                    </Link>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Avatar & Auth Action */}
        <div className="flex items-center gap-2.5 pl-2 border-l border-outline-subtle">
          <div
            role="img"
            aria-label={displayName}
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-primary-soft text-on-primary-soft font-label text-label-md shrink-0"
          >
            {initials}
          </div>
          <div className="hidden xl:flex flex-col">
            <span className="font-label text-label-lg text-on-surface leading-tight">
              {displayName}
            </span>
            <span className="font-label text-label-md text-on-surface-muted leading-tight">
              {displayRole}
            </span>
          </div>
          {isAuthenticated ? (
            <Button
              variant="ghost"
              size="sm"
              icon="logout"
              title="Đăng xuất"
              onClick={async () => {
                await logout();
                navigate('/login');
              }}
            >
              <span className="hidden sm:inline">Đăng xuất</span>
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              icon="login"
              onClick={() => navigate('/login', { state: { from: location.pathname } })}
            >
              Đăng nhập
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
