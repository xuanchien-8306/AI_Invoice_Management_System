import { useState, type FormEvent } from 'react';
import { useAppStore } from '../../../services/mock/mockStore';
import { formatVnd } from '../../../utils/format';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { FormInput, FormSelect } from '../../../components/ui/FormFields';
import { StatusBadge } from '../../../components/ui/Badge';
import { useToast } from '../../../components/ui/Toast';

export function SettingsPage() {
  const {
    settings,
    taxRates,
    expenseCategories,
    updateSettings,
    toggleTaxRate,
    addExpenseCategory,
    toggleExpenseCategory,
  } = useAppStore();
  const { showToast } = useToast();

  const [companyName, setCompanyName] = useState(settings.companyName);
  const [companyTaxCode, setCompanyTaxCode] = useState(settings.companyTaxCode);
  const [companyAddress, setCompanyAddress] = useState(settings.companyAddress);
  const [companyBankAccount, setCompanyBankAccount] = useState(settings.companyBankAccount);
  const [roundingToleranceVnd, setRoundingToleranceVnd] = useState(
    String(settings.roundingToleranceVnd)
  );
  const [nonCashThreshold, setNonCashThreshold] = useState(
    String(settings.nonCashPaymentThresholdVnd)
  );
  const [dueReminderDays, setDueReminderDays] = useState(String(settings.dueReminderDays));
  const [aiProvider, setAiProvider] = useState(settings.aiProvider);
  const [aiBudget, setAiBudget] = useState(String(settings.aiMonthlyBudgetUsd));

  const [newCatCode, setNewCatCode] = useState('');
  const [newCatName, setNewCatName] = useState('');

  const handleSaveGeneral = (e: FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !companyTaxCode.trim()) {
      showToast('Vui lòng nhập Tên công ty và Mã số thuế doanh nghiệp', 'error');
      return;
    }
    updateSettings({
      companyName: companyName.trim(),
      companyTaxCode: companyTaxCode.trim(),
      companyAddress: companyAddress.trim(),
      companyBankAccount: companyBankAccount.trim(),
      roundingToleranceVnd: Number(roundingToleranceVnd) || 5,
      nonCashPaymentThresholdVnd: Number(nonCashThreshold) || 20_000_000,
      dueReminderDays: Number(dueReminderDays) || 3,
      aiProvider,
      aiMonthlyBudgetUsd: Number(aiBudget) || 150,
    });
    showToast('Đã lưu cài đặt hệ thống và ghi Nhật ký kiểm toán', 'success');
  };

  const handleAddCategory = (e: FormEvent) => {
    e.preventDefault();
    if (!newCatCode.trim() || !newCatName.trim()) {
      showToast('Vui lòng nhập mã và tên loại chi phí', 'warning');
      return;
    }
    addExpenseCategory({
      code: newCatCode.trim().toUpperCase(),
      name: newCatName.trim(),
      description: 'Danh mục chi phí bổ sung',
    });
    setNewCatCode('');
    setNewCatName('');
    showToast('Đã thêm loại chi phí mới', 'success');
  };

  const aiUsagePct = Math.min(
    100,
    Math.round((settings.aiUsedBudgetUsd / Math.max(1, settings.aiMonthlyBudgetUsd)) * 100)
  );

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-0.5">
        <h2 className="font-headline text-headline-md text-on-surface">Cài đặt hệ thống</h2>
        <p className="font-body text-body-sm text-on-surface-muted">
          Quản lý hồ sơ pháp nhân, tham số đối soát, hạn mức AI, thuế suất VAT và danh mục loại chi
          phí (không hardcode).
        </p>
      </section>

      <form onSubmit={handleSaveGeneral} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Company Profile */}
        <Card className="lg:col-span-7 flex flex-col gap-4">
          <div>
            <h3 className="font-title text-title-lg text-on-surface">Thông tin doanh nghiệp</h3>
            <p className="font-body text-body-sm text-on-surface-muted">
              MST doanh nghiệp được dùng làm chuẩn đối soát người mua (buyer_tax_code) trên mọi hóa
              đơn đầu vào.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <FormInput
                id="cfg-company-name"
                label="Tên pháp lý doanh nghiệp"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
              />
            </div>
            <FormInput
              id="cfg-company-tax"
              label="Mã số thuế công ty"
              required
              value={companyTaxCode}
              onChange={(e) => setCompanyTaxCode(e.target.value)}
            />
            <FormInput
              id="cfg-company-bank"
              label="Tài khoản chi trả chính"
              value={companyBankAccount}
              onChange={(e) => setCompanyBankAccount(e.target.value)}
            />
            <div className="md:col-span-2">
              <FormInput
                id="cfg-company-addr"
                label="Địa chỉ trụ sở"
                value={companyAddress}
                onChange={(e) => setCompanyAddress(e.target.value)}
              />
            </div>
          </div>
        </Card>

        {/* Parameters & AI Provider */}
        <Card className="lg:col-span-5 flex flex-col gap-4">
          <h3 className="font-title text-title-lg text-on-surface">
            Tham số đối soát & AI Provider
          </h3>
          <FormSelect
            id="cfg-ai-provider"
            label="Nhà cung cấp AI (Adapter Pattern)"
            value={aiProvider}
            onChange={(e) => setAiProvider(e.target.value as typeof aiProvider)}
            options={[
              { value: 'MOCK_AI', label: 'Mock AI (Mặc định phát triển / Demo)' },
              { value: 'PADDLE_OCR', label: 'PaddleOCR Local CPU (Giai đoạn tiếp theo)' },
              { value: 'GEMINI', label: 'Google Gemini Vision (Tương lai)' },
            ]}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormInput
              id="cfg-tolerance"
              label="Dung sai làm tròn (VND)"
              type="number"
              value={roundingToleranceVnd}
              onChange={(e) => setRoundingToleranceVnd(e.target.value)}
            />
            <FormInput
              id="cfg-reminder"
              label="Nhắc trước hạn TT (ngày)"
              type="number"
              value={dueReminderDays}
              onChange={(e) => setDueReminderDays(e.target.value)}
            />
          </div>
          <FormInput
            id="cfg-cash-threshold"
            label="Ngưỡng thanh toán không dùng tiền mặt (VND)"
            type="number"
            hint={`Hiện tại: ${formatVnd(Number(nonCashThreshold) || 0)}`}
            value={nonCashThreshold}
            onChange={(e) => setNonCashThreshold(e.target.value)}
          />
          <div className="flex flex-col gap-1.5 pt-2 border-t border-outline-subtle">
            <div className="flex justify-between font-label text-label-md">
              <span>Ngân sách AI tháng này</span>
              <span className="tabular-nums">
                ${settings.aiUsedBudgetUsd} / ${aiBudget} ({aiUsagePct}%)
              </span>
            </div>
            <div className="h-2 rounded-full bg-surface-subtle overflow-hidden">
              <div className="h-full rounded-full bg-primary" style={{ width: `${aiUsagePct}%` }} />
            </div>
            <FormInput
              id="cfg-ai-budget"
              label="Hạn mức ngân sách AI/tháng (USD)"
              type="number"
              value={aiBudget}
              onChange={(e) => setAiBudget(e.target.value)}
            />
          </div>
          <div className="flex justify-end pt-2">
            <Button type="submit" icon="save">
              Lưu cấu hình
            </Button>
          </div>
        </Card>
      </form>

      {/* Tax Rates & Expense Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-6 flex flex-col gap-3">
          <h3 className="font-title text-title-lg text-on-surface">Cấu hình thuế suất VAT</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-subtle bg-surface">
                  <th className="py-2 px-3 font-label text-label-md text-on-surface-muted">Mã</th>
                  <th className="py-2 px-3 font-label text-label-md text-on-surface-muted">
                    Tên mức thuế
                  </th>
                  <th className="py-2 px-3 font-label text-label-md text-on-surface-muted text-right">
                    Tỷ lệ
                  </th>
                  <th className="py-2 px-3 font-label text-label-md text-on-surface-muted text-right">
                    Trạng thái
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-subtle">
                {taxRates.map((tr) => (
                  <tr key={tr.code}>
                    <td className="py-2.5 px-3 font-label text-label-md tabular-nums">{tr.code}</td>
                    <td className="py-2.5 px-3 font-body text-body-sm">{tr.label}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{tr.ratePercent}%</td>
                    <td className="py-2.5 px-3 text-right">
                      <button type="button" onClick={() => toggleTaxRate(tr.code)}>
                        <StatusBadge
                          label={tr.active ? 'Đang áp dụng' : 'Tạm ẩn'}
                          tone={tr.active ? 'success' : 'neutral'}
                        />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="lg:col-span-6 flex flex-col gap-4">
          <h3 className="font-title text-title-lg text-on-surface">Danh mục loại chi phí</h3>
          <form onSubmit={handleAddCategory} className="flex flex-wrap gap-2">
            <input
              type="text"
              placeholder="Mã (VD: CP-HR)"
              value={newCatCode}
              onChange={(e) => setNewCatCode(e.target.value)}
              className="w-32 rounded-md border border-outline px-3 py-1.5 font-body text-body-sm"
            />
            <input
              type="text"
              placeholder="Tên loại chi phí mới..."
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              className="flex-1 min-w-[160px] rounded-md border border-outline px-3 py-1.5 font-body text-body-sm"
            />
            <Button type="submit" size="sm" icon="add">
              Thêm
            </Button>
          </form>

          <ul className="divide-y divide-outline-subtle">
            {expenseCategories.map((cat) => (
              <li key={cat.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <span className="font-label text-label-md text-on-surface">{cat.name}</span>
                  <span className="block font-body text-[12px] text-on-surface-muted">
                    {cat.code} · {cat.description}
                  </span>
                </div>
                <button type="button" onClick={() => toggleExpenseCategory(cat.id)}>
                  <StatusBadge
                    label={cat.active ? 'Hoạt động' : 'Đã ẩn'}
                    tone={cat.active ? 'success' : 'neutral'}
                  />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
