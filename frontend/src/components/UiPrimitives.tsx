import React from "react";
import { AlertCircle, CheckCircle2, Inbox } from "lucide-react";

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 border-b border-[#253A4D] pb-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[#F2F4F5]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-[#A7B1BA]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rs-card p-4 transition-colors hover:border-[#38BDF8]/40">
      <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-[#A7B1BA]">
        <span>{label}</span>
        {icon && <span className="text-[#E04F45]" aria-hidden="true">{icon}</span>}
      </div>
      <div className="mt-2 text-2xl font-semibold text-[#F2F4F5]">{value}</div>
      {hint && <div className="mt-1 text-xs text-[#A7B1BA]">{hint}</div>}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const s = status.toUpperCase();
  const cls =
    s === "ACTIVE" || s === "COMPLETED" || s === "VALIDATED" || s === "MINOR" || s === "PLAIN" || s === "OBSERVED" || s === "REAL"
      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
      : s === "RUNNING" || s === "QUEUED" || s === "SERIOUS" || s === "INFERRED" || s === "MODERATE" || s === "SYNTHETIC"
      ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
      : s === "FAILED" || s === "FATAL" || s === "POTHOLE" || s === "SEVERE"
      ? "bg-[#E04F45]/15 text-[#F2A09A] border-[#E04F45]/40"
      : "bg-[#1D3040] text-[#A7B1BA] border-[#253A4D]";
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${cls}`}>
      {status}
    </span>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#253A4D] bg-[#172633]/50 p-10 text-center">
      <Inbox className="h-8 w-8 text-[#A7B1BA]" aria-hidden="true" />
      <h3 className="mt-3 text-sm font-semibold text-[#F2F4F5]">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-[#A7B1BA]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorAlert({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-lg border border-[#E04F45]/40 bg-[#E04F45]/10 p-3 text-sm text-[#F2F4F5]"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E04F45]" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

export function NoticeAlert({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-[#F2F4F5]"
    >
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

export function FormField({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-[#A7B1BA]">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-[11px] text-[#A7B1BA]/80">{hint}</p>}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="rs-card w-full max-w-md space-y-4 p-5 shadow-2xl">
        <h2 id="confirm-dialog-title" className="text-base font-semibold text-[#F2F4F5]">
          {title}
        </h2>
        <p className="text-xs leading-relaxed text-[#A7B1BA]">{message}</p>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="rs-btn-secondary px-3 py-1.5 text-xs">
            Cancel
          </button>
          <button type="button" onClick={onConfirm} className="rs-btn-primary px-3 py-1.5 text-xs">
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="h-12 animate-pulse rounded-lg bg-[#172633]" />
      ))}
    </div>
  );
}
