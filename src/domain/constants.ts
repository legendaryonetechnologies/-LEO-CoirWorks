import { DemoRoleId, MaterialGrade, ProductType, ProductUnit } from '../types/domain';

export const BRANDING = {
  companyName: 'Legendary One',
  productName: 'LEO CoirWorks',
  tagline: 'Where Innovation Meets Excellence',
  officialLogoUrl: 'https://www.legendaryone.in/logo.png',
  localLogoPath: '/logo.png',
  officialWebsite: 'https://www.legendaryone.in',
  poweredBy: 'Powered by Legendary One',
};

export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'leo_coirworks_db_v1';

export const MATERIAL_GRADES: MaterialGrade[] = ['Grade A', 'Grade B', 'Grade C', 'Mixed'];

export const PRODUCT_TYPES: ProductType[] = [
  'Fibre',
  'Pith',
  'Mat',
  'Twisted Yarn',
  'Grow Bag',
  'Rope',
];

export const PRODUCT_UNITS: ProductUnit[] = ['kg', 'bale', 'block', 'piece', 'roll', 'bundle'];

export const UNIT_LABELS: Record<ProductUnit, string> = {
  kg: 'Kilogram (kg)',
  bale: 'Bale',
  block: 'Block',
  piece: 'Piece',
  roll: 'Roll',
  bundle: 'Bundle',
};

export const ROLE_META: Record<
  DemoRoleId,
  { label: string; shortLabel: string; description: string; defaultUser: string }
> = {
  super_admin: {
    label: 'Super Admin',
    shortLabel: 'Super Admin',
    description: 'Full access across all branches, settings, backup, and approvals (Demo role).',
    defaultUser: 'Aravind Sundaram',
  },
  business_admin: {
    label: 'Business Admin',
    shortLabel: 'Admin',
    description: 'Operational & financial management across branches (Demo role).',
    defaultUser: 'Meenakshi Rajendran',
  },
  coir_unit_owner: {
    label: 'Coir Unit Owner',
    shortLabel: 'Unit Owner',
    description: 'Executive oversight, approvals, sales reports and margins (Demo role).',
    defaultUser: 'Senthil Murugan',
  },
  procurement_clerk: {
    label: 'Procurement Clerk',
    shortLabel: 'Procurement',
    description: 'Manages husk/fibre receipts, supplier register and weighbridge slips.',
    defaultUser: 'Karthik Palanisamy',
  },
  production_supervisor: {
    label: 'Production Supervisor',
    shortLabel: 'Production',
    description: 'Creates production batches, records material consumption and output weights.',
    defaultUser: 'Vijayakumar N.',
  },
  quality_recorder: {
    label: 'Quality Recorder',
    shortLabel: 'Quality / QA',
    description: 'Records inspection notes, accepted/rejected weights, holds and pack releases.',
    defaultUser: 'Deepika Selvam',
  },
  warehouse_clerk: {
    label: 'Warehouse Clerk',
    shortLabel: 'Warehouse',
    description: 'Manages stock bays, order allocations, reservations, dispatches and returns.',
    defaultUser: 'Prabhu Loganathan',
  },
  employee: {
    label: 'Employee (View Only)',
    shortLabel: 'Employee',
    description: 'Read-only access to assigned operational views and local assistant.',
    defaultUser: 'Ramesh Babu',
  },
};

export const STATUS_TONE_MAP: Record<string, string> = {
  active: 'bg-moss-100 text-moss-800 border-moss-200 dark:bg-moss-900/50 dark:text-moss-200 dark:border-moss-700',
  approved: 'bg-moss-100 text-moss-800 border-moss-200 dark:bg-moss-900/50 dark:text-moss-200 dark:border-moss-700',
  released: 'bg-moss-100 text-moss-800 border-moss-200 dark:bg-moss-900/50 dark:text-moss-200 dark:border-moss-700',
  completed: 'bg-moss-100 text-moss-800 border-moss-200 dark:bg-moss-900/50 dark:text-moss-200 dark:border-moss-700',
  delivered: 'bg-moss-100 text-moss-800 border-moss-200 dark:bg-moss-900/50 dark:text-moss-200 dark:border-moss-700',
  paid: 'bg-moss-100 text-moss-800 border-moss-200 dark:bg-moss-900/50 dark:text-moss-200 dark:border-moss-700',
  verified: 'bg-moss-100 text-moss-800 border-moss-200 dark:bg-moss-900/50 dark:text-moss-200 dark:border-moss-700',
  simulated_sent: 'bg-moss-100 text-moss-800 border-moss-200 dark:bg-moss-900/50 dark:text-moss-200 dark:border-moss-700',

  received: 'bg-coconut-100 text-coconut-800 border-coconut-200 dark:bg-coconut-900/50 dark:text-coconut-200 dark:border-coconut-700',
  in_production: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-700',
  in_progress: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-700',
  awaiting_qa: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-700',
  pending_review: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-700',
  partial: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-700',
  rework: 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/40 dark:text-orange-200 dark:border-orange-700',

  confirmed: 'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-900/40 dark:text-sky-200 dark:border-sky-700',
  allocated: 'bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-900/40 dark:text-indigo-200 dark:border-indigo-700',
  dispatched: 'bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-900/40 dark:text-teal-200 dark:border-teal-700',
  posted: 'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-900/40 dark:text-sky-200 dark:border-sky-700',

  hold: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-900/40 dark:text-rose-200 dark:border-rose-700',
  rejected: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-900/40 dark:text-rose-200 dark:border-rose-700',
  returned: 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/40 dark:text-orange-200 dark:border-orange-700',
  cancelled: 'bg-stone-200 text-stone-700 border-stone-300 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700',
  void: 'bg-stone-200 text-stone-700 border-stone-300 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700',
  reversed: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-900/40 dark:text-rose-200 dark:border-rose-700',
  draft: 'bg-cream-200 text-coconut-800 border-coconut-200 dark:bg-coconut-900/40 dark:text-cream-200 dark:border-coconut-700',
  planned: 'bg-cream-200 text-coconut-800 border-coconut-200 dark:bg-coconut-900/40 dark:text-cream-200 dark:border-coconut-700',
  exhausted: 'bg-stone-100 text-stone-600 border-stone-300 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700',
  discontinued: 'bg-stone-200 text-stone-700 border-stone-300 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700',
  archived: 'bg-stone-200 text-stone-600 border-stone-300 dark:bg-stone-800 dark:text-stone-400 dark:border-stone-700',
};

export function formatStatusLabel(status: string): string {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
