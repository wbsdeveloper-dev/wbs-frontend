"use client";

import { useEffect, useRef } from "react";

export type AlertModalVariant = "info" | "success" | "warning" | "error";

interface AlertModalProps {
  open: boolean;
  title?: string;
  message: string;
  variant?: AlertModalVariant;
  onClose: () => void;
}

const variantStyles: Record<
  AlertModalVariant,
  { icon: string; iconBackground: string; button: string }
> = {
  info: {
    icon: "text-blue-600 dark:text-blue-300",
    iconBackground: "bg-blue-100 dark:bg-blue-950/60",
    button: "bg-blue-600 hover:bg-blue-700 focus-visible:ring-blue-500",
  },
  success: {
    icon: "text-emerald-600 dark:text-emerald-300",
    iconBackground: "bg-emerald-100 dark:bg-emerald-950/60",
    button:
      "bg-emerald-600 hover:bg-emerald-700 focus-visible:ring-emerald-500",
  },
  warning: {
    icon: "text-amber-600 dark:text-amber-300",
    iconBackground: "bg-amber-100 dark:bg-amber-950/60",
    button: "bg-amber-500 hover:bg-amber-600 focus-visible:ring-amber-500",
  },
  error: {
    icon: "text-red-600 dark:text-red-300",
    iconBackground: "bg-red-100 dark:bg-red-950/60",
    button: "bg-red-600 hover:bg-red-700 focus-visible:ring-red-500",
  },
};

const defaultTitles: Record<AlertModalVariant, string> = {
  info: "Pemberitahuan",
  success: "Berhasil",
  warning: "Perhatian",
  error: "Terjadi Kesalahan",
};

function AlertIcon({ variant }: { variant: AlertModalVariant }) {
  if (variant === "success") {
    return (
      <svg
        className="h-7 w-7"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="m5 12 4 4L19 6"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (variant === "error") {
    return (
      <svg
        className="h-7 w-7"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M7 7l10 10M17 7 7 17"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (variant === "warning") {
    return (
      <svg
        className="h-7 w-7"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M12 8v5m0 3.5h.01M10.3 4.9 3.4 17a2 2 0 0 0 1.73 3h13.74a2 2 0 0 0 1.73-3L13.7 4.9a2 2 0 0 0-3.4 0Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 10v7m0-10h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AlertModal({
  open,
  title,
  message,
  variant = "info",
  onClose,
}: AlertModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const styles = variantStyles[variant];

  useEffect(() => {
    if (!open) return;

    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Enter") {
        event.preventDefault();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="global-alert-title"
      aria-describedby="global-alert-message"
    >
      <button
        type="button"
        className="absolute inset-0 cursor-default bg-black/50 backdrop-blur-sm dark:bg-black/70"
        aria-label="Tutup pemberitahuan"
        onClick={onClose}
      />

      <div className="relative w-full max-w-md overflow-hidden rounded-xl border border-gray-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="p-6 text-center">
          <div
            className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full ${styles.iconBackground} ${styles.icon}`}
          >
            <AlertIcon variant={variant} />
          </div>

          <h2
            id="global-alert-title"
            className="mb-2 text-lg font-semibold text-gray-900 dark:text-slate-100"
          >
            {title ?? defaultTitles[variant]}
          </h2>
          <p
            id="global-alert-message"
            className="max-h-[50vh] overflow-y-auto whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-600 dark:text-slate-300"
          >
            {message}
          </p>
        </div>

        <div className="px-6 pb-6">
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className={`w-full rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 ${styles.button}`}
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
