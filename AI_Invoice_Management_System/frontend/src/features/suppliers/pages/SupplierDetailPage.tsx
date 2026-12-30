import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/context/AuthContext';
import { ApiError } from '../../../services/api/apiClient';
import {
  supplierApi,
  type BankAccountDto,
  type SupplierDetailDto,
} from '../../../services/api/supplierApi';
import type { SupplierStatus } from '../../../types/common';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import {
  BankVerificationBadge,
  StatusBadge,
  SupplierStatusBadge,
} from '../../../components/ui/Badge';
import { ConfirmDialog, Modal } from '../../../components/ui/Modal';
import { FormInput } from '../../../components/ui/FormFields';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { useToast } from '../../../components/ui/Toast';

export function SupplierDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const isAccountant = user?.role === 'ACCOUNTANT';
  const isManager = user?.role === 'MANAGER';

  const [supplier, setSupplier] = useState<SupplierDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Bank modal (create / edit)
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [editingBank, setEditingBank] = useState<BankAccountDto | null>(null);
  const [bankName, setBankName] = useState('');
  const [branchName, setBranchName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [defaultAccount, setDefaultAccount] = useState(false);
  const [bankError, setBankError] = useState('');

  // Status / Verify confirmation dialogs
  const [statusDialog, setStatusDialog] = useState<SupplierStatus | null>(null);
  const [verifyDialog, setVerifyDialog] = useState<{
    bankId: string;
    decision: 'VERIFIED' | 'REJECTED';
  } | null>(null);

  const loadDetail = useCallback(async () => {
    if (!id || !isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await supplierApi.getSupplier(id);
      setSupplier(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không tải được chi tiết nhà cung cấp.');
    } finally {
      setLoading(false);
    }
  }, [id, isAuthenticated]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  if (!isAuthenticated) {
    return (
      <EmptyState
        icon="lock"
        title="Vui lòng đăng nhập"
        description="Đăng nhập để xem chi tiết nhà cung cấp và quản lý tài khoản ngân hàng."
        action={<Button onClick={() => navigate('/login')}>Đăng nhập</Button>}
      />
    );
  }

  if (loading) return <LoadingState message="Đang tải hồ sơ nhà cung cấp..." />;
  if (error || !supplier) {
    return (
      <ErrorState
        description={error || 'Không tìm thấy nhà cung cấp.'}
        onRetry={loadDetail}
      />
    );
  }

  const openAddBank = () => {
    setEditingBank(null);
    setBankName('');
    setBranchName('');
    setAccountNumber('');
    setAccountHolder(supplier.name.toUpperCase());
    setDefaultAccount(supplier.bankAccounts.length === 0);
    setBankError('');
    setBankModalOpen(true);
  };

  const openEditBank = (ba: BankAccountDto) => {
    setEditingBank(ba);
    setBankName(ba.bankName);
    setBranchName(ba.branchName ?? '');
    setAccountNumber(ba.accountNumber);
    setAccountHolder(ba.accountHolder);
    setDefaultAccount(ba.defaultAccount);
    setBankError('');
    setBankModalOpen(true);
  };

  const handleSaveBank = async (e: FormEvent) => {
    e.preventDefault();
    if (!bankName.trim() || !accountNumber.trim() || !accountHolder.trim()) {
      setBankError('Vui lòng nhập đầy đủ Tên ngân hàng, Số tài khoản và Tên chủ tài khoản.');
      return;
    }
    try {
      const payload = {
        bankName: bankName.trim(),
        branchName: branchName.trim() || undefined,
        accountNumber: accountNumber.trim(),
        accountHolder: accountHolder.trim(),
        defaultAccount,
      };
      if (editingBank) {
        await supplierApi.updateBankAccount(editingBank.id, payload);
        showToast('Đã cập nhật tài khoản ngân hàng', 'success');
      } else {
        await supplierApi.addBankAccount(supplier.id, payload);
        showToast('Đã thêm STK mới (chờ Quản lý xác minh Maker–Checker)', 'info');
      }
      setBankModalOpen(false);
      await loadDetail();
    } catch (err) {
      setBankError(err instanceof ApiError ? err.message : 'Lưu STK thất bại.');
    }
  };

  const handleConfirmVerify = async (reason?: string) => {
    if (!verifyDialog) return;
    try {
      await supplierApi.verifyBankAccount(verifyDialog.bankId, verifyDialog.decision, reason);
      showToast(
        verifyDialog.decision === 'VERIFIED'
          ? 'Đã xác minh STK ngân hàng (VERIFIED)'
          : 'Đã từ chối STK ngân hàng (REJECTED)',
        verifyDialog.decision === 'VERIFIED' ? 'success' : 'warning'
      );
      await loadDetail();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Xác minh thất bại', 'error');
    } finally {
      setVerifyDialog(null);
    }
  };

  const handleConfirmStatus = async (reason?: string) => {
    if (!statusDialog) return;
    try {
      const updated = await supplierApi.updateSupplierStatus(supplier.id, statusDialog, reason);
      setSupplier(updated);
      showToast(`Đã chuyển trạng thái nhà cung cấp sang ${statusDialog}`, 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Cập nhật trạng thái thất bại', 'error');
    } finally {
      setStatusDialog(null);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-headline text-headline-md text-on-surface">{supplier.name}</h2>
            <SupplierStatusBadge status={supplier.status} />
          </div>
          <p className="font-body text-body-sm text-on-surface-muted tabular-nums">
            MST: {supplier.taxCode || 'Không có'} · {supplier.address || 'Chưa cập nhật địa chỉ'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isAccountant && (
            <>
              <Button
                variant="secondary"
                size="sm"
                icon="edit"
                onClick={() => navigate(`/suppliers/${supplier.id}/edit`)}
              >
                Chỉnh sửa
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setStatusDialog(supplier.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE')
                }
              >
                {supplier.status === 'ACTIVE' ? 'Ngừng giao dịch' : 'Kích hoạt lại'}
              </Button>
            </>
          )}
          {isManager && supplier.status !== 'BLACKLISTED' && (
            <Button
              variant="danger-soft"
              size="sm"
              icon="gpp_maybe"
              onClick={() => setStatusDialog('SUSPENDED')}
            >
              Tạm khóa rà soát
            </Button>
          )}
          <Button variant="secondary" size="sm" icon="arrow_back" onClick={() => navigate('/suppliers')}>
            Danh sách NCC
          </Button>
        </div>
      </section>

      {supplier.statusReason && (
        <div className="rounded-lg bg-warning-container text-on-warning-container px-4 py-3 font-body text-body-sm">
          <strong>Lý do trạng thái hiện tại:</strong> {supplier.statusReason}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-muted">Người liên hệ</span>
          <span className="font-title text-title-md text-on-surface">
            {supplier.contactName || '—'}
          </span>
          <span className="font-body text-body-sm text-on-surface-muted">
            {supplier.contactPhone || '—'} · {supplier.contactEmail || '—'}
          </span>
        </Card>
        <Card className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-muted">
            Hạn thanh toán mặc định
          </span>
          <span className="font-headline text-headline-lg text-on-surface tabular-nums">
            {supplier.defaultPaymentTermsDays} ngày
          </span>
        </Card>
        <Card className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-muted">
            Số tài khoản ngân hàng
          </span>
          <span className="font-headline text-headline-lg text-primary tabular-nums">
            {supplier.bankAccounts.length} tài khoản
          </span>
        </Card>
      </div>

      {/* Maker-Checker Bank Accounts */}
      <Card className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-title text-title-lg text-on-surface">
              Tài khoản ngân hàng & Xác minh Maker–Checker
            </h3>
            <p className="font-body text-body-sm text-on-surface-muted">
              ACCOUNTANT thêm/sửa STK (Maker) → MANAGER khác người tạo xác minh (Checker, tuân thủ
              SoD ở cả Backend và PostgreSQL).
            </p>
          </div>
          {isAccountant && supplier.status !== 'INACTIVE' && (
            <Button size="sm" icon="add" onClick={openAddBank}>
              Thêm tài khoản ngân hàng
            </Button>
          )}
        </div>

        {supplier.bankAccounts.length === 0 ? (
          <p className="font-body text-body-sm text-on-surface-muted py-4">
            Nhà cung cấp chưa có tài khoản ngân hàng nào.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-subtle bg-surface">
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Ngân hàng / Chi nhánh
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Số tài khoản
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Chủ tài khoản
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Người tạo / Xác minh
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Trạng thái
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-subtle">
                {supplier.bankAccounts.map((ba) => (
                  <tr key={ba.id}>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-label text-label-md text-on-surface">
                          {ba.bankName}
                        </span>
                        {ba.defaultAccount && (
                          <StatusBadge label="Mặc định" tone="primary" />
                        )}
                      </div>
                      <p className="font-body text-[12px] text-on-surface-muted">
                        {ba.branchName || '—'}
                      </p>
                    </td>
                    <td className="py-3 px-3 font-label text-label-lg tabular-nums">
                      {ba.accountNumber}
                    </td>
                    <td className="py-3 px-3 font-body text-body-sm">{ba.accountHolder}</td>
                    <td className="py-3 px-3 font-body text-[12px] text-on-surface-muted">
                      Tạo: {ba.createdByName}
                      {ba.verifiedByName && (
                        <span className="block">Duyệt: {ba.verifiedByName}</span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <BankVerificationBadge status={ba.verificationStatus} />
                      {ba.rejectionReason && (
                        <span className="block font-body text-[11px] text-error mt-1">
                          {ba.rejectionReason}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {isAccountant && (
                          <Button
                            variant="ghost"
                            size="sm"
                            icon="edit"
                            onClick={() => openEditBank(ba)}
                          />
                        )}
                        {isManager && ba.verificationStatus === 'PENDING_VERIFICATION' && (
                          <>
                            <Button
                              size="sm"
                              onClick={() =>
                                setVerifyDialog({ bankId: ba.id, decision: 'VERIFIED' })
                              }
                            >
                              Xác minh
                            </Button>
                            <Button
                              variant="danger-soft"
                              size="sm"
                              onClick={() =>
                                setVerifyDialog({ bankId: ba.id, decision: 'REJECTED' })
                              }
                            >
                              Từ chối
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add/Edit Bank Modal */}
      <Modal
        open={bankModalOpen}
        onClose={() => setBankModalOpen(false)}
        title={editingBank ? 'Cập nhật tài khoản ngân hàng' : 'Thêm tài khoản ngân hàng NCC'}
        subtitle="Khi thêm mới hoặc sửa thông tin STK, trạng thái sẽ chuyển về Chờ xác minh (Maker–Checker)."
        footer={
          <>
            <Button variant="secondary" onClick={() => setBankModalOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleSaveBank}>Lưu STK</Button>
          </>
        }
      >
        <form onSubmit={handleSaveBank} className="flex flex-col gap-3.5">
          <FormInput
            id="bank-name"
            label="Tên ngân hàng"
            required
            placeholder="VD: Ngân hàng Mẫu A"
            value={bankName}
            onChange={(e) => setBankName(e.target.value)}
          />
          <FormInput
            id="bank-branch"
            label="Chi nhánh"
            placeholder="VD: Chi nhánh TP.HCM"
            value={branchName}
            onChange={(e) => setBranchName(e.target.value)}
          />
          <FormInput
            id="bank-acc"
            label="Số tài khoản"
            required
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value)}
          />
          <FormInput
            id="bank-holder"
            label="Tên chủ tài khoản"
            required
            value={accountHolder}
            onChange={(e) => setAccountHolder(e.target.value)}
          />
          <label className="inline-flex items-center gap-2 font-label text-label-md">
            <input
              type="checkbox"
              checked={defaultAccount}
              onChange={(e) => setDefaultAccount(e.target.checked)}
              className="rounded border-outline text-primary focus:ring-primary"
            />
            <span>Đặt làm tài khoản thanh toán mặc định</span>
          </label>
          {bankError && <p className="font-body text-body-sm text-error">{bankError}</p>}
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(verifyDialog)}
        onClose={() => setVerifyDialog(null)}
        onConfirm={handleConfirmVerify}
        title={
          verifyDialog?.decision === 'VERIFIED'
            ? 'Xác minh tài khoản ngân hàng NCC'
            : 'Từ chối tài khoản ngân hàng NCC'
        }
        description={
          verifyDialog?.decision === 'VERIFIED'
            ? 'Xác nhận STK này đã được đối chiếu đúng với hợp đồng/thông báo chính thức của nhà cung cấp.'
            : 'Vui lòng nhập lý do từ chối (tối thiểu 10 ký tự) để lưu vào Nhật ký kiểm toán.'
        }
        confirmLabel={verifyDialog?.decision === 'VERIFIED' ? 'Xác minh STK' : 'Từ chối STK'}
        variant={verifyDialog?.decision === 'VERIFIED' ? 'primary' : 'danger'}
        requireReason={verifyDialog?.decision === 'REJECTED'}
      />

      <ConfirmDialog
        open={Boolean(statusDialog)}
        onClose={() => setStatusDialog(null)}
        onConfirm={handleConfirmStatus}
        title={`Chuyển trạng thái nhà cung cấp sang ${statusDialog ?? ''}`}
        description="Thao tác thay đổi trạng thái nhà cung cấp sẽ được ghi nhận vào Nhật ký kiểm toán bất biến."
        confirmLabel="Xác nhận"
        variant={statusDialog === 'ACTIVE' ? 'primary' : 'danger'}
        requireReason={statusDialog === 'SUSPENDED' || statusDialog === 'BLACKLISTED'}
      />
    </div>
  );
}
