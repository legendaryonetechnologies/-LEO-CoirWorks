import { DemoRoleId, ModuleKey, PermissionAction } from '../types/domain';

export type PermissionsMatrix = Record<DemoRoleId, Partial<Record<ModuleKey, PermissionAction[]>>>;

const ALL_ACTIONS: PermissionAction[] = [
  'view',
  'create',
  'edit',
  'approve',
  'review',
  'archive',
  'export',
  'configure',
];

const VIEW_ONLY: PermissionAction[] = ['view'];
const VIEW_EXPORT: PermissionAction[] = ['view', 'export'];

export const PERMISSIONS_MATRIX: PermissionsMatrix = {
  super_admin: {
    dashboard: ALL_ACTIONS,
    raw_materials: ALL_ACTIONS,
    catalogue: ALL_ACTIONS,
    production: ALL_ACTIONS,
    quality: ALL_ACTIONS,
    orders: ALL_ACTIONS,
    sales: ALL_ACTIONS,
    reports: ALL_ACTIONS,
    assistant: ALL_ACTIONS,
    communications: ALL_ACTIONS,
    settings: ALL_ACTIONS,
  },
  business_admin: {
    dashboard: VIEW_EXPORT,
    raw_materials: ['view', 'create', 'edit', 'approve', 'review', 'archive', 'export'],
    catalogue: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    production: ['view', 'create', 'edit', 'approve', 'review', 'archive', 'export'],
    quality: ['view', 'create', 'edit', 'approve', 'review', 'archive', 'export'],
    orders: ['view', 'create', 'edit', 'approve', 'review', 'archive', 'export'],
    sales: ['view', 'create', 'edit', 'approve', 'review', 'archive', 'export'],
    reports: VIEW_EXPORT,
    assistant: VIEW_ONLY,
    communications: ['view', 'create', 'edit', 'archive'],
    settings: ['view', 'configure', 'export'],
  },
  coir_unit_owner: {
    dashboard: VIEW_EXPORT,
    raw_materials: ['view', 'approve', 'review', 'export'],
    catalogue: ['view', 'create', 'edit', 'approve', 'export'],
    production: ['view', 'approve', 'review', 'export'],
    quality: ['view', 'approve', 'review', 'export'],
    orders: ['view', 'approve', 'review', 'export'],
    sales: ['view', 'create', 'approve', 'review', 'export'],
    reports: VIEW_EXPORT,
    assistant: VIEW_ONLY,
    communications: ['view', 'create', 'edit'],
    settings: ['view', 'configure'],
  },
  procurement_clerk: {
    dashboard: VIEW_ONLY,
    raw_materials: ['view', 'create', 'edit', 'export'],
    catalogue: VIEW_ONLY,
    production: VIEW_ONLY,
    quality: VIEW_ONLY,
    orders: VIEW_ONLY,
    sales: VIEW_ONLY,
    reports: VIEW_EXPORT,
    assistant: VIEW_ONLY,
    communications: ['view', 'create'],
  },
  production_supervisor: {
    dashboard: VIEW_ONLY,
    raw_materials: VIEW_ONLY,
    catalogue: VIEW_ONLY,
    production: ['view', 'create', 'edit', 'review', 'export'],
    quality: ['view', 'create'],
    orders: VIEW_ONLY,
    reports: VIEW_EXPORT,
    assistant: VIEW_ONLY,
    communications: ['view'],
  },
  quality_recorder: {
    dashboard: VIEW_ONLY,
    raw_materials: VIEW_ONLY,
    catalogue: VIEW_ONLY,
    production: VIEW_ONLY,
    quality: ['view', 'create', 'edit', 'approve', 'review', 'export'],
    orders: VIEW_ONLY,
    reports: VIEW_EXPORT,
    assistant: VIEW_ONLY,
    communications: ['view', 'create'],
  },
  warehouse_clerk: {
    dashboard: VIEW_ONLY,
    raw_materials: VIEW_ONLY,
    catalogue: VIEW_ONLY,
    production: VIEW_ONLY,
    quality: VIEW_ONLY,
    orders: ['view', 'create', 'edit', 'approve', 'export'],
    sales: VIEW_ONLY,
    reports: VIEW_EXPORT,
    assistant: VIEW_ONLY,
    communications: ['view', 'create'],
  },
  employee: {
    dashboard: VIEW_ONLY,
    raw_materials: VIEW_ONLY,
    catalogue: VIEW_ONLY,
    production: VIEW_ONLY,
    quality: VIEW_ONLY,
    orders: VIEW_ONLY,
    sales: VIEW_ONLY,
    reports: VIEW_ONLY,
    assistant: VIEW_ONLY,
  },
};

export function hasPermission(
  roleId: DemoRoleId,
  moduleKey: ModuleKey,
  action: PermissionAction
): boolean {
  const allowed = PERMISSIONS_MATRIX[roleId]?.[moduleKey];
  if (!allowed) return false;
  return allowed.includes(action);
}

export function canAccessModule(roleId: DemoRoleId, moduleKey: ModuleKey): boolean {
  return hasPermission(roleId, moduleKey, 'view');
}
