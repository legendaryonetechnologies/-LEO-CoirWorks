import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, parseISO, isValid } from 'date-fns';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(value: number, currency = 'INR'): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  }).format(safe);
}

export function formatCurrencyCompact(value: number, currency = 'INR'): string {
  const safe = Number.isFinite(value) ? value : 0;
  if (Math.abs(safe) >= 10000000) {
    return `₹${(safe / 10000000).toFixed(2)} Cr`;
  }
  if (Math.abs(safe) >= 100000) {
    return `₹${(safe / 100000).toFixed(2)} L`;
  }
  if (Math.abs(safe) >= 1000) {
    return `₹${(safe / 1000).toFixed(1)}k`;
  }
  return formatCurrency(safe, currency);
}

export function formatNumber(value: number, decimals = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals === 0 ? 0 : undefined,
  }).format(safe);
}

export function formatWeight(kg: number, unit: 'kg' | 'mt' = 'kg'): string {
  const safe = Number.isFinite(kg) ? kg : 0;
  if (unit === 'mt') {
    return `${formatNumber(safe / 1000, 2)} MT`;
  }
  return `${formatNumber(safe, 1)} kg`;
}

export function formatDate(dateStr?: string, fmt = 'dd MMM yyyy'): string {
  if (!dateStr) return '—';
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return dateStr;
  return format(parsed, fmt);
}

export function formatDateTime(dateStr?: string): string {
  if (!dateStr) return '—';
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return dateStr;
  return format(parsed, 'dd MMM yyyy, HH:mm');
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function nowISO(): string {
  return new Date().toISOString();
}

export function createId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  const time = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}-${time}${rand}`;
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function safePercent(numerator: number, denominator: number): number {
  if (!Number.isFinite(denominator) || denominator <= 0) return 0;
  return round2((numerator / denominator) * 100);
}

export function isOverdue(dueDate: string | undefined, status: string, refDate?: string): boolean {
  if (!dueDate) return false;
  if (['paid', 'dispatched', 'delivered', 'cancelled', 'archived', 'void', 'reversed', 'completed'].includes(status)) {
    return false;
  }
  const ref = refDate || todayISO();
  return dueDate < ref;
}

export function downloadBlob(content: BlobPart, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
