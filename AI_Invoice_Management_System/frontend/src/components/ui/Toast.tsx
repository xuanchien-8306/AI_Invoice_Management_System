import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { Icon } from './Icon';

type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  type: ToastType;
}

interface ToastContextValue {
  showToast: (title: string, type?: ToastType, description?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const toastStyleMap: Record<ToastType, { bg: string; icon: string; iconColor: string }> = {
  success: {
    bg: 'border-success/30 bg-surface-card',
    icon: 'check_circle',
    iconColor: 'text-success',
  },
  error: {
    bg: 'border-error/30 bg-surface-card',
    icon: 'error',
    iconColor: 'text-error',
  },
  warning: {
    bg: 'border-warning/30 bg-surface-card',
    icon: 'warning',
    iconColor: 'text-warning',
  },
  info: {
    bg: 'border-primary/30 bg-surface-card',
    icon: 'info',
    iconColor: 'text-primary',
  },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (title: string, type: ToastType = 'success', description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, title, description, type }]);
      window.setTimeout(() => dismiss(id), 4000);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none"
      >
        {toasts.map((toast) => {
          const style = toastStyleMap[toast.type];
          return (
            <div
              key={toast.id}
              className={`pointer-events-auto rounded-lg border p-3.5 shadow-lg flex items-start gap-3 ${style.bg}`}
            >
              <Icon name={style.icon} className={`${style.iconColor} shrink-0 mt-0.5`} />
              <div className="flex-1 min-w-0">
                <p className="font-label text-label-lg text-on-surface">{toast.title}</p>
                {toast.description && (
                  <p className="font-body text-body-sm text-on-surface-muted mt-0.5">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Đóng thông báo"
                className="text-on-surface-muted hover:text-on-surface"
              >
                <Icon name="close" className="text-[16px]" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast phải được sử dụng bên trong ToastProvider');
  }
  return ctx;
}
