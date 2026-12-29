import { useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import type { BreadcrumbItem } from '../../types/common';
import { useAppStore } from '../../services/mock/mockStore';
import { Sidebar } from './Sidebar';
import { Header } from './Header';

interface RouteMeta {
  title: string;
  breadcrumbs: BreadcrumbItem[];
}

function resolveRouteMeta(pathname: string): RouteMeta {
  if (pathname === '/') {
    return {
      title: 'Tổng quan',
      breadcrumbs: [{ label: 'Trang chủ', to: '/' }, { label: 'Tổng quan' }],
    };
  }
  if (pathname === '/invoices') {
    return {
      title: 'Danh sách hóa đơn',
      breadcrumbs: [{ label: 'Trang chủ', to: '/' }, { label: 'Danh sách hóa đơn' }],
    };
  }
  if (pathname === '/invoices/upload') {
    return {
      title: 'Tải hóa đơn lên',
      breadcrumbs: [
        { label: 'Trang chủ', to: '/' },
        { label: 'Hóa đơn', to: '/invoices' },
        { label: 'Tải hóa đơn lên' },
      ],
    };
  }
  if (pathname.startsWith('/invoices/') && pathname.endsWith('/ai-result')) {
    return {
      title: 'Kết quả xử lý AI',
      breadcrumbs: [
        { label: 'Trang chủ', to: '/' },
        { label: 'Hóa đơn', to: '/invoices' },
        { label: 'Kết quả xử lý AI' },
      ],
    };
  }
  if (pathname.startsWith('/invoices/')) {
    return {
      title: 'Chi tiết hóa đơn & Rà soát AI',
      breadcrumbs: [
        { label: 'Trang chủ', to: '/' },
        { label: 'Hóa đơn', to: '/invoices' },
        { label: 'Rà soát AI' },
      ],
    };
  }
  if (pathname === '/suppliers') {
    return {
      title: 'Danh sách nhà cung cấp',
      breadcrumbs: [{ label: 'Trang chủ', to: '/' }, { label: 'Nhà cung cấp' }],
    };
  }
  if (pathname === '/suppliers/new') {
    return {
      title: 'Thêm nhà cung cấp',
      breadcrumbs: [
        { label: 'Trang chủ', to: '/' },
        { label: 'Nhà cung cấp', to: '/suppliers' },
        { label: 'Thêm mới' },
      ],
    };
  }
  if (pathname.startsWith('/suppliers/') && pathname.endsWith('/edit')) {
    return {
      title: 'Chỉnh sửa nhà cung cấp',
      breadcrumbs: [
        { label: 'Trang chủ', to: '/' },
        { label: 'Nhà cung cấp', to: '/suppliers' },
        { label: 'Chỉnh sửa' },
      ],
    };
  }
  if (pathname.startsWith('/suppliers/')) {
    return {
      title: 'Chi tiết nhà cung cấp',
      breadcrumbs: [
        { label: 'Trang chủ', to: '/' },
        { label: 'Nhà cung cấp', to: '/suppliers' },
        { label: 'Chi tiết' },
      ],
    };
  }
  if (pathname === '/approvals') {
    return {
      title: 'Danh sách hóa đơn chờ phê duyệt',
      breadcrumbs: [{ label: 'Trang chủ', to: '/' }, { label: 'Chờ phê duyệt' }],
    };
  }
  if (pathname.startsWith('/approvals/')) {
    return {
      title: 'Chi tiết phê duyệt hóa đơn',
      breadcrumbs: [
        { label: 'Trang chủ', to: '/' },
        { label: 'Chờ phê duyệt', to: '/approvals' },
        { label: 'Chi tiết phê duyệt' },
      ],
    };
  }
  if (pathname.startsWith('/payments')) {
    return {
      title: 'Quản lý thanh toán',
      breadcrumbs: [{ label: 'Trang chủ', to: '/' }, { label: 'Thanh toán' }],
    };
  }
  if (pathname.startsWith('/reports')) {
    return {
      title: 'Trung tâm báo cáo',
      breadcrumbs: [{ label: 'Trang chủ', to: '/' }, { label: 'Báo cáo' }],
    };
  }
  if (pathname.startsWith('/audit')) {
    return {
      title: 'Nhật ký hoạt động',
      breadcrumbs: [{ label: 'Trang chủ', to: '/' }, { label: 'Nhật ký hoạt động' }],
    };
  }
  if (pathname.startsWith('/users')) {
    return {
      title: 'Quản lý người dùng & Phân quyền',
      breadcrumbs: [{ label: 'Trang chủ', to: '/' }, { label: 'Quản lý người dùng' }],
    };
  }
  if (pathname.startsWith('/settings')) {
    return {
      title: 'Cài đặt hệ thống',
      breadcrumbs: [{ label: 'Trang chủ', to: '/' }, { label: 'Cài đặt hệ thống' }],
    };
  }
  return {
    title: 'Không tìm thấy trang',
    breadcrumbs: [{ label: 'Trang chủ', to: '/' }, { label: '404' }],
  };
}

export function AppLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { invoices, notifications, markAllNotificationsRead } = useAppStore();

  const pendingApprovalsCount = invoices.filter(
    (inv) => inv.approvalStatus === 'PENDING_APPROVAL'
  ).length;
  const meta = resolveRouteMeta(pathname);

  return (
    <div className="min-h-screen flex bg-surface text-on-surface">
      <Sidebar
        pendingApprovalsCount={pendingApprovalsCount}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex-1 min-w-0 flex flex-col">
        <Header
          title={meta.title}
          breadcrumbs={meta.breadcrumbs}
          onOpenMobileMenu={() => setMobileOpen(true)}
          notifications={notifications}
          onMarkAllRead={markAllNotificationsRead}
        />
        <main className="p-4 lg:p-6 flex flex-col gap-5 max-w-[1440px] w-full mx-auto flex-1">
          {children}
        </main>
      </div>
    </div>
  );
}
