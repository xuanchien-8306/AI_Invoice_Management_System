import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/context/AuthContext';
import { ApiError } from '../../../services/api/apiClient';
import { supplierApi } from '../../../services/api/supplierApi';
import type { SupplierType } from '../../../types/common';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { FormInput, FormSelect } from '../../../components/ui/FormFields';
import { EmptyState, LoadingState } from '../../../components/ui/States';
import { useToast } from '../../../components/ui/Toast';

const TAX_CODE_REGEX = /^(\d{10}|\d{10}-\d{3})$/;

export function SupplierFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const isEdit = Boolean(id);
  const isAccountant = user?.role === 'ACCOUNTANT';

  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);

  const [name, setName] = useState('');
  const [taxCode, setTaxCode] = useState('');
  const [supplierType, setSupplierType] = useState<SupplierType>('DOMESTIC_ENTERPRISE');
  const [address, setAddress] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactName, setContactName] = useState('');
  const [terms, setTerms] = useState('30');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isEdit || !id || !isAuthenticated) return;
    setLoading(true);
    supplierApi
      .getSupplier(id)
      .then((s) => {
        setName(s.name);
        setTaxCode(s.taxCode ?? '');
        setSupplierType(s.supplierType);
        setAddress(s.address ?? '');
        setContactEmail(s.contactEmail ?? '');
        setContactPhone(s.contactPhone ?? '');
        setContactName(s.contactName ?? '');
        setTerms(String(s.defaultPaymentTermsDays));
      })
      .catch((err) => {
        showToast(err instanceof ApiError ? err.message : 'Không tải được hồ sơ NCC', 'error');
        navigate('/suppliers');
      })
      .finally(() => setLoading(false));
  }, [id, isEdit, isAuthenticated, navigate, showToast]);

  if (!isAuthenticated) {
    return (
      <EmptyState
        icon="lock"
        title="Vui lòng đăng nhập"
        description="Cần đăng nhập với vai trò Kế toán viên (ACCOUNTANT) để tạo hoặc sửa nhà cung cấp."
        action={<Button onClick={() => navigate('/login')}>Đăng nhập</Button>}
      />
    );
  }

  if (!isAccountant) {
    return (
      <EmptyState
        icon="gpp_maybe"
        title="Không có quyền thao tác"
        description="Theo ma trận phân quyền SRS, chỉ vai trò Kế toán viên (ACCOUNTANT) được tạo hoặc chỉnh sửa thông tin nhà cung cấp."
        action={
          <Button variant="secondary" onClick={() => navigate('/suppliers')}>
            Quay lại danh sách
          </Button>
        }
      />
    );
  }

  if (loading) return <LoadingState message="Đang tải thông tin nhà cung cấp..." />;

  const validate = () => {
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = 'Vui lòng nhập tên pháp lý của nhà cung cấp.';
    const cleanTax = taxCode.trim();
    if (supplierType === 'DOMESTIC_ENTERPRISE' && !cleanTax) {
      next.taxCode = 'Doanh nghiệp trong nước bắt buộc nhập Mã số thuế (10 hoặc 13 ký tự).';
    } else if (cleanTax && supplierType !== 'FOREIGN_VENDOR' && !TAX_CODE_REGEX.test(cleanTax)) {
      next.taxCode = 'Mã số thuế không đúng định dạng (VD: 0100000001 hoặc 0100000001-001).';
    }
    if (contactEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      next.contactEmail = 'Địa chỉ email không hợp lệ.';
    }
    const termsNum = Number(terms);
    if (Number.isNaN(termsNum) || termsNum < 0 || termsNum > 365) {
      next.terms = 'Hạn thanh toán mặc định phải từ 0 đến 365 ngày.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      const payload = {
        supplierType,
        taxCode: taxCode.trim() || undefined,
        name: name.trim(),
        address: address.trim() || undefined,
        contactName: contactName.trim() || undefined,
        contactPhone: contactPhone.trim() || undefined,
        contactEmail: contactEmail.trim() || undefined,
        defaultPaymentTermsDays: Number(terms),
      };
      const saved =
        isEdit && id
          ? await supplierApi.updateSupplier(id, payload)
          : await supplierApi.createSupplier(payload);
      showToast(
        isEdit ? 'Đã cập nhật hồ sơ nhà cung cấp' : 'Đã tạo nhà cung cấp mới',
        'success'
      );
      navigate(`/suppliers/${saved.id}`);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fieldErrors) setErrors(err.fieldErrors);
        showToast(err.message, 'error');
      } else {
        showToast('Lưu nhà cung cấp thất bại', 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-5 max-w-4xl">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-md text-on-surface">
            {isEdit ? 'Chỉnh sửa hồ sơ nhà cung cấp' : 'Thêm nhà cung cấp mới'}
          </h2>
          <p className="font-body text-body-sm text-on-surface-muted">
            Hệ thống tự động chuẩn hóa và kiểm tra trùng lặp mã số thuế trên PostgreSQL.
          </p>
        </div>
        <Button variant="secondary" icon="arrow_back" onClick={() => navigate('/suppliers')}>
          Quay lại
        </Button>
      </section>

      <form onSubmit={handleSubmit} noValidate>
        <Card className="flex flex-col gap-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <FormInput
                id="sup-name"
                label="Tên pháp lý nhà cung cấp"
                required
                placeholder="VD: Công ty TNHH Vận tải Mẫu"
                value={name}
                onChange={(e) => setName(e.target.value)}
                error={errors.name}
              />
            </div>

            <FormSelect
              id="sup-type"
              label="Phân loại nhà cung cấp"
              required
              value={supplierType}
              onChange={(e) => setSupplierType(e.target.value as SupplierType)}
              options={[
                { value: 'DOMESTIC_ENTERPRISE', label: 'Doanh nghiệp trong nước (Bắt buộc MST)' },
                { value: 'HOUSEHOLD_BUSINESS', label: 'Hộ kinh doanh' },
                { value: 'FOREIGN_VENDOR', label: 'Nhà cung cấp nước ngoài' },
              ]}
            />

            <FormInput
              id="sup-tax"
              label="Mã số thuế (MST)"
              required={supplierType === 'DOMESTIC_ENTERPRISE'}
              placeholder="VD: 0100000001 hoặc 0100000001-001"
              hint="10 chữ số cho trụ sở chính hoặc 13 ký tự cho chi nhánh."
              value={taxCode}
              onChange={(e) => setTaxCode(e.target.value)}
              error={errors.taxCode}
            />

            <FormInput
              id="sup-terms"
              label="Hạn thanh toán mặc định (ngày)"
              type="number"
              min={0}
              max={365}
              required
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              error={errors.terms}
            />

            <FormInput
              id="sup-contact"
              label="Người liên hệ"
              placeholder="VD: Nguyễn Văn A"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
            />

            <FormInput
              id="sup-phone"
              label="Số điện thoại"
              placeholder="VD: 028 0000 0001"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
            />

            <FormInput
              id="sup-email"
              label="Email nhận đối chiếu công nợ"
              type="email"
              placeholder="ketoan@nhacungcap.local"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              error={errors.contactEmail}
            />

            <div className="md:col-span-2">
              <FormInput
                id="sup-address"
                label="Địa chỉ trụ sở"
                placeholder="Số nhà, đường, quận/huyện, tỉnh/thành phố"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-outline-subtle">
            <Button variant="secondary" onClick={() => navigate('/suppliers')}>
              Hủy bỏ
            </Button>
            <Button type="submit" icon="save" loading={submitting}>
              {isEdit ? 'Lưu thay đổi' : 'Tạo nhà cung cấp'}
            </Button>
          </div>
        </Card>
      </form>
    </div>
  );
}
