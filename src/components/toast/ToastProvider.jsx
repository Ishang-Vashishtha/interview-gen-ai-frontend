import { useCallback, useEffect, useRef, useState } from "react";
import { ToastContext } from "./toastContext";
import "./Toast.scss";

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());
  const lastToastRef = useRef({ message: "", time: 0 });

  const dismissToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message, options = {}) => {
      const text = typeof message === "string" ? message.trim() : "";
      if (!text) return null;

      const now = Date.now();
      if (
        lastToastRef.current.message === text &&
        now - lastToastRef.current.time < 1500
      ) {
        return null;
      }
      lastToastRef.current = { message: text, time: now };

      const id = `${now}-${Math.random().toString(36).slice(2, 8)}`;
      const type = options.type || "error";
      const duration =
        typeof options.duration === "number" ? options.duration : 5000;

      setToasts((prev) => [...prev.slice(-3), { id, message: text, type }]);

      if (duration > 0) {
        const timer = setTimeout(() => {
          dismissToast(id);
        }, duration);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    [dismissToast],
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      {toasts.length > 0 && (
        <div
          className="toast-viewport"
          role="region"
          aria-live="polite"
          aria-label="Notifications"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`toast-item toast-item--${toast.type}`}
              role="alert"
            >
              <span className="toast-item__icon" aria-hidden="true">
                {toast.type === "success"
                  ? "✓"
                  : toast.type === "info"
                    ? "i"
                    : "!"}
              </span>
              <p className="toast-item__message">{toast.message}</p>
              <button
                type="button"
                className="toast-item__close"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
              >
                &times;
              </button>
            </div>
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
};
