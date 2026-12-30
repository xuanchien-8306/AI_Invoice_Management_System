import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/context/AuthContext';
import { ApiError } from '../../../services/api/apiClient';
import {
  settingsApi,
  type CompanyProfileDto,
  type ExpenseCategoryDto,
  type SystemConfigurationDto,
  type TaxRateDto,
} from '../../../services/api/settingsApi';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { FormInput } from '../../../components/ui/FormFields';
import { StatusBadge } from '../../../components/ui/Badge';
import { ConfirmDialog, Modal } from '../../../components/ui/Modal';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { Icon } from '../../../components/ui/Icon';
import { useToast } from '../../../components/ui/Toast';

export function SettingsPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const isAdmin = user?.role === 'ADMIN';
  const canCreateCategory = user?.role === 'ADMIN' || user?.role === 'ACCOUNTANT';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Company profile
  const [profile, setProfile] = useState<CompanyProfileDto>({
    legalName: '',
    taxCode: '',
    address: '',
    contactEmail: '',
    contactPhone: '',
    primaryBankName: '',
    primaryBankAccount: '',
    fiscalYearStartMonth: 1,
  });
  const [savingProfile, setSavingProfile] = useState(false);

  // Configurations
  const [configs, setConfigs] = useState<SystemConfigurationDto[]>([]);
  const [configDrafts, setConfigDrafts] = useState<Record<string, string>>({});
  const [savingConfigKey, setSavingConfigKey] = useState<string | null>(null);

  // Tax rates
  const [taxRates, setTaxRates] = useState<TaxRateDto[]>([]);
  const [taxQuery, setTaxQuery] = useState('');
  const [taxModalOpen, setTaxModalOpen] = useState(false);
  const [editingTaxCode, setEditingTaxCode] = useState<string | null>(null);
  const [taxForm, setTaxForm] = useState<TaxRateDto>({
    code: '',
    label: '',
    ratePercent: 10,
    taxable: true,
    effectiveFrom: '',
    effectiveTo: '',
    active: true,
  });

  // Expense categories
  const [categories, setCategories] = useState<ExpenseCategoryDto[]>([]);
  const [catQuery, setCatQuery] = useState('');
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<ExpenseCategoryDto | null>(null);
  const [catCode, setCatCode] = useState('');
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Confirm toggle dialog
  const [confirmToggle, setConfirmToggle] = useState<{
    kind: 'TAX' | 'CATEGORY';
    idOrCode: string;
    label: string;
    nextActive: boolean;
  } | null>(null);

  const loadAll = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [cp, cfgs, taxes, cats] = await Promise.all([
        settingsApi.getCompanyProfile(),
        settingsApi.listConfigurations(),
        settingsApi.listTaxRates(),
        settingsApi.listExpenseCategories(),
      ]);
      setProfile({
        ...cp,
        address: cp.address ?? '',
        contactEmail: cp.contactEmail ?? '',
        contactPhone: cp.contactPhone ?? '',
        primaryBankName: cp.primaryBankName ?? '',
        primaryBankAccount: cp.primaryBankAccount ?? '',
      });
      setConfigs(cfgs);
      setConfigDrafts(
        cfgs.reduce<Record<string, string>>((acc, c) => {
          acc[c.configKey] = c.configValue;
          return acc;
        }, {})
      );
      setTaxRates(taxes);
      setCategories(cats);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không thể tải cấu hình hệ thống.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (!isAuthenticated) {
    return (
      <EmptyState
        icon="lock"
        title="Vui lòng đăng nhập để xem Cài đặt hệ thống"
        description="Module Cài đặt hệ thống đã kết nối trực tiếp Backend PostgreSQL và yêu cầu phiên đăng nhập hợp lệ."
        action={
          <Button icon="login" onClick={() => navigate('/login', { state: { from: '/settings' } })}>
            Đăng nhập ngay
          </Button>
        }
      />
    );
  }

  if (loading) return <LoadingState message="Đang tải cấu hình hệ thống từ máy chủ..." />;
  if (error) return <ErrorState description={error} onRetry={loadAll} />;

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const saved = await settingsApi.updateCompanyProfile({
        legalName: profile.legalName,
        taxCode: profile.taxCode,
        address: profile.address || undefined,
        contactEmail: profile.contactEmail || undefined,
        contactPhone: profile.contactPhone || undefined,
        primaryBankName: profile.primaryBankName || undefined,
        primaryBankAccount: profile.primaryBankAccount || undefined,
        fiscalYearStartMonth: Number(profile.fiscalYearStartMonth) || 1,
      });
      setProfile({
        ...saved,
        address: saved.address ?? '',
        contactEmail: saved.contactEmail ?? '',
        contactPhone: saved.contactPhone ?? '',
        primaryBankName: saved.primaryBankName ?? '',
        primaryBankAccount: saved.primaryBankAccount ?? '',
      });
      showToast('Đã lưu thông tin doanh nghiệp vào PostgreSQL', 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Lưu thất bại', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveConfig = async (key: string) => {
    setSavingConfigKey(key);
    try {
      const updated = await settingsApi.updateConfiguration(key, configDrafts[key] ?? '');
      setConfigs((prev) => prev.map((c) => (c.configKey === key ? updated : c)));
      showToast(`Đã cập nhật tham số ${key}`, 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Cập nhật thất bại', 'error');
    } finally {
      setSavingConfigKey(null);
    }
  };

  const openCreateTax = () => {
    setEditingTaxCode(null);
    setTaxForm({
      code: '',
      label: '',
      ratePercent: 10,
      taxable: true,
      effectiveFrom: '',
      effectiveTo: '',
      active: true,
    });
    setTaxModalOpen(true);
  };

  const openEditTax = (tr: TaxRateDto) => {
    setEditingTaxCode(tr.code);
    setTaxForm({
      ...tr,
      effectiveFrom: tr.effectiveFrom ?? '',
      effectiveTo: tr.effectiveTo ?? '',
    });
    setTaxModalOpen(true);
  };

  const handleSaveTax = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const payload: TaxRateDto = {
        ...taxForm,
        effectiveFrom: taxForm.effectiveFrom || null,
        effectiveTo: taxForm.effectiveTo || null,
      };
      if (editingTaxCode) {
        const updated = await settingsApi.updateTaxRate(editingTaxCode, payload);
        setTaxRates((prev) => prev.map((t) => (t.code === editingTaxCode ? updated : t)));
        showToast('Đã cập nhật mức thuế suất', 'success');
      } else {
        const created = await settingsApi.createTaxRate(payload);
        setTaxRates((prev) => [...prev, created]);
        showToast('Đã thêm mức thuế suất mới', 'success');
      }
      setTaxModalOpen(false);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Không thể lưu thuế suất', 'error');
    }
  };

  const openCreateCategory = () => {
    setEditingCat(null);
    setCatCode('');
    setCatName('');
    setCatDesc('');
    setCatModalOpen(true);
  };

  const openEditCategory = (cat: ExpenseCategoryDto) => {
    setEditingCat(cat);
    setCatCode(cat.code);
    setCatName(cat.name);
    setCatDesc(cat.description ?? '');
    setCatModalOpen(true);
  };

  const handleSaveCategory = async (e: FormEvent) => {
    e.preventDefault();
    try {
      if (editingCat) {
        const updated = await settingsApi.updateExpenseCategory(editingCat.id, {
          code: catCode,
          name: catName,
          description: catDesc,
        });
        setCategories((prev) => prev.map((c) => (c.id === editingCat.id ? updated : c)));
        showToast('Đã cập nhật danh mục chi phí', 'success');
      } else {
        const created = await settingsApi.createExpenseCategory({
          code: catCode,
          name: catName,
          description: catDesc,
        });
        setCategories((prev) => [...prev, created]);
        showToast('Đã thêm danh mục chi phí mới', 'success');
      }
      setCatModalOpen(false);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Không thể lưu danh mục chi phí', 'error');
    }
  };

  const handleConfirmToggle = async () => {
    if (!confirmToggle) return;
    try {
      if (confirmToggle.kind === 'TAX') {
        const updated = await settingsApi.toggleTaxRate(
          confirmToggle.idOrCode,
          confirmToggle.nextActive
        );
        setTaxRates((prev) => prev.map((t) => (t.code === updated.code ? updated : t)));
      } else {
        const updated = await settingsApi.toggleExpenseCategory(
          confirmToggle.idOrCode,
          confirmToggle.nextActive
        );
        setCategories((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      }
      showToast('Đã cập nhật trạng thái thành công', 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Không thể cập nhật trạng thái', 'error');
    } finally {
      setConfirmToggle(null);
    }
  };

  const filteredTaxes = taxRates.filter(
    (t) =>
      !taxQuery.trim() ||
      t.code.toLowerCase().includes(taxQuery.toLowerCase()) ||
      t.label.toLowerCase().includes(taxQuery.toLowerCase())
  );

  const filteredCategories = categories.filter(
    (c) =>
      !catQuery.trim() ||
      c.code.toLowerCase().includes(catQuery.toLowerCase()) ||
      c.name.toLowerCase().includes(catQuery.toLowerCase())
  );

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-md text-on-surface">Cài đặt hệ thống</h2>
          <p className="font-body text-body-sm text-on-surface-muted">
            Quản lý hồ sơ doanh nghiệp, tham số đối soát, thuế suất VAT và danh mục chi phí trực
            tiếp từ PostgreSQL.
          </p>
        </div>
        {!isAdmin && (
          <StatusBadge
            label={`Vai trò ${user?.role}: Chỉ xem cấu hình hệ thống`}
            tone="warning"
            icon="visibility"
          />
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 3.1. Company Profile */}
        <Card className="lg:col-span-7 flex flex-col gap-4">
          <div>
            <h3 className="font-title text-title-lg text-on-surface">Thông tin doanh nghiệp</h3>
            <p className="font-body text-body-sm text-on-surface-muted">
              MST doanh nghiệp được dùng làm chuẩn đối soát người mua trên mọi hóa đơn đầu vào.
            </p>
          </div>
          <form onSubmit={handleSaveProfile} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <FormInput
                id="cfg-company-name"
                label="Tên pháp lý doanh nghiệp"
                required
                disabled={!isAdmin}
                value={profile.legalName}
                onChange={(e) => setProfile((p) => ({ ...p, legalName: e.target.value }))}
              />
            </div>
            <FormInput
              id="cfg-company-tax"
              label="Mã số thuế công ty"
              required
              disabled={!isAdmin}
              hint="10 chữ số hoặc 13 ký tự dạng XXXXXXXXXX-XXX"
              value={profile.taxCode}
              onChange={(e) => setProfile((p) => ({ ...p, taxCode: e.target.value }))}
            />
            <FormInput
              id="cfg-fiscal"
              label="Tháng bắt đầu năm tài chính"
              type="number"
              min={1}
              max={12}
              required
              disabled={!isAdmin}
              value={String(profile.fiscalYearStartMonth)}
              onChange={(e) =>
                setProfile((p) => ({ ...p, fiscalYearStartMonth: Number(e.target.value) }))
              }
            />
            <FormInput
              id="cfg-email"
              label="Email liên hệ"
              type="email"
              disabled={!isAdmin}
              placeholder="ketoan@doanhnghiep.vn"
              value={profile.contactEmail ?? ''}
              onChange={(e) => setProfile((p) => ({ ...p, contactEmail: e.target.value }))}
            />
            <FormInput
              id="cfg-phone"
              label="Số điện thoại"
              disabled={!isAdmin}
              placeholder="VD: 028 0000 0000"
              value={profile.contactPhone ?? ''}
              onChange={(e) => setProfile((p) => ({ ...p, contactPhone: e.target.value }))}
            />
            <FormInput
              id="cfg-bank-name"
              label="Ngân hàng chi trả chính"
              disabled={!isAdmin}
              value={profile.primaryBankName ?? ''}
              onChange={(e) => setProfile((p) => ({ ...p, primaryBankName: e.target.value }))}
            />
            <FormInput
              id="cfg-bank-acc"
              label="Số tài khoản chi trả chính"
              disabled={!isAdmin}
              value={profile.primaryBankAccount ?? ''}
              onChange={(e) => setProfile((p) => ({ ...p, primaryBankAccount: e.target.value }))}
            />
            <div className="md:col-span-2">
              <FormInput
                id="cfg-company-addr"
                label="Địa chỉ trụ sở"
                disabled={!isAdmin}
                value={profile.address ?? ''}
                onChange={(e) => setProfile((p) => ({ ...p, address: e.target.value }))}
              />
            </div>
            {isAdmin && (
              <div className="md:col-span-2 flex justify-end pt-2 border-t border-outline-subtle">
                <Button type="submit" icon="save" loading={savingProfile}>
                  Lưu thông tin doanh nghiệp
                </Button>
              </div>
            )}
          </form>
        </Card>

        {/* 3.2. System Configurations */}
        <Card className="lg:col-span-5 flex flex-col gap-4">
          <div>
            <h3 className="font-title text-title-lg text-on-surface">Cấu hình tham số hệ thống</h3>
            <p className="font-body text-body-sm text-on-surface-muted">
              Các tham số nghiệp vụ được lưu trong database, không hardcode trong mã nguồn.
            </p>
          </div>

          <div className="flex flex-col divide-y divide-outline-subtle">
            {configs.map((cfg) => (
              <div key={cfg.configKey} className="py-3 first:pt-0 last:pb-0 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-md text-on-surface">{cfg.configKey}</span>
                  <StatusBadge label={cfg.dataType} tone="neutral" />
                </div>
                {cfg.description && (
                  <p className="font-body text-[12px] text-on-surface-muted">{cfg.description}</p>
                )}
                <div className="flex items-center gap-2 mt-1">
                  <input
                    type="text"
                    disabled={!isAdmin || !cfg.editable}
                    value={configDrafts[cfg.configKey] ?? ''}
                    onChange={(e) =>
                      setConfigDrafts((prev) => ({ ...prev, [cfg.configKey]: e.target.value }))
                    }
                    className="flex-1 rounded-md border border-outline px-3 py-1.5 font-body text-body-sm tabular-nums disabled:bg-surface-subtle"
                  />
                  {isAdmin && cfg.editable && (
                    <Button
                      size="sm"
                      loading={savingConfigKey === cfg.configKey}
                      onClick={() => handleSaveConfig(cfg.configKey)}
                    >
                      Lưu
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* 3.3. Tax Rates & 3.4. Expense Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Tax Rates */}
        <Card className="lg:col-span-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-title text-title-lg text-on-surface">
              Quản lý thuế suất VAT ({filteredTaxes.length})
            </h3>
            {isAdmin && (
              <Button size="sm" icon="add" onClick={openCreateTax}>
                Thêm thuế suất
              </Button>
            )}
          </div>

          <div className="flex items-center bg-surface border border-outline-subtle rounded-md px-3 py-1.5">
            <Icon name="search" className="text-on-surface-muted mr-2 text-[18px]" />
            <input
              type="search"
              value={taxQuery}
              onChange={(e) => setTaxQuery(e.target.value)}
              placeholder="Tìm mã hoặc tên thuế suất..."
              className="w-full bg-transparent border-0 p-0 font-body text-body-sm focus:ring-0"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-subtle bg-surface">
                  <th className="py-2 px-2.5 font-label text-label-md text-on-surface-muted">Mã</th>
                  <th className="py-2 px-2.5 font-label text-label-md text-on-surface-muted">
                    Tên mức thuế
                  </th>
                  <th className="py-2 px-2.5 font-label text-label-md text-on-surface-muted text-right">
                    Tỷ lệ
                  </th>
                  <th className="py-2 px-2.5 font-label text-label-md text-on-surface-muted">
                    Trạng thái
                  </th>
                  {isAdmin && (
                    <th className="py-2 px-2.5 font-label text-label-md text-on-surface-muted text-right">
                      Thao tác
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-subtle">
                {filteredTaxes.map((tr) => (
                  <tr key={tr.code}>
                    <td className="py-2.5 px-2.5 font-label text-label-md tabular-nums">
                      {tr.code}
                    </td>
                    <td className="py-2.5 px-2.5 font-body text-body-sm">
                      {tr.label}
                      {(tr.effectiveFrom || tr.effectiveTo) && (
                        <span className="block text-[11px] text-on-surface-muted tabular-nums">
                          Hiệu lực: {tr.effectiveFrom || '...'} → {tr.effectiveTo || '...'}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-2.5 text-right tabular-nums">{tr.ratePercent}%</td>
                    <td className="py-2.5 px-2.5">
                      <StatusBadge
                        label={tr.active ? 'Đang áp dụng' : 'Tạm ẩn'}
                        tone={tr.active ? 'success' : 'neutral'}
                      />
                    </td>
                    {isAdmin && (
                      <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button variant="ghost" size="sm" icon="edit" onClick={() => openEditTax(tr)} />
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setConfirmToggle({
                                kind: 'TAX',
                                idOrCode: tr.code,
                                label: tr.label,
                                nextActive: !tr.active,
                              })
                            }
                          >
                            {tr.active ? 'Tắt' : 'Bật'}
                          </Button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Expense Categories */}
        <Card className="lg:col-span-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-title text-title-lg text-on-surface">
              Danh mục loại chi phí ({filteredCategories.length})
            </h3>
            {canCreateCategory && (
              <Button size="sm" icon="add" onClick={openCreateCategory}>
                Thêm danh mục
              </Button>
            )}
          </div>

          <div className="flex items-center bg-surface border border-outline-subtle rounded-md px-3 py-1.5">
            <Icon name="search" className="text-on-surface-muted mr-2 text-[18px]" />
            <input
              type="search"
              value={catQuery}
              onChange={(e) => setCatQuery(e.target.value)}
              placeholder="Tìm mã hoặc tên loại chi phí..."
              className="w-full bg-transparent border-0 p-0 font-body text-body-sm focus:ring-0"
            />
          </div>

          <ul className="divide-y divide-outline-subtle">
            {filteredCategories.map((cat) => (
              <li key={cat.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="font-label text-label-md text-on-surface block truncate">
                    {cat.name}
                  </span>
                  <span className="font-body text-[12px] text-on-surface-muted block truncate">
                    {cat.code} {cat.description ? `· ${cat.description}` : ''}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <StatusBadge
                    label={cat.active ? 'Hoạt động' : 'Tạm ẩn'}
                    tone={cat.active ? 'success' : 'neutral'}
                  />
                  {isAdmin && (
                    <>
                      <Button
                        variant="ghost"
                        size="sm"
                        icon="edit"
                        onClick={() => openEditCategory(cat)}
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setConfirmToggle({
                            kind: 'CATEGORY',
                            idOrCode: cat.id,
                            label: cat.name,
                            nextActive: !cat.active,
                          })
                        }
                      >
                        {cat.active ? 'Tắt' : 'Bật'}
                      </Button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Tax Rate Modal */}
      <Modal
        open={taxModalOpen}
        onClose={() => setTaxModalOpen(false)}
        title={editingTaxCode ? `Chỉnh sửa thuế suất ${editingTaxCode}` : 'Thêm mức thuế suất mới'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setTaxModalOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleSaveTax}>Lưu thuế suất</Button>
          </>
        }
      >
        <form onSubmit={handleSaveTax} className="flex flex-col gap-3.5">
          <FormInput
            id="tax-code"
            label="Mã thuế suất"
            required
            disabled={Boolean(editingTaxCode)}
            placeholder="VD: VAT_8, VAT_10"
            value={taxForm.code}
            onChange={(e) => setTaxForm((f) => ({ ...f, code: e.target.value }))}
          />
          <FormInput
            id="tax-label"
            label="Tên mức thuế"
            required
            placeholder="VD: Thuế GTGT 8%"
            value={taxForm.label}
            onChange={(e) => setTaxForm((f) => ({ ...f, label: e.target.value }))}
          />
          <FormInput
            id="tax-rate"
            label="Tỷ lệ thuế (%)"
            type="number"
            step="0.01"
            min={0}
            max={100}
            required
            value={String(taxForm.ratePercent)}
            onChange={(e) => setTaxForm((f) => ({ ...f, ratePercent: Number(e.target.value) }))}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormInput
              id="tax-from"
              label="Hiệu lực từ ngày"
              type="date"
              value={taxForm.effectiveFrom ?? ''}
              onChange={(e) => setTaxForm((f) => ({ ...f, effectiveFrom: e.target.value }))}
            />
            <FormInput
              id="tax-to"
              label="Hiệu lực đến ngày"
              type="date"
              value={taxForm.effectiveTo ?? ''}
              onChange={(e) => setTaxForm((f) => ({ ...f, effectiveTo: e.target.value }))}
            />
          </div>
          <label className="inline-flex items-center gap-2 font-label text-label-md">
            <input
              type="checkbox"
              checked={taxForm.taxable}
              onChange={(e) => setTaxForm((f) => ({ ...f, taxable: e.target.checked }))}
              className="rounded border-outline text-primary focus:ring-primary"
            />
            <span>Chịu thuế GTGT (is_taxable)</span>
          </label>
        </form>
      </Modal>

      {/* Expense Category Modal */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={editingCat ? `Chỉnh sửa danh mục ${editingCat.code}` : 'Thêm danh mục chi phí mới'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCatModalOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleSaveCategory}>Lưu danh mục</Button>
          </>
        }
      >
        <form onSubmit={handleSaveCategory} className="flex flex-col gap-3.5">
          <FormInput
            id="cat-code"
            label="Mã danh mục"
            required
            placeholder="VD: CP-HR"
            value={catCode}
            onChange={(e) => setCatCode(e.target.value)}
          />
          <FormInput
            id="cat-name"
            label="Tên danh mục chi phí"
            required
            placeholder="VD: Đào tạo & Nhân sự"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
          />
          <FormInput
            id="cat-desc"
            label="Mô tả"
            placeholder="Mô tả ngắn gọn mục đích chi phí"
            value={catDesc}
            onChange={(e) => setCatDesc(e.target.value)}
          />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmToggle)}
        onClose={() => setConfirmToggle(null)}
        onConfirm={handleConfirmToggle}
        title="Xác nhận thay đổi trạng thái"
        description={
          confirmToggle
            ? `Bạn có chắc muốn ${confirmToggle.nextActive ? 'kích hoạt lại' : 'tạm ẩn'} "${confirmToggle.label}"? Hệ thống không xóa cứng dữ liệu đã tham chiếu.`
            : ''
        }
        confirmLabel="Xác nhận"
      />
    </div>
  );
}
