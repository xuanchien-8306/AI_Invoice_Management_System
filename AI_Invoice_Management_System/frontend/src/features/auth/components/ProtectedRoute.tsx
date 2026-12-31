import type { ReactNode } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import type { UserRole } from '../../../types/common';
import { useAuth } from '../context/AuthContext';
import { hasAllowedRole } from '../rbac';
import { Button } from '../../../components/ui/Button';
import { EmptyState, LoadingState } from '../../../components/ui/States';

interface ProtectedRouteProps {
  allowedRoles?: readonly UserRole[];
  children: ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { user, loading, isAuthenticated } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  if (loading) {
    return <LoadingState message="Đang xác thực phiên đăng nhập..." />;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (allowedRoles && !hasAllowedRole(user.role, allowedRoles)) {
    return (
      <EmptyState
        icon="block"
        title="403 — Bạn không có quyền truy cập trang này"
        description={`Tài khoản vai trò ${user.role} không được cấp quyền truy cập đường dẫn ${location.pathname}. Vui lòng quay lại Tổng quan.`}
        action={
          <Button icon="dashboard" onClick={() => navigate('/')}>
            Quay về Tổng quan
          </Button>
        }
      />
    );
  }

  return <>{children}</>;
}
