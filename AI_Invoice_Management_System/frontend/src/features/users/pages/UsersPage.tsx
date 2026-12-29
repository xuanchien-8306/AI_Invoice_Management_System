import { useState, type FormEvent } from 'react';
import { useAppStore } from '../../../services/mock/mockStore';
import type { UserRole, UserStatus } from '../../../types/common';
import type { UserAccount } from '../../../services/mock/mockData';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { StatusBadge } from '../../../components/ui/Badge';
import { Modal } from '../../../components/ui/Modal';
import { FormInput, FormSelect } from '../../../components/ui/FormFields';
import { useToast } from '../../../components/ui/Toast';

const roleLabelMap: Record<UserRole, string> = {
  ADMIN: 'Quản trị hệ thống (ADMIN)',
  ACCOUNTANT: 'Kế toán viên (ACCOUNTANT)',
  MANAGER: 'Quản lý / Kế toán trưởng (MANAGER)',
};

const RBAC_MATRIX = [
  { feature: 'Quản lý tài khoản, vai trò & cấu hình hệ thống', admin: true, accountant: false, manager: false, note: 'Không tự khóa ADMIN duy nhất' },
  { feature: 'Tải lên hóa đơn, rà soát AI & trình phê duyệt', admin: false, accountant: true, manager: false, note: 'ADMIN không nhập liệu tài chính' },
  { feature: 'Tạo/sửa nhà cung cấp & thêm STK ngân hàng (Maker)', admin: false, accountant: true, manager: false, note: 'STK mới ở trạng thái chờ xác minh' },
  { feature: 'Xác minh / từ chối STK ngân hàng (Checker)', admin: false, accountant: false, manager: true, note: 'SoD: verified_by ≠ created_by' },
  { feature: 'Phê duyệt / Yêu cầu sửa / Từ chối / Hủy duyệt hóa đơn', admin: false, accountant: false, manager: true, note: 'SoD: approver ≠ creator & submitter' },
  { feature: 'Ghi nhận thanh toán nhiều đợt & hủy bút toán (VOID)', admin: false, accountant: true, manager: false, note: 'Chỉ trên hóa đơn APPROVED' },
  { feature: 'Xem báo cáo tài chính & xuất Excel/CSV', admin: false, accountant: true, manager: true, note: 'Mọi lượt xuất đều ghi Audit Log' },
  { feature: 'Xem Nhật ký kiểm toán (chỉ đọc — append-only)', admin: true, accountant: true, manager: true, note: 'Cấm xóa cứng trên mọi vai trò' },
];

export function UsersPage() {
  const { users, saveUser, updateUserStatus } = useAppStore();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'USERS' | 'RBAC'>('USERS');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('Phòng Tài chính - Kế toán');
  const [role, setRole] = useState<UserRole>('ACCOUNTANT');
  const [status, setStatus] = useState<UserStatus>('ACTIVE');
  const [error, setError] = useState('');

  const openCreate = () => {
    setEditingUser(null);
    setFullName('');
    setEmail('');
    setPhone('');
    setDepartment('Phòng Tài chính - Kế toán');
    setRole('ACCOUNTANT');
    setStatus('ACTIVE');
    setError('');
    setModalOpen(true);
  };

  const openEdit = (u: UserAccount) => {
    setEditingUser(u);
    setFullName(u.fullName);
    setEmail(u.email);
    setPhone(u.phone);
    setDepartment(u.department);
    setRole(u.role);
    setStatus(u.status);
    setError('');
    setModalOpen(true);
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) {
      setError('Vui lòng nhập đầy đủ Họ tên và Email đăng nhập.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Địa chỉ email không đúng định dạng.');
      return;
    }
    saveUser(
      {
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        department: department.trim(),
        role,
        status,
      },
      editingUser?.id
    );
    setModalOpen(false);
    showToast(
      editingUser ? 'Đã cập nhật tài khoản người dùng' : 'Đã tạo tài khoản mới',
      'success',
      'Thay đổi phân quyền đã được ghi nhận vào Nhật ký kiểm toán.'
    );
  };

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-md text-on-surface">
            Quản lý người dùng & Phân quyền RBAC
          </h2>
          <p className="font-body text-body-sm text-on-surface-muted">
            Mỗi tài khoản mang đúng 1 vai trò chuẩn (ADMIN, ACCOUNTANT, MANAGER) tuân thủ tách biệt
            nhiệm vụ SoD.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1 rounded-lg bg-surface-card border border-outline-subtle p-1">
            <button
              type="button"
              onClick={() => setTab('USERS')}
              className={`px-3 py-1.5 rounded-md font-label text-label-md ${
                tab === 'USERS'
                  ? 'bg-primary-soft text-on-primary-soft'
                  : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              Danh sách tài khoản ({users.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('RBAC')}
              className={`px-3 py-1.5 rounded-md font-label text-label-md ${
                tab === 'RBAC'
                  ? 'bg-primary-soft text-on-primary-soft'
                  : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              Ma trận phân quyền
            </button>
          </div>
          <Button icon="person_add" onClick={openCreate}>
            Thêm người dùng
          </Button>
        </div>
      </section>

      {tab === 'USERS' ? (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-subtle bg-surface">
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Nhân sự
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Phòng ban
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Vai trò
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Đăng nhập gần nhất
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
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-surface">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-3">
                        <span className="w-9 h-9 rounded-full bg-primary-soft text-on-primary-soft font-label text-label-md flex items-center justify-center shrink-0">
                          {u.initials}
                        </span>
                        <div>
                          <p className="font-label text-label-lg text-on-surface">{u.fullName}</p>
                          <p className="font-body text-[12px] text-on-surface-muted">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-body text-body-sm">{u.department}</td>
                    <td className="py-3 px-3">
                      <StatusBadge
                        label={u.role}
                        tone={
                          u.role === 'ADMIN'
                            ? 'primary'
                            : u.role === 'MANAGER'
                              ? 'warning'
                              : 'neutral'
                        }
                        icon="badge"
                      />
                    </td>
                    <td className="py-3 px-3 font-body text-body-sm text-on-surface-muted tabular-nums">
                      {u.lastLogin}
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge
                        label={
                          u.status === 'ACTIVE'
                            ? 'Đang hoạt động'
                            : u.status === 'LOCKED'
                              ? 'Tạm khóa'
                              : 'Ngừng hoạt động'
                        }
                        tone={
                          u.status === 'ACTIVE'
                            ? 'success'
                            : u.status === 'LOCKED'
                              ? 'error'
                              : 'neutral'
                        }
                        icon={u.status === 'ACTIVE' ? 'check_circle' : 'lock'}
                      />
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Button variant="secondary" size="sm" onClick={() => openEdit(u)}>
                          Chỉnh sửa
                        </Button>
                        <Button
                          variant={u.status === 'ACTIVE' ? 'danger-soft' : 'ghost'}
                          size="sm"
                          onClick={() => {
                            const next = u.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE';
                            updateUserStatus(u.id, next);
                            showToast(
                              next === 'LOCKED'
                                ? `Đã khóa tài khoản ${u.fullName}`
                                : `Đã mở khóa tài khoản ${u.fullName}`,
                              'info'
                            );
                          }}
                        >
                          {u.status === 'ACTIVE' ? 'Khóa' : 'Mở khóa'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card className="flex flex-col gap-3">
          <h3 className="font-title text-title-lg text-on-surface">
            Phân quyền chức năng theo vai trò (Kiểm soát tại Backend)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-subtle bg-surface">
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Nhóm chức năng nghiệp vụ
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-center">
                    ADMIN
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-center">
                    ACCOUNTANT
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted text-center">
                    MANAGER
                  </th>
                  <th className="py-2.5 px-3 font-label text-label-md text-on-surface-muted">
                    Ràng buộc SoD
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-subtle">
                {RBAC_MATRIX.map((row) => (
                  <tr key={row.feature}>
                    <td className="py-3 px-3 font-label text-label-md text-on-surface">
                      {row.feature}
                    </td>
                    {[row.admin, row.accountant, row.manager].map((allowed, idx) => (
                      <td key={idx} className="py-3 px-3 text-center">
                        <StatusBadge
                          label={allowed ? 'Có' : 'Không'}
                          tone={allowed ? 'success' : 'neutral'}
                        />
                      </td>
                    ))}
                    <td className="py-3 px-3 font-body text-body-sm text-on-surface-muted">
                      {row.note}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingUser ? `Chỉnh sửa người dùng — ${editingUser.fullName}` : 'Thêm người dùng mới'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleSave}>Lưu tài khoản</Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="flex flex-col gap-3.5">
          <FormInput
            id="usr-name"
            label="Họ và tên"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
          <FormInput
            id="usr-email"
            label="Email đăng nhập"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <FormInput
              id="usr-phone"
              label="Số điện thoại"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <FormInput
              id="usr-dept"
              label="Phòng ban"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
            />
          </div>
          <FormSelect
            id="usr-role"
            label="Vai trò (RBAC)"
            required
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            options={[
              { value: 'ACCOUNTANT', label: roleLabelMap.ACCOUNTANT },
              { value: 'MANAGER', label: roleLabelMap.MANAGER },
              { value: 'ADMIN', label: roleLabelMap.ADMIN },
            ]}
          />
          {error && <p className="font-body text-body-sm text-error">{error}</p>}
        </form>
      </Modal>
    </div>
  );
}
