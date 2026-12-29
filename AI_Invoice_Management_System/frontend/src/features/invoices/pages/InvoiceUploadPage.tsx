import { useRef, useState, type DragEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../../../services/mock/mockStore';
import type { InvoiceType } from '../../../types/common';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { FormSelect } from '../../../components/ui/FormFields';
import { Icon } from '../../../components/ui/Icon';
import { StatusBadge } from '../../../components/ui/Badge';
import { useToast } from '../../../components/ui/Toast';

const ALLOWED_EXT = ['.pdf', '.jpg', '.jpeg', '.png'];
const MAX_SIZE_BYTES = 20 * 1024 * 1024;

export function InvoiceUploadPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { suppliers, uploadMockInvoice } = useAppStore();
  const { showToast } = useToast();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [invoiceType, setInvoiceType] = useState<InvoiceType>('STANDARD');
  const [supplierId, setSupplierId] = useState('');
  const [error, setError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [stage, setStage] = useState<'IDLE' | 'UPLOADING' | 'EXTRACTING' | 'DONE'>('IDLE');
  const [createdInvoiceId, setCreatedInvoiceId] = useState<string | null>(null);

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
      setError('Dung lượng tệp vượt quá giới hạn 20MB.');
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

  const handleStartUpload = () => {
    if (!selectedFile) {
      setError('Vui lòng chọn hoặc kéo thả tệp hóa đơn trước khi tải lên.');
      return;
    }
    setStage('UPLOADING');
    window.setTimeout(() => {
      setStage('EXTRACTING');
      window.setTimeout(() => {
        const created = uploadMockInvoice({
          fileName: selectedFile.name,
          invoiceType,
          supplierId: supplierId || undefined,
        });
        setCreatedInvoiceId(created.id);
        setStage('DONE');
        showToast(
          `Đã tạo hóa đơn ${created.code}`,
          'success',
          'Mock AI đã hoàn tất trích xuất và đối soát ban đầu.'
        );
      }, 900);
    }, 600);
  };

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-md text-on-surface">
            Tải tệp hóa đơn đầu vào
          </h2>
          <p className="font-body text-body-sm text-on-surface-muted">
            Hệ thống lưu trữ bảo mật trên MinIO Private Bucket và tự động trích xuất dữ liệu bằng AI
            (Mock AI ở giai đoạn MVP).
          </p>
        </div>
        <Button variant="secondary" icon="arrow_back" onClick={() => navigate('/invoices')}>
          Quay lại danh sách
        </Button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Upload Dropzone & Options */}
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
                Hỗ trợ PDF (tối đa 10 trang), JPG, PNG · Dung lượng tối đa 20MB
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
              hint="Để trống nếu muốn AI tự nhận diện theo MST trên hóa đơn."
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              options={[
                { value: '', label: '— Tự động nhận diện bằng AI —' },
                ...suppliers
                  .filter((s) => s.status !== 'INACTIVE')
                  .map((s) => ({ value: s.id, label: `${s.name} (${s.taxCode})` })),
              ]}
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-outline-subtle">
            {stage === 'IDLE' && (
              <Button icon="auto_awesome" onClick={handleStartUpload}>
                Tải lên & Chạy trích xuất AI
              </Button>
            )}
            {stage === 'UPLOADING' && (
              <Button loading>Đang tải tệp lên MinIO...</Button>
            )}
            {stage === 'EXTRACTING' && (
              <Button loading>Mock AI đang trích xuất & đối soát...</Button>
            )}
            {stage === 'DONE' && createdInvoiceId && (
              <>
                <Button
                  variant="secondary"
                  icon="auto_awesome"
                  onClick={() => navigate(`/invoices/${createdInvoiceId}/ai-result`)}
                >
                  Xem kết quả AI
                </Button>
                <Button
                  icon="splitscreen"
                  onClick={() => navigate(`/invoices/${createdInvoiceId}`)}
                >
                  Vào màn hình rà soát ngay
                </Button>
              </>
            )}
          </div>
        </Card>

        {/* Right Column: Pipeline Guide & Security Notice */}
        <Card className="lg:col-span-4 flex flex-col gap-4">
          <h3 className="font-title text-title-lg text-on-surface">Quy trình xử lý tự động</h3>
          <ol className="flex flex-col gap-3">
            {[
              {
                step: '1',
                title: 'Kiểm tra định dạng & Chống trùng SHA-256',
                desc: 'Xác thực Magic Bytes và kiểm tra trùng file gốc trước khi lưu.',
                done: stage !== 'IDLE',
              },
              {
                step: '2',
                title: 'Lưu trữ MinIO Private Bucket',
                desc: 'File chỉ truy cập qua Presigned URL có thời hạn 5 phút.',
                done: stage === 'EXTRACTING' || stage === 'DONE',
              },
              {
                step: '3',
                title: 'AI Trích xuất & Đối soát 3 lớp',
                desc: 'Bóc tách số HĐ, MST, dòng hàng, thuế suất VAT kèm độ tin cậy.',
                done: stage === 'DONE',
              },
              {
                step: '4',
                title: 'Kế toán rà soát (Human-in-the-Loop)',
                desc: 'AI chỉ đề xuất dữ liệu, không tự quyết định phê duyệt hóa đơn.',
                done: false,
              },
            ].map((item) => (
              <li key={item.step} className="flex items-start gap-3">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center font-label text-label-sm shrink-0 mt-0.5 ${
                    item.done
                      ? 'bg-success-container text-on-success-container'
                      : 'bg-primary-soft text-on-primary-soft'
                  }`}
                >
                  {item.done ? '✓' : item.step}
                </span>
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-label-md text-on-surface">{item.title}</span>
                  <span className="font-body text-[12px] text-on-surface-muted">{item.desc}</span>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-auto pt-3 border-t border-outline-subtle flex items-center justify-between">
            <span className="font-label text-label-md text-on-surface-muted">AI Provider</span>
            <StatusBadge label="Mock AI (Adapter)" tone="primary" icon="smart_toy" />
          </div>
        </Card>
      </div>
    </div>
  );
}
