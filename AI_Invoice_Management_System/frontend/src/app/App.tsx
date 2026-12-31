import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '../components/ui/Toast';
import { AppStoreProvider } from '../services/mock/mockStore';
import { AuthProvider } from '../features/auth/context/AuthContext';
import { ProtectedRoute } from '../features/auth/components/ProtectedRoute';
import {
  ACCOUNTANT_ONLY,
  ADMIN_ONLY,
  ALL_ROLES,
  FINANCIAL_ROLES,
} from '../features/auth/rbac';
import { AppLayout } from '../components/layout/AppLayout';
import { NotFoundPage } from '../components/layout/NotFoundPage';
import { LoginPage } from '../features/auth/pages/LoginPage';
import { DashboardPage } from '../features/dashboard/pages/DashboardPage';
import { InvoicesListPage } from '../features/invoices/pages/InvoicesListPage';
import { InvoiceUploadPage } from '../features/invoices/pages/InvoiceUploadPage';
import { InvoiceReviewPage } from '../features/invoices/pages/InvoiceReviewPage';
import { AiResultPage } from '../features/invoices/pages/AiResultPage';
import { ReconciliationAlertsPage } from '../features/invoices/pages/ReconciliationAlertsPage';
import { SuppliersListPage } from '../features/suppliers/pages/SuppliersListPage';
import { SupplierFormPage } from '../features/suppliers/pages/SupplierFormPage';
import { SupplierDetailPage } from '../features/suppliers/pages/SupplierDetailPage';
import { ApprovalsListPage } from '../features/approvals/pages/ApprovalsListPage';
import { ApprovalDetailPage } from '../features/approvals/pages/ApprovalDetailPage';
import { PaymentsPage } from '../features/payments/pages/PaymentsPage';
import { ReportsPage } from '../features/reports/pages/ReportsPage';
import { AuditLogPage } from '../features/audit/pages/AuditLogPage';
import { UsersPage } from '../features/users/pages/UsersPage';
import { SettingsPage } from '../features/settings/pages/SettingsPage';

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AppStoreProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route
                path="/*"
                element={
                  <AppLayout>
                    <Routes>
                      <Route
                        path="/"
                        element={
                          <ProtectedRoute allowedRoles={ALL_ROLES}>
                            <DashboardPage />
                          </ProtectedRoute>
                        }
                      />

                      {/* Invoices & Reconciliation (ACCOUNTANT, MANAGER) */}
                      <Route
                        path="/invoices"
                        element={
                          <ProtectedRoute allowedRoles={FINANCIAL_ROLES}>
                            <InvoicesListPage />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="/invoices/upload"
                        element={
                          <ProtectedRoute allowedRoles={ACCOUNTANT_ONLY}>
                            <InvoiceUploadPage />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="/invoices/:id"
                        element={
                          <ProtectedRoute allowedRoles={FINANCIAL_ROLES}>
                            <InvoiceReviewPage />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="/invoices/:id/ai-result"
                        element={
                          <ProtectedRoute allowedRoles={FINANCIAL_ROLES}>
                            <AiResultPage />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="/reconciliation"
                        element={
                          <ProtectedRoute allowedRoles={FINANCIAL_ROLES}>
                            <ReconciliationAlertsPage />
                          </ProtectedRoute>
                        }
                      />

                      {/* Suppliers (Read: ALL, Create/Edit: ACCOUNTANT) */}
                      <Route
                        path="/suppliers"
                        element={
                          <ProtectedRoute allowedRoles={ALL_ROLES}>
                            <SuppliersListPage />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="/suppliers/new"
                        element={
                          <ProtectedRoute allowedRoles={ACCOUNTANT_ONLY}>
                            <SupplierFormPage />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="/suppliers/:id"
                        element={
                          <ProtectedRoute allowedRoles={ALL_ROLES}>
                            <SupplierDetailPage />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="/suppliers/:id/edit"
                        element={
                          <ProtectedRoute allowedRoles={ACCOUNTANT_ONLY}>
                            <SupplierFormPage />
                          </ProtectedRoute>
                        }
                      />

                      {/* Approvals (ACCOUNTANT: view, MANAGER: approve/reject/revoke) */}
                      <Route
                        path="/approvals"
                        element={
                          <ProtectedRoute allowedRoles={FINANCIAL_ROLES}>
                            <ApprovalsListPage />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="/approvals/:id"
                        element={
                          <ProtectedRoute allowedRoles={FINANCIAL_ROLES}>
                            <ApprovalDetailPage />
                          </ProtectedRoute>
                        }
                      />

                      {/* Payments (ACCOUNTANT: create/void, MANAGER: view) */}
                      <Route
                        path="/payments"
                        element={
                          <ProtectedRoute allowedRoles={FINANCIAL_ROLES}>
                            <PaymentsPage />
                          </ProtectedRoute>
                        }
                      />

                      {/* Reports (ACCOUNTANT, MANAGER only — hidden & blocked for ADMIN) */}
                      <Route
                        path="/reports"
                        element={
                          <ProtectedRoute allowedRoles={FINANCIAL_ROLES}>
                            <ReportsPage />
                          </ProtectedRoute>
                        }
                      />

                      {/* Audit Log (ALL — ACCOUNTANT scoped to own records at Backend) */}
                      <Route
                        path="/audit"
                        element={
                          <ProtectedRoute allowedRoles={ALL_ROLES}>
                            <AuditLogPage />
                          </ProtectedRoute>
                        }
                      />

                      {/* Users & RBAC (ADMIN only) */}
                      <Route
                        path="/users"
                        element={
                          <ProtectedRoute allowedRoles={ADMIN_ONLY}>
                            <UsersPage />
                          </ProtectedRoute>
                        }
                      />

                      {/* System Settings (ALL read, ADMIN write) */}
                      <Route
                        path="/settings"
                        element={
                          <ProtectedRoute allowedRoles={ALL_ROLES}>
                            <SettingsPage />
                          </ProtectedRoute>
                        }
                      />

                      {/* 404 */}
                      <Route path="*" element={<NotFoundPage />} />
                    </Routes>
                  </AppLayout>
                }
              />
            </Routes>
          </BrowserRouter>
        </AppStoreProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
