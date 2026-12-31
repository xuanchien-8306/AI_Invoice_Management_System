import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '../components/ui/Toast';
import { AppStoreProvider } from '../services/mock/mockStore';
import { AuthProvider } from '../features/auth/context/AuthContext';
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
                      <Route path="/" element={<DashboardPage />} />

                      {/* Invoices */}
                      <Route path="/invoices" element={<InvoicesListPage />} />
                      <Route path="/invoices/upload" element={<InvoiceUploadPage />} />
                      <Route path="/invoices/:id" element={<InvoiceReviewPage />} />
                      <Route path="/invoices/:id/ai-result" element={<AiResultPage />} />
                      <Route path="/reconciliation" element={<ReconciliationAlertsPage />} />

                      {/* Suppliers (Connected to real Backend API) */}
                      <Route path="/suppliers" element={<SuppliersListPage />} />
                      <Route path="/suppliers/new" element={<SupplierFormPage />} />
                      <Route path="/suppliers/:id" element={<SupplierDetailPage />} />
                      <Route path="/suppliers/:id/edit" element={<SupplierFormPage />} />

                      {/* Approvals */}
                      <Route path="/approvals" element={<ApprovalsListPage />} />
                      <Route path="/approvals/:id" element={<ApprovalDetailPage />} />

                      {/* Payments */}
                      <Route path="/payments" element={<PaymentsPage />} />

                      {/* Reports */}
                      <Route path="/reports" element={<ReportsPage />} />

                      {/* Audit Log */}
                      <Route path="/audit" element={<AuditLogPage />} />

                      {/* Users & RBAC */}
                      <Route path="/users" element={<UsersPage />} />

                      {/* System Settings (Connected to real Backend API) */}
                      <Route path="/settings" element={<SettingsPage />} />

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
