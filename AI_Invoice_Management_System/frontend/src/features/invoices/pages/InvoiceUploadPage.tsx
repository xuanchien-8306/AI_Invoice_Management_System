import { useEffect, useRef, useState, type DragEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/context/AuthContext';
import { ApiError } from '../../../services/api/apiClient';
import { invoiceApi } from '../../../services/api/invoiceApi';
import { supplierApi, type SupplierSummaryDto } from '../../../services/api/supplierApi';
import type { InvoiceType } from '../../../types/common';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { FormSelect } from '../../../components/ui/FormFields';
import { Icon } from '../../../components/ui/Icon';
import { StatusBadge } from '../../../components/ui/Badge';
import { EmptyState } from '../../../components/ui/States';
import { useToast } from '../../../components/ui/Toast';

const ALLOWED_EXT = ['.pdf', '.jpg', '.jpeg', '.png'];
const MAX_SIZE_BYTES = 20 * 1024 * 1024;

export function InvoiceUploadPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const isAccountant = user?.role === 'ACCOUNTANT';

  const [suppliers, setSuppliers] = useState<SupplierSummaryDto[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [invoiceType, setInvoiceType] = useState<InvoiceType>('STANDARD');
  const [supplierId, setSupplierId] = useState('');
  const [error, setError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    supplierApi
      .listSuppliers({ status: 'ACTIVE', page: 0, size: 100, sortBy: 'name', sortDir: 'asc' })
      .then((res) => setSuppliers(res.items))
      .catch(() => {});
  }, [isAuthenticated]);

  if (!isAuthenticated) {
    return (
      <EmptyState
        icon="lock"
        title="Vui lòng đăng nhập"
        description="Cần đăng nhập với vai trò Kế toán viên (ACCOUNTANT) để tải hóa đơn lên hệ thống."
        action={
          <Button onClick={() => navigate('/login', { state: { from: '/invoices/upload' } })}>
            Đăng nhập
          </Button>
        }
      />
    );
  }

  if (!isAccountant) {
    return (
      <EmptyState
        icon="gpp_maybe"
        title="Không có quyền tải hóa đơn lên"
        description="Theo ma trận phân quyền SRS, chỉ vai trò Kế toán viên (ACCOUNTANT) mới được tải tệp hóa đơn đầu vào."
        action={
          <Button variant="secondary" onClick={() => navigate('/invoices')}>
            Quay lại danh sách
          </Button>
        }
      />
    );
  }

  const validateAndSetFile = (file: File | undefined) => {
    if (!file) return;
    const lower = file.name.toLowerCase();
    const validExt = ALLOWED_EXT.some((ext) => lower.endsWith(ext));
    if (!validExt) {
      setError('Định dạng không hỗ trợ. Vui lòng chọn tệp PDF, JPG hoặc PNG.');
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      setError('Dung lượng tệp vượt quá giới hạn 20MB theo quy định SRS.');
      setSelectedFile(null);
      return;
    }
    setError('');
    setSelectedFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    validateAndSetFile(e.dataTransfer.files?.[0]);
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setError('Vui lòng chọn hoặc kéo thả tệp hóa đơn trước khi tải lên.');
      return;
    }
    setError('');
    setUploading(true);
    try {
      const created = await invoiceApi.uploadInvoice(
        selectedFile,
        invoiceType,
        supplierId || undefined
      );
      const dupWarning = created.files.some((f) => f.duplicateFileDetected);
      showToast(
        'Tải lên hóa đơn thành công',
        dupWarning ? 'warning' : 'success',
        dupWarning
          ? 'Cảnh báo: Tệp này trùng mã băm SHA-256 với một hóa đơn đã tải trước đó.'
          : 'Đã lưu vào MinIO Private Bucket và tạo hồ sơ hóa đơn.'
      );
      navigate(`/invoices/${created.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Tải lên thất bại. Vui lòng thử lại.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-md text-on-surface">
            Tải tệp hóa đơn đầu vào
          </h2>
          <p className="font-body text-body-sm text-on-surface-muted">
            Hệ thống kiểm tra Magic Bytes, tính SHA-256 chống trùng file và lưu bảo mật trên MinIO
            Private Bucket.
          </p>
        </div>
        <Button variant="secondary" icon="arrow_back" onClick={() => navigate('/invoices')}>
          Quay lại danh sách
        </Button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8 flex flex-col gap-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center text-center gap-3 cursor-pointer transition-colors ${
              isDragging
                ? 'border-primary bg-primary-soft/40'
                : 'border-outline bg-surface hover:border-primary/60'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              className="hidden"
              onChange={(e) => validateAndSetFile(e.target.files?.[0])}
            />
            <div className="w-14 h-14 rounded-full bg-primary-soft text-primary flex items-center justify-center">
              <Icon name="cloud_upload" className="text-[28px]" />
            </div>
            <div className="flex flex-col gap-1">
              <p className="font-title text-title-md text-on-surface">
                Kéo thả tệp hóa đơn vào đây hoặc bấm để chọn từ máy tính
              </p>
              <p className="font-body text-body-sm text-on-surface-muted">
                Hỗ trợ PDF, JPG, PNG · Dung lượng tối đa 20MB
              </p>
            </div>
            {selectedFile && (
              <div className="mt-2 inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-surface-card border border-outline-subtle">
                <Icon name="description" className="text-primary" />
                <span className="font-label text-label-md text-on-surface">
                  {selectedFile.name}
                </span>
                <span className="font-body text-[12px] text-on-surface-muted">
                  ({(selectedFile.size / 1024).toFixed(1)} KB)
                </span>
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-lg bg-error-container text-on-error-container px-4 py-3 flex items-center gap-2 font-body text-body-sm">
              <Icon name="error" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormSelect
              id="invoice-type"
              label="Loại hóa đơn"
              required
              value={invoiceType}
              onChange={(e) => setInvoiceType(e.target.value as InvoiceType)}
              options={[
                { value: 'STANDARD', label: 'Hóa đơn thông thường' },
                { value: 'ADJUSTMENT', label: 'Hóa đơn điều chỉnh' },
                { value: 'REPLACEMENT', label: 'Hóa đơn thay thế' },
              ]}
            />
            <FormSelect
              id="supplier-preselect"
              label="Nhà cung cấp (tùy chọn)"
              hint="Chỉ hiển thị nhà cung cấp đang hoạt động (ACTIVE)."
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              options={[
                { value: '', label: '— Chọn sau trong màn hình chi tiết —' },
                ...suppliers.map((s) => ({
                  value: s.id,
                  label: `${s.name}${s.taxCode ? ` (${s.taxCode})` : ''}`,
                })),
              ]}
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-outline-subtle">
            <Button icon="upload_file" loading={uploading} onClick={handleUpload}>
              Tải lên MinIO & Tạo hồ sơ hóa đơn
            </Button>
          </div>
        </Card>

        <Card className="lg:col-span-4 flex flex-col gap-4">
          <h3 className="font-title text-title-lg text-on-surface">Bảo mật lưu trữ chứng từ</h3>
          <ul className="flex flex-col gap-3 font-body text-body-sm text-on-surface-muted">
            <li className="flex items-start gap-2">
              <Icon name="verified_user" className="text-success shrink-0 mt-0.5" />
              <span>Kiểm tra phần mở rộng, dung lượng (≤ 20MB) và Magic Bytes tệp gốc.</span>
            </li>
            <li className="flex items-start gap-2">
              <Icon name="lock" className="text-primary shrink-0 mt-0.5" />
              <span>Lưu trong MinIO Private Bucket, không cho phép truy cập công khai.</span>
            </li>
            <li className="flex items-start gap-2">
              <Icon name="timer" className="text-warning shrink-0 mt-0.5" />
              <span>Mọi lượt xem trước/tải về dùng Presigned URL có hiệu lực đúng 5 phút.</span>
            </li>
          </ul>
          <div className="mt-auto pt-3 border-t border-outline-subtle flex items-center justify-between">
            <span className="font-label text-label-md text-on-surface-muted">Trạng thái khởi tạo</span>
            <StatusBadge label="UPLOADED · NOT_SUBMITTED" tone="primary" />
          </div>
        </Card>
      </div>
    </div>
  );
}
