import { CheckCircle2, X, AlertCircle } from 'lucide-react';

export default function Toast({ toast, onDismiss }) {
  if (!toast) return null;
  const isError = toast.tone === 'error';

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg transition-all"
      style={{
        backgroundColor: isError ? '#fef2f2' : '#0f172a',
        borderColor: isError ? '#fecaca' : '#1e293b',
        color: isError ? '#991b1b' : '#f8fafc',
      }}
    >
      {isError ? (
        <AlertCircle className="h-4 w-4 shrink-0" />
      ) : (
        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
      )}
      <span className="flex-1">{toast.message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="rounded p-0.5 opacity-70 hover:opacity-100"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
