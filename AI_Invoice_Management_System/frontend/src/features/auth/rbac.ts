import type { UserRole } from '../../types/common';

export const ALL_ROLES: readonly UserRole[] = ['ADMIN', 'ACCOUNTANT', 'MANAGER'];
export const FINANCIAL_ROLES: readonly UserRole[] = ['ACCOUNTANT', 'MANAGER'];
export const ACCOUNTANT_ONLY: readonly UserRole[] = ['ACCOUNTANT'];
export const MANAGER_ONLY: readonly UserRole[] = ['MANAGER'];
export const ADMIN_ONLY: readonly UserRole[] = ['ADMIN'];

export interface NavItemConfig {
  to: string;
  label: string;
  icon: string;
  end?: boolean;
  showBadge?: boolean;
  allowedRoles: readonly UserRole[];
}

export const PRIMARY_NAV_ITEMS: readonly NavItemConfig[] = [
  { to: '/', label: 'Tổng quan', icon: 'dashboard', end: true, allowedRoles: ALL_ROLES },
  { to: '/invoices', label: 'Hóa đơn', icon: 'description', allowedRoles: FINANCIAL_ROLES },
  { to: '/reconciliation', label: 'Cảnh báo đối soát', icon: 'rule', allowedRoles: FINANCIAL_ROLES },
  { to: '/suppliers', label: 'Nhà cung cấp', icon: 'storefront', allowedRoles: ALL_ROLES },
  { to: '/approvals', label: 'Chờ phê duyệt', icon: 'fact_check', showBadge: true, allowedRoles: FINANCIAL_ROLES },
  { to: '/payments', label: 'Thanh toán', icon: 'payments', allowedRoles: FINANCIAL_ROLES },
  { to: '/reports', label: 'Báo cáo', icon: 'bar_chart', allowedRoles: FINANCIAL_ROLES },
  { to: '/audit', label: 'Nhật ký hoạt động', icon: 'history', allowedRoles: ALL_ROLES },
];

export const ADMIN_NAV_ITEMS: readonly NavItemConfig[] = [
  { to: '/users', label: 'Quản lý người dùng', icon: 'group', allowedRoles: ADMIN_ONLY },
  { to: '/settings', label: 'Cài đặt', icon: 'settings', allowedRoles: ALL_ROLES },
];

export function hasAllowedRole(
  role: UserRole | undefined | null,
  allowedRoles: readonly UserRole[],
): boolean {
  if (!role) return false;
  return allowedRoles.includes(role);
}
