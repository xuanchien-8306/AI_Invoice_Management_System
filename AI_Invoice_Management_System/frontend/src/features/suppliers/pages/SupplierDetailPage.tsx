import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAppStore } from '../../../services/mock/mockStore';
import { formatDate, formatVnd } from '../../../utils/format';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import {
  ApprovalStatusBadge,
  BankVerificationBadge,
  PaymentStatusBadge,
  SupplierStatusBadge,
} from '../../../components/ui/Badge';
import { Modal } from '../../../components/ui/Modal';
import { FormInput } from '../../../components/ui/FormFields';
import { EmptyState } from '../../../components/ui/States';
import { useToast } from '../../../components/ui/Toast';

export function SupplierDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { suppliers, invoices, verifySupplierBankAccount, addSupplierBankAccount } = useAppStore();
  const { showToast } = useToast();

  const supplier = suppliers.find((s) => s.id === id) ?? suppliers[0];
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [bankName, setBankName] = useState('');
  const [branch, setBranch] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountHolder, setAccountHolder] = useState(supplier?.name.toUpperCase() ?? '');
  const [bankError, setBankError] = useState('');

  if (!supplier) {
    return (
      <EmptyState
        title="Không tìm thấy nhà cung cấp"
        description="Hồ sơ nhà cung cấp không tồn tại."
        action={<Button onClick={() => navigate('/suppliers')}>Quay lại danh sách</Button>}
      />
    );
  }

  const supplierInvoices = invoices.filter((i) => i.supplierId === supplier.id);

  const handleVerifyBank = (bankId: string, status: 'VERIFIED' | 'REJECTED') => {
    const res = verifySupplierBankAccount(supplier.id, bankId, status);
    if (!res.ok) {
      showToast('Không thể xác minh STK', 'error', res.error);
      return;
    }
    showToast(
      status === 'VERIFIED' ? 'Đã xác minh STK ngân hàng (Maker–Checker)' : 'Đã từ chối STK ngân hàng',
      status === 'VERIFIED' ? 'success' : 'warning'
    );
  };

  const handleAddBank = (e: FormEvent) => {
    e.preventDefault();
    if (!bankName.trim() || !accountNumber.trim() || !accountHolder.trim()) {
      setBankError('Vui lòng nhập đầy đủ Tên ngân hàng, Số tài khoản và Tên chủ tài khoản.');
      return;
    }
    addSupplierBankAccount(supplier.id, {
      bankName: bankName.trim(),
      branch: branch.trim() || 'Chi nhánh TP.HCM',
      accountNumber: accountNumber.trim(),
      accountHolder: accountHolder.trim(),
    });
    setBankModalOpen(false);
    setBankName('');
    setBranch('');
    setAccountNumber('');
    setBankError('');
    showToast(
      'Đã thêm STK ngân hàng mới',
      'info',
      'STK đang ở trạng thái Chờ xác minh (Maker–Checker) bởi Quản lý.'
    );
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
            {supplier.code} · MST: {supplier.taxCode || 'Không có'} · {supplier.address}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            icon="edit"
            onClick={() => navigate(`/suppliers/${supplier.id}/edit`)}
          >
            Chỉnh sửa
          </Button>
          <Button variant="secondary" icon="arrow_back" onClick={() => navigate('/suppliers')}>
            Danh sách NCC
          </Button>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-muted">Tổng giá trị đã xuất</span>
          <span className="font-headline text-headline-lg text-on-surface tabular-nums">
            {formatVnd(supplier.totalInvoiced)}
          </span>
        </Card>
        <Card className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-muted">Công nợ còn phải trả</span>
          <span className="font-headline text-headline-lg text-primary tabular-nums">
            {formatVnd(supplier.outstandingDebt)}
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
      </div>

      {/* Maker-Checker Bank Accounts */}
      <Card className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-title text-title-lg text-on-surface">
              Tài khoản ngân hàng & Xác minh Maker–Checker
            </h3>
            <p className="font-body text-body-sm text-on-surface-muted">
              STK do Kế toán tạo phải được Quản lý khác xác minh (SoD) trước khi dùng để thanh toán.
            </p>
          </div>
          <Button size="sm" icon="add" onClick={() => setBankModalOpen(true)}>
            Thêm tài khoản ngân hàng
          </Button>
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
                      <p className="font-label text-label-md text-on-surface">{ba.bankName}</p>
                      <p className="font-body text-[12px] text-on-surface-muted">{ba.branch}</p>
                    </td>
                    <td className="py-3 px-3 font-label text-label-lg tabular-nums">
                      {ba.accountNumber}
                    </td>
                    <td className="py-3 px-3 font-body text-body-sm">{ba.accountHolder}</td>
                    <td className="py-3 px-3 font-body text-[12px] text-on-surface-muted">
                      Tạo: {ba.createdBy}
                      {ba.verifiedBy && <span className="block">Duyệt: {ba.verifiedBy}</span>}
                    </td>
                    <td className="py-3 px-3">
                      <BankVerificationBadge status={ba.status} />
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      {ba.status === 'PENDING_VERIFICATION' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="sm"
                            onClick={() => handleVerifyBank(ba.id, 'VERIFIED')}
                          >
                            Xác minh
                          </Button>
                          <Button
                            variant="danger-soft"
                            size="sm"
                            onClick={() => handleVerifyBank(ba.id, 'REJECTED')}
                          >
                            Từ chối
                          </Button>
                        </div>
                      ) : (
                        <span className="font-body text-[12px] text-on-surface-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Supplier Invoices History */}
      <Card className="flex flex-col gap-4">
        <h3 className="font-title text-title-lg text-on-surface">
          Lịch sử hóa đơn ({supplierInvoices.length})
        </h3>
        {supplierInvoices.length === 0 ? (
          <p className="font-body text-body-sm text-on-surface-muted">
            Chưa có hóa đơn nào từ nhà cung cấp này.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-subtle bg-surface">
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">Mã HĐ</th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">Ngày lập</th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-right">
                    Tổng tiền
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Phê duyệt
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Thanh toán
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-subtle">
                {supplierInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-surface">
                    <td className="py-3 px-3">
                      <Link
                        to={`/invoices/${inv.id}`}
                        className="font-label text-label-lg text-primary hover:underline tabular-nums"
                      >
                        {inv.code}
                      </Link>
                    </td>
                    <td className="py-3 px-3 font-body text-body-sm tabular-nums">
                      {formatDate(inv.issueDate)}
                    </td>
                    <td className="py-3 px-3 text-right font-label text-label-md tabular-nums">
                      {formatVnd(inv.totalAmount)}
                    </td>
                    <td className="py-3 px-3">
                      <ApprovalStatusBadge status={inv.approvalStatus} />
                    </td>
                    <td className="py-3 px-3">
                      <PaymentStatusBadge status={inv.paymentStatus} isOverdue={inv.isOverdue} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={bankModalOpen}
        onClose={() => setBankModalOpen(false)}
        title="Thêm tài khoản ngân hàng NCC"
        subtitle="STK mới sẽ ở trạng thái Chờ xác minh cho đến khi Quản lý kiểm tra và duyệt."
        footer={
          <>
            <Button variant="secondary" onClick={() => setBankModalOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleAddBank}>Lưu STK</Button>
          </>
        }
      >
        <form onSubmit={handleAddBank} className="flex flex-col gap-3.5">
          <FormInput
            id="bank-name"
            label="Tên ngân hàng"
            required
            placeholder="VD: Vietcombank, Techcombank, ACB..."
            value={bankName}
            onChange={(e) => setBankName(e.target.value)}
          />
          <FormInput
            id="bank-branch"
            label="Chi nhánh"
            placeholder="VD: Chi nhánh TP.HCM"
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
          />
          <FormInput
            id="bank-acc"
            label="Số tài khoản"
            required
            placeholder="Nhập chính xác số tài khoản"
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
          {bankError && <p className="font-body text-body-sm text-error">{bankError}</p>}
        </form>
      </Modal>
    </div>
  );
}
