import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAppStore } from '../../../services/mock/mockStore';
import type { SupplierStatus, SupplierType } from '../../../types/common';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { FormInput, FormSelect, FormTextarea } from '../../../components/ui/FormFields';
import { useToast } from '../../../components/ui/Toast';

const TAX_CODE_REGEX = /^(\d{10}|\d{10}-\d{3})$/;

export function SupplierFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { suppliers, expenseCategories, saveSupplier } = useAppStore();
  const { showToast } = useToast();

  const existing = id ? suppliers.find((s) => s.id === id) : undefined;
  const isEdit = Boolean(existing);

  const [name, setName] = useState(existing?.name ?? '');
  const [taxCode, setTaxCode] = useState(existing?.taxCode ?? '');
  const [type, setType] = useState<SupplierType>(existing?.type ?? 'DOMESTIC_ENTERPRISE');
  const [status, setStatus] = useState<SupplierStatus>(existing?.status ?? 'ACTIVE');
  const [address, setAddress] = useState(existing?.address ?? '');
  const [email, setEmail] = useState(existing?.email ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [contactPerson, setContactPerson] = useState(existing?.contactPerson ?? '');
  const [category, setCategory] = useState(
    existing?.category ?? expenseCategories[0]?.name ?? 'Vận chuyển & Logistics'
  );
  const [terms, setTerms] = useState(String(existing?.defaultPaymentTermsDays ?? 30));
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = () => {
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = 'Vui lòng nhập tên pháp lý của nhà cung cấp.';
    const cleanTax = taxCode.trim();
    if (type === 'DOMESTIC_ENTERPRISE' && !cleanTax) {
      next.taxCode = 'Doanh nghiệp trong nước bắt buộc nhập Mã số thuế (10 hoặc 13 ký tự).';
    } else if (cleanTax && type !== 'FOREIGN_VENDOR' && !TAX_CODE_REGEX.test(cleanTax)) {
      next.taxCode = 'Mã số thuế không đúng định dạng (VD: 0312456789 hoặc 0100109106-011).';
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Địa chỉ email không hợp lệ.';
    }
    const termsNum = Number(terms);
    if (Number.isNaN(termsNum) || termsNum < 0 || termsNum > 365) {
      next.terms = 'Hạn thanh toán mặc định phải từ 0 đến 365 ngày.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    const saved = saveSupplier(
      {
        name: name.trim(),
        taxCode: taxCode.trim(),
        type,
        status,
        address: address.trim(),
        email: email.trim(),
        phone: phone.trim(),
        contactPerson: contactPerson.trim(),
        defaultPaymentTermsDays: Number(terms),
        category,
        bankAccounts: existing?.bankAccounts ?? [],
        notes: notes.trim(),
      },
      existing?.id
    );
    showToast(
      isEdit ? 'Đã cập nhật thông tin nhà cung cấp' : 'Đã tạo mới nhà cung cấp',
      'success'
    );
    navigate(`/suppliers/${saved.id}`);
  };

  return (
    <div className="flex flex-col gap-5 max-w-4xl">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-md text-on-surface">
            {isEdit ? `Chỉnh sửa nhà cung cấp ${existing?.code}` : 'Thông tin hồ sơ nhà cung cấp'}
          </h2>
          <p className="font-body text-body-sm text-on-surface-muted">
            Hệ thống tự động chuẩn hóa và kiểm tra trùng lặp mã số thuế theo quy định kế toán.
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
                placeholder="VD: Công ty TNHH Logistics Á Châu"
                value={name}
                onChange={(e) => setName(e.target.value)}
                error={errors.name}
              />
            </div>

            <FormSelect
              id="sup-type"
              label="Phân loại nhà cung cấp"
              required
              value={type}
              onChange={(e) => setType(e.target.value as SupplierType)}
              options={[
                { value: 'DOMESTIC_ENTERPRISE', label: 'Doanh nghiệp trong nước (Bắt buộc MST)' },
                { value: 'HOUSEHOLD_BUSINESS', label: 'Hộ kinh doanh' },
                { value: 'FOREIGN_VENDOR', label: 'Nhà cung cấp nước ngoài' },
              ]}
            />

            <FormInput
              id="sup-tax"
              label="Mã số thuế (MST)"
              required={type === 'DOMESTIC_ENTERPRISE'}
              placeholder="VD: 0314892104 hoặc 0100109106-011"
              hint="10 chữ số cho trụ sở chính hoặc 13 ký tự cho chi nhánh."
              value={taxCode}
              onChange={(e) => setTaxCode(e.target.value)}
              error={errors.taxCode}
            />

            <FormSelect
              id="sup-category"
              label="Nhóm chi phí mặc định"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              options={expenseCategories.map((c) => ({ value: c.name, label: c.name }))}
            />

            <FormInput
              id="sup-terms"
              label="Hạn thanh toán mặc định (ngày)"
              type="number"
              min={0}
              max={365}
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              error={errors.terms}
            />

            <FormInput
              id="sup-contact"
              label="Người liên hệ"
              placeholder="VD: Lê Quốc Bảo"
              value={contactPerson}
              onChange={(e) => setContactPerson(e.target.value)}
            />

            <FormInput
              id="sup-phone"
              label="Số điện thoại"
              placeholder="VD: 028 3872 9910"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />

            <FormInput
              id="sup-email"
              label="Email nhận đối chiếu công nợ"
              type="email"
              placeholder="ketoan@nhacungcap.vn"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
            />

            <FormSelect
              id="sup-status"
              label="Trạng thái hợp tác"
              value={status}
              onChange={(e) => setStatus(e.target.value as SupplierStatus)}
              options={[
                { value: 'ACTIVE', label: 'Đang hợp tác (ACTIVE)' },
                { value: 'INACTIVE', label: 'Ngừng giao dịch (INACTIVE)' },
                { value: 'SUSPENDED', label: 'Tạm khóa rà soát (SUSPENDED)' },
                { value: 'BLACKLISTED', label: 'Cảnh báo rủi ro (BLACKLISTED)' },
              ]}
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

            <div className="md:col-span-2">
              <FormTextarea
                id="sup-notes"
                label="Ghi chú nội bộ"
                rows={3}
                placeholder="Thông tin hợp đồng khung, điều khoản chiết khấu..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-outline-subtle">
            <Button variant="secondary" onClick={() => navigate('/suppliers')}>
              Hủy bỏ
            </Button>
            <Button type="submit" icon="save">
              {isEdit ? 'Lưu thay đổi' : 'Tạo nhà cung cấp'}
            </Button>
          </div>
        </Card>
      </form>
    </div>
  );
}
