"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AlertModal, type AlertModalVariant } from "@/components/ui/AlertModal";

interface AlertOptions {
  title?: string;
  variant?: AlertModalVariant;
}

interface AlertItem extends AlertOptions {
  id: number;
  message: string;
}

interface AlertContextValue {
  showAlert: (message: unknown, options?: AlertOptions) => void;
}

const AlertContext = createContext<AlertContextValue | null>(null);

function inferVariant(message: string): AlertModalVariant {
  const normalizedMessage = message.toLocaleLowerCase("id-ID");

  if (
    normalizedMessage.includes("gagal") ||
    normalizedMessage.includes("error") ||
    normalizedMessage.includes("tidak valid")
  ) {
    return "error";
  }

  if (
    normalizedMessage.includes("berhasil") ||
    normalizedMessage.includes("selesai") ||
    normalizedMessage.includes("sukses")
  ) {
    return "success";
  }

  if (
    normalizedMessage.includes("perhatian") ||
    normalizedMessage.includes("harus") ||
    normalizedMessage.includes("pilih") ||
    normalizedMessage.includes("belum") ||
    normalizedMessage.includes("tidak ada")
  ) {
    return "warning";
  }

  return "info";
}

export function AlertProvider({ children }: { children: ReactNode }) {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const nextId = useRef(0);

  const showAlert = useCallback(
    (rawMessage: unknown, options: AlertOptions = {}) => {
      const message = String(rawMessage ?? "");

      setAlerts((currentAlerts) => [
        ...currentAlerts,
        {
          id: nextId.current++,
          message,
          title: options.title,
          variant: options.variant ?? inferVariant(message),
        },
      ]);
    },
    [],
  );

  const closeAlert = useCallback(() => {
    setAlerts((currentAlerts) => currentAlerts.slice(1));
  }, []);

  useEffect(() => {
    const nativeAlert = window.alert;

    window.alert = (message?: unknown) => {
      showAlert(message);
    };

    return () => {
      window.alert = nativeAlert;
    };
  }, [showAlert]);

  const contextValue = useMemo(() => ({ showAlert }), [showAlert]);
  const currentAlert = alerts[0];

  return (
    <AlertContext.Provider value={contextValue}>
      {children}
      <AlertModal
        open={Boolean(currentAlert)}
        title={currentAlert?.title}
        message={currentAlert?.message ?? ""}
        variant={currentAlert?.variant}
        onClose={closeAlert}
      />
    </AlertContext.Provider>
  );
}

export function useAlert() {
  const context = useContext(AlertContext);

  if (!context) {
    throw new Error("useAlert harus digunakan di dalam AlertProvider");
  }

  return context;
}
