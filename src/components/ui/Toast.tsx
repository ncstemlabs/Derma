import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Award, Check, Info, X } from 'lucide-react';

export type ToastTone = 'success' | 'info' | 'award' | 'error';

interface ToastOptions {
  tone?: ToastTone;
  detail?: string;
}

interface ToastItem {
  id: number;
  message: string;
  detail?: string;
  tone: ToastTone;
}

interface ToastContextValue {
  pushToast: (message: string, options?: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TONE_ICONS = {
  success: Check,
  info: Info,
  award: Award,
  error: AlertTriangle,
} as const;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timers = useRef<Map<number, number>>(new Map());
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
    const timer = timers.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  useEffect(() => {
    const activeTimers = timers.current;
    return () => {
      activeTimers.forEach((timer) => window.clearTimeout(timer));
      activeTimers.clear();
    };
  }, []);

  const pushToast = useCallback(
    (message: string, options?: ToastOptions) => {
      const id = nextId.current;
      nextId.current += 1;
      const tone = options?.tone ?? 'success';
      const item: ToastItem = { id, message, tone, detail: options?.detail };
      setToasts((current) => [...current.slice(-2), item]);
      const timer = window.setTimeout(() => dismiss(id), tone === 'error' ? 6000 : 4200);
      timers.current.set(id, timer);
    },
    [dismiss],
  );

  const value = useMemo(() => ({ pushToast }), [pushToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {typeof document !== 'undefined'
        ? createPortal(
            <div className="toast-viewport" aria-live="polite" aria-atomic="false">
              {toasts.map((toast) => {
                const Icon = TONE_ICONS[toast.tone];
                return (
                  <div key={toast.id} className={`toast toast--${toast.tone}`} role="status">
                    <span className="toast-icon" aria-hidden="true">
                      <Icon size={16} strokeWidth={2.2} />
                    </span>
                    <span className="toast-copy">
                      {toast.tone === 'award' ? (
                        <span className="toast-kicker">Achievement unlocked</span>
                      ) : null}
                      <span className="toast-message">{toast.message}</span>
                      {toast.detail ? <span className="toast-detail">{toast.detail}</span> : null}
                    </span>
                    <button
                      type="button"
                      className="toast-close"
                      aria-label="Dismiss notification"
                      onClick={() => dismiss(toast.id)}
                    >
                      <X size={15} />
                    </button>
                    <span
                      className="toast-progress"
                      aria-hidden="true"
                      style={{ animationDuration: toast.tone === 'error' ? '6s' : '4.2s' }}
                    />
                  </div>
                );
              })}
            </div>,
            document.body,
          )
        : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}
