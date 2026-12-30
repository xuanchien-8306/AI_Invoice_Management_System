import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../../../services/api/apiClient';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { FormInput } from '../../../components/ui/FormFields';
import { Icon } from '../../../components/ui/Icon';
import { useToast } from '../../../components/ui/Toast';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();

  const [email, setEmail] = useState('admin@aims.local');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const from = (location.state as { from?: string } | null)?.from || '/settings';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Vui lòng nhập đầy đủ Email và Mật khẩu.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      showToast(`Xin chào ${user.fullName} (${user.role})`, 'success');
      navigate(from, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Đăng nhập thất bại. Vui lòng thử lại.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center p-4">
      <Card className="w-full max-w-md flex flex-col gap-5 p-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-md bg-primary text-on-primary flex items-center justify-center shrink-0">
            <Icon name="receipt_long" />
          </div>
          <div>
            <h1 className="font-headline text-headline-md text-on-surface">SmartBill AI</h1>
            <p className="font-body text-body-sm text-on-surface-muted">
              Đăng nhập hệ thống quản lý hóa đơn đầu vào
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <FormInput
            id="login-email"
            label="Email đăng nhập"
            type="email"
            required
            placeholder="VD: admin@aims.local"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <FormInput
            id="login-password"
            label="Mật khẩu"
            type="password"
            required
            placeholder="Nhập mật khẩu"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          {error && (
            <div className="rounded-lg bg-error-container text-on-error-container px-3.5 py-2.5 font-body text-body-sm flex items-start gap-2">
              <Icon name="error" className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <Button type="submit" loading={submitting} icon="login" className="w-full">
            Đăng nhập
          </Button>
        </form>

        <div className="rounded-lg bg-surface border border-outline-subtle p-3.5 flex flex-col gap-2">
          <span className="font-label text-label-md text-on-surface-muted">
            Tài khoản môi trường phát triển (Dev):
          </span>
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: 'ADMIN', mail: 'admin@aims.local' },
              { label: 'ACCOUNTANT', mail: 'accountant@aims.local' },
              { label: 'MANAGER', mail: 'manager@aims.local' },
            ].map((acc) => (
              <button
                key={acc.mail}
                type="button"
                onClick={() => setEmail(acc.mail)}
                className="px-2.5 py-1 rounded-md bg-surface-card border border-outline-subtle hover:border-primary font-label text-[12px] text-on-surface"
              >
                {acc.label}: {acc.mail}
              </button>
            ))}
          </div>
          <span className="font-body text-[12px] text-on-surface-muted">
            Mật khẩu dev mặc định cấu hình qua biến môi trường <code>APP_SEED_DEV_PASSWORD</code>{' '}
            (mặc định cục bộ: <code>ChangeMe@123</code>).
          </span>
        </div>
      </Card>
    </div>
  );
}
