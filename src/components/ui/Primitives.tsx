import React, { useEffect } from 'react';
import { X, AlertCircle } from 'lucide-react';
import { cn } from '../../lib/utils';
import { STATUS_TONE_MAP, formatStatusLabel } from '../../domain/constants';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'moss';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-moss-500/40 disabled:opacity-50 disabled:pointer-events-none select-none';
  const variants = {
    primary: 'bg-coconut-800 text-cream-50 hover:bg-coconut-700 dark:bg-coconut-600 dark:hover:bg-coconut-500 shadow-sm',
    moss: 'bg-moss-600 text-cream-50 hover:bg-moss-700 dark:bg-moss-600 dark:hover:bg-moss-500 shadow-sm',
    secondary: 'bg-cream-200 text-coconut-900 hover:bg-cream-300 dark:bg-coconut-900 dark:text-cream-100 dark:hover:bg-coconut-800',
    outline:
      'border border-coconut-200 bg-white text-coconut-800 hover:bg-cream-100 dark:border-coconut-700 dark:bg-coconut-950/60 dark:text-cream-100 dark:hover:bg-coconut-900',
    ghost: 'text-coconut-700 hover:bg-cream-200/70 dark:text-cream-200 dark:hover:bg-coconut-900',
    danger: 'bg-rose-600 text-white hover:bg-rose-700 shadow-sm',
  };
  const sizes = {
    sm: 'text-xs px-2.5 py-1.5',
    md: 'text-sm px-3.5 py-2',
    lg: 'text-sm px-4 py-2.5',
  };
  return <button type={type} className={cn(base, variants[variant], sizes[size], className)} {...props} />;
}

export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        'rounded-xl border border-coconut-200/80 bg-white shadow-card dark:border-coconut-800/80 dark:bg-[#1e1813]',
        className
      )}
    >
      {children}
    </div>
  );
}

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const tone =
    STATUS_TONE_MAP[status] ||
    'bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700';
  return (
    <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap', tone)}>
      {label || formatStatusLabel(status)}
    </span>
  );
}

export function Field({
  label,
  error,
  hint,
  required,
  children,
  className,
}: {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('space-y-1', className)}>
      <label className="block text-xs font-medium text-coconut-800 dark:text-cream-200">
        {label}
        {required && <span className="ml-0.5 text-rose-600">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-[11px] text-coconut-500 dark:text-coconut-300">{hint}</p>}
      {error && (
        <p className="flex items-center gap-1 text-[11px] text-rose-600 dark:text-rose-400">
          <AlertCircle className="h-3 w-3 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

const inputBase =
  'w-full rounded-lg border border-coconut-200 bg-white px-3 py-2 text-sm text-coconut-950 placeholder:text-coconut-400 focus:border-moss-500 focus:outline-none focus:ring-2 focus:ring-moss-500/20 dark:border-coconut-700 dark:bg-[#16110d] dark:text-cream-100 dark:placeholder:text-coconut-500';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => <input ref={ref} className={cn(inputBase, className)} {...props} />
);
Input.displayName = 'Input';

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select ref={ref} className={cn(inputBase, className)} {...props}>
      {children}
    </select>
  )
);
Select.displayName = 'Select';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea ref={ref} className={cn(inputBase, 'min-h-[80px] resize-y', className)} {...props} />
  )
);
Textarea.displayName = 'Textarea';

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  size = 'lg',
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const widths = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={cn(
          'w-full rounded-xl border border-coconut-200 bg-white shadow-elevated dark:border-coconut-700 dark:bg-[#1e1813] flex flex-col max-h-[92vh]',
          widths[size]
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-coconut-200/80 px-5 py-4 dark:border-coconut-800">
          <div>
            <h2 className="text-base font-semibold text-coconut-950 dark:text-cream-50">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-coconut-500 dark:text-coconut-300">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-coconut-500 hover:bg-cream-200 dark:text-coconut-300 dark:hover:bg-coconut-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4 flex-1">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-coconut-200/80 px-5 py-3 bg-cream-50/70 rounded-b-xl dark:border-coconut-800 dark:bg-[#17120e]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-coconut-200 bg-white shadow-elevated dark:border-coconut-800 dark:bg-[#1e1813]">
        <div className="flex items-start justify-between gap-4 border-b border-coconut-200/80 px-5 py-4 dark:border-coconut-800">
          <div>
            <h2 className="text-base font-semibold text-coconut-950 dark:text-cream-50">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-coconut-500 dark:text-coconut-300">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-lg p-1.5 text-coconut-500 hover:bg-cream-200 dark:text-coconut-300 dark:hover:bg-coconut-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-coconut-200/80 px-5 py-3 bg-cream-50/70 dark:border-coconut-800 dark:bg-[#17120e]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-coconut-300/80 bg-cream-50/60 px-6 py-12 text-center dark:border-coconut-800 dark:bg-[#18130f]">
      <div className="mb-3 rounded-full bg-cream-200/80 p-3 text-coconut-700 dark:bg-coconut-900 dark:text-cream-200">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-coconut-900 dark:text-cream-100">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-coconut-500 dark:text-coconut-300">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Tabs({
  tabs,
  active,
  onChange,
}: {
  tabs: Array<{ id: string; label: string; count?: number }>;
  active: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1 border-b border-coconut-200 dark:border-coconut-800">
      {tabs.map((tab) => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={cn(
              'inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap',
              isActive
                ? 'border-moss-600 text-moss-700 dark:border-moss-400 dark:text-moss-300'
                : 'border-transparent text-coconut-600 hover:text-coconut-900 dark:text-coconut-300 dark:hover:text-cream-100'
            )}
          >
            {tab.label}
            {typeof tab.count === 'number' && (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px] font-semibold',
                  isActive
                    ? 'bg-moss-100 text-moss-800 dark:bg-moss-900/60 dark:text-moss-200'
                    : 'bg-cream-200 text-coconut-700 dark:bg-coconut-900 dark:text-coconut-200'
                )}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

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
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-coconut-950 dark:text-cream-50">{title}</h1>
        {subtitle && <p className="mt-0.5 text-xs text-coconut-600 dark:text-coconut-300">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 no-print">{actions}</div>}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  icon,
  tone = 'coconut',
  onClick,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: React.ReactNode;
  tone?: 'coconut' | 'moss' | 'amber' | 'rose';
  onClick?: () => void;
}) {
  const iconBg = {
    coconut: 'bg-coconut-100 text-coconut-800 dark:bg-coconut-900/60 dark:text-coconut-200',
    moss: 'bg-moss-100 text-moss-700 dark:bg-moss-900/60 dark:text-moss-300',
    amber: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300',
    rose: 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300',
  };
  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={cn(
        'rounded-xl border border-coconut-200/80 bg-white p-4 shadow-card transition-all dark:border-coconut-800 dark:bg-[#1e1813]',
        onClick && 'cursor-pointer hover:border-moss-400 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-moss-500/40'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wide text-coconut-500 dark:text-coconut-300">
            {label}
          </p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-coconut-950 dark:text-cream-50 truncate">
            {value}
          </p>
          {hint && <p className="mt-1 text-[11px] text-coconut-500 dark:text-coconut-400 truncate">{hint}</p>}
        </div>
        <div className={cn('rounded-lg p-2 shrink-0', iconBg[tone])}>{icon}</div>
      </div>
    </div>
  );
}
