import { create } from 'zustand';
import {
  AppSettings,
  AuditLogEntry,
  Branch,
  Buyer,
  CoirDatabase,
  CommunicationDraft,
  DemoRoleId,
  InvoiceStatus,
  ModuleKey,
  NotificationItem,
  OrderLineItem,
  OrderStatus,
  PaymentEntry,
  ProductCatalogueItem,
  ProductionBatch,
  QualityPackingRecord,
  QualityStatus,
  RawMaterialReceipt,
  RawReceiptStatus,
  SalesInvoice,
  SalesOrder,
  StockMovement,
  Supplier,
} from '../types/domain';
import { ROLE_META, SCHEMA_VERSION } from '../domain/constants';
import {
  calculateBatchMassBalance,
  calculateInvoiceBalances,
  calculateNetWeight,
  calculateOrderLineTotals,
  calculateOrderTotals,
  calculateReceiptCost,
  deriveInventoryLots,
} from '../domain/calculations';
import { localStorageAdapter } from '../services/localAdapter';
import { createSeedDatabase } from '../data/seedData';
import { createId, nowISO, round2, todayISO } from '../lib/utils';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'error' | 'warning' | 'info';
}

interface ActionResult<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}

interface CoirStoreState {
  db: CoirDatabase;
  toasts: ToastMessage[];
  pushToast: (title: string, tone?: ToastMessage['tone'], description?: string) => void;
  dismissToast: (id: string) => void;

  // Context switching
  setActiveBranch: (branchId: string) => void;
  setActiveRole: (roleId: DemoRoleId) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Master data
  upsertBranch: (branch: Omit<Branch, 'id' | 'createdAt'> & { id?: string }) => ActionResult<Branch>;
  upsertSupplier: (supplier: Omit<Supplier, 'id' | 'createdAt'> & { id?: string }) => ActionResult<Supplier>;
  upsertBuyer: (buyer: Omit<Buyer, 'id' | 'createdAt'> & { id?: string }) => ActionResult<Buyer>;

  // 01 Raw Material Receipts
  addRawReceipt: (input: Omit<RawMaterialReceipt, 'id' | 'refNo' | 'netWeightKg' | 'consumedWeightKg' | 'totalCost' | 'createdBy' | 'createdAt' | 'updatedAt'>) => ActionResult<RawMaterialReceipt>;
  updateRawReceipt: (id: string, patch: Partial<RawMaterialReceipt>) => ActionResult;
  setRawReceiptStatus: (id: string, status: RawReceiptStatus, reason?: string) => ActionResult;
  recordSupplierPayment: (receiptId: string, amount: number, note?: string) => ActionResult;

  // 02 Product Catalogue
  addCatalogueItem: (input: Omit<ProductCatalogueItem, 'id' | 'refNo' | 'createdAt' | 'updatedAt'>) => ActionResult<ProductCatalogueItem>;
  updateCatalogueItem: (id: string, patch: Partial<ProductCatalogueItem>) => ActionResult;
  duplicateCatalogueItem: (id: string) => ActionResult<ProductCatalogueItem>;

  // 03 Production Batches
  addProductionBatch: (input: Omit<ProductionBatch, 'id' | 'refNo' | 'inputLotCode' | 'lossKg' | 'yieldPercent' | 'createdBy' | 'createdAt' | 'updatedAt'>) => ActionResult<ProductionBatch>;
  updateProductionBatch: (id: string, patch: Partial<ProductionBatch>) => ActionResult;
  setBatchStatus: (id: string, status: ProductionBatch['status'], note?: string) => ActionResult;

  // 04 Quality & Packing
  addQualityRecord: (input: Omit<QualityPackingRecord, 'id' | 'refNo' | 'createdAt' | 'updatedAt'>) => ActionResult<QualityPackingRecord>;
  updateQualityRecord: (id: string, patch: Partial<QualityPackingRecord>) => ActionResult;
  transitionQualityStatus: (id: string, status: QualityStatus, note?: string) => ActionResult;

  // 05 Stock & Orders
  addStockAdjustment: (params: {
    branchId: string;
    productId: string;
    lotCode: string;
    balePackId: string;
    location: string;
    quantityDelta: number;
    note: string;
  }) => ActionResult;
  addSalesOrder: (input: {
    branchId: string;
    buyerId: string;
    orderDate: string;
    dueDate: string;
    extraCharges: number;
    notes?: string;
    status?: OrderStatus;
    items: Array<Omit<OrderLineItem, 'id' | 'lineSubtotal' | 'lineTax' | 'lineTotal'>>;
  }) => ActionResult<SalesOrder>;
  updateSalesOrder: (id: string, patch: Partial<SalesOrder>) => ActionResult;
  allocateOrderStock: (orderId: string) => ActionResult;
  dispatchOrder: (orderId: string, dispatchNote?: string) => ActionResult;
  deliverOrder: (orderId: string) => ActionResult;
  recordOrderReturn: (orderId: string, reason: string) => ActionResult;
  cancelOrder: (orderId: string, reason: string) => ActionResult;

  // 06 Sales Invoices & Payments
  createInvoiceFromOrder: (orderId: string, depositAmount?: number) => ActionResult<SalesInvoice>;
  recordInvoicePayment: (invoiceId: string, payment: Omit<PaymentEntry, 'id' | 'refNo' | 'recordedBy'>) => ActionResult;
  reverseInvoice: (invoiceId: string, reason: string) => ActionResult;

  // Communications
  addCommunicationDraft: (draft: Omit<CommunicationDraft, 'id' | 'refNo' | 'createdAt' | 'updatedAt'>) => ActionResult<CommunicationDraft>;
  updateCommunicationDraft: (id: string, patch: Partial<CommunicationDraft>) => ActionResult;

  // Backup / Restore / Reset
  restoreFromBackupJson: (rawJson: string) => ActionResult;
  resetDemoData: () => void;
}

function loadInitialDb(): CoirDatabase {
  const existing = localStorageAdapter.load();
  if (existing) return existing;
  const seed = createSeedDatabase();
  localStorageAdapter.save(seed);
  return seed;
}

function makeAudit(
  db: CoirDatabase,
  module: ModuleKey,
  action: string,
  entityId: string,
  entityRef: string,
  summary: string,
  branchId?: string
): AuditLogEntry {
  return {
    id: createId('AUD'),
    timestamp: nowISO(),
    actorName: ROLE_META[db.activeRoleId]?.defaultUser || 'Demo Admin',
    actorRole: db.activeRoleId,
    branchId: branchId || (db.activeBranchId === 'ALL' ? db.branches[0]?.id || 'BR-POL' : db.activeBranchId),
    module,
    action,
    entityId,
    entityRef,
    summary,
  };
}

function makeNotification(
  title: string,
  message: string,
  severity: NotificationItem['severity'],
  linkTo: string
): NotificationItem {
  return {
    id: createId('NTF'),
    title,
    message,
    severity,
    linkTo,
    createdAt: nowISO(),
    isRead: false,
  };
}

function seqRef(prefix: string, listLength: number): string {
  const year = new Date().getFullYear();
  return `${prefix}-${year}-${String(listLength + 1).padStart(3, '0')}`;
}

export const useCoirStore = create<CoirStoreState>((set, get) => {
  const commit = (updater: (db: CoirDatabase) => CoirDatabase) => {
    set((state) => {
      const next = updater(state.db);
      const stamped: CoirDatabase = { ...next, lastSavedAt: nowISO(), schemaVersion: SCHEMA_VERSION };
      localStorageAdapter.save(stamped);
      return { db: stamped };
    });
  };

  return {
    db: loadInitialDb(),
    toasts: [],

    pushToast: (title, tone = 'success', description) => {
      const id = createId('TST');
      set((s) => ({ toasts: [...s.toasts.slice(-4), { id, title, tone, description }] }));
      window.setTimeout(() => {
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
      }, 4200);
    },

    dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

    setActiveBranch: (branchId) => {
      commit((db) => ({ ...db, activeBranchId: branchId }));
    },

    setActiveRole: (roleId) => {
      commit((db) => ({
        ...db,
        activeRoleId: roleId,
        auditLogs: [
          makeAudit(db, 'settings', 'SWITCH_ROLE', roleId, ROLE_META[roleId].label, `Switched demo role to ${ROLE_META[roleId].label}.`),
          ...db.auditLogs.slice(0, 199),
        ],
      }));
      get().pushToast(`Switched to ${ROLE_META[roleId].label}`, 'info', 'Demo role — not secure authentication');
    },

    updateSettings: (patch) => {
      commit((db) => ({
        ...db,
        settings: { ...db.settings, ...patch },
        auditLogs: [
          makeAudit(db, 'settings', 'UPDATE_SETTINGS', 'settings', 'SETTINGS', 'Updated application settings.'),
          ...db.auditLogs.slice(0, 199),
        ],
      }));
    },

    markNotificationRead: (id) => {
      commit((db) => ({
        ...db,
        notifications: db.notifications.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
      }));
    },

    markAllNotificationsRead: () => {
      commit((db) => ({
        ...db,
        notifications: db.notifications.map((n) => ({ ...n, isRead: true })),
      }));
    },

    upsertBranch: (input) => {
      const db = get().db;
      if (input.id) {
        const updated: Branch = {
          ...(db.branches.find((b) => b.id === input.id) as Branch),
          ...input,
          id: input.id,
        };
        commit((prev) => ({
          ...prev,
          branches: prev.branches.map((b) => (b.id === input.id ? updated : b)),
          auditLogs: [
            makeAudit(prev, 'settings', 'UPDATE_BRANCH', updated.id, updated.code, `Updated branch ${updated.name}.`, updated.id),
            ...prev.auditLogs.slice(0, 199),
          ],
        }));
        return { ok: true, data: updated };
      }
      if (db.branches.some((b) => b.code.toLowerCase() === input.code.toLowerCase())) {
        return { ok: false, error: `Branch code "${input.code}" already exists.` };
      }
      const created: Branch = { ...input, id: `BR-${input.code.toUpperCase()}`, createdAt: nowISO() };
      commit((prev) => ({
        ...prev,
        branches: [...prev.branches, created],
        auditLogs: [
          makeAudit(prev, 'settings', 'CREATE_BRANCH', created.id, created.code, `Added branch ${created.name}.`, created.id),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true, data: created };
    },

    upsertSupplier: (input) => {
      const db = get().db;
      if (input.id) {
        const existing = db.suppliers.find((s) => s.id === input.id);
        if (!existing) return { ok: false, error: 'Supplier not found.' };
        const updated: Supplier = { ...existing, ...input, id: input.id };
        commit((prev) => ({
          ...prev,
          suppliers: prev.suppliers.map((s) => (s.id === input.id ? updated : s)),
        }));
        return { ok: true, data: updated };
      }
      const created: Supplier = { ...input, id: createId('SUP'), createdAt: nowISO() };
      commit((prev) => ({
        ...prev,
        suppliers: [created, ...prev.suppliers],
        auditLogs: [
          makeAudit(prev, 'raw_materials', 'CREATE_SUPPLIER', created.id, created.code, `Added supplier ${created.name}.`, created.branchId),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true, data: created };
    },

    upsertBuyer: (input) => {
      const db = get().db;
      if (input.id) {
        const existing = db.buyers.find((b) => b.id === input.id);
        if (!existing) return { ok: false, error: 'Buyer not found.' };
        const updated: Buyer = { ...existing, ...input, id: input.id };
        commit((prev) => ({
          ...prev,
          buyers: prev.buyers.map((b) => (b.id === input.id ? updated : b)),
        }));
        return { ok: true, data: updated };
      }
      const created: Buyer = { ...input, id: createId('BUY'), createdAt: nowISO() };
      commit((prev) => ({
        ...prev,
        buyers: [created, ...prev.buyers],
        auditLogs: [
          makeAudit(prev, 'orders', 'CREATE_BUYER', created.id, created.code, `Added buyer ${created.name}.`, created.branchId),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true, data: created };
    },

    // 01 Raw Material Receipts
    addRawReceipt: (input) => {
      const db = get().db;
      if (input.grossWeightKg <= input.tareWeightKg) {
        return { ok: false, error: 'Gross weight must be greater than tare weight.' };
      }
      if (db.rawReceipts.some((r) => r.slipNo.toLowerCase() === input.slipNo.toLowerCase() && r.status !== 'archived')) {
        return { ok: false, error: `Purchase slip ${input.slipNo} already exists.` };
      }
      const netWeightKg = calculateNetWeight(input.grossWeightKg, input.tareWeightKg);
      const totalCost = calculateReceiptCost(netWeightKg, input.ratePerKg);
      const refNo = seqRef(db.settings.receiptPrefix, db.rawReceipts.length);
      const created: RawMaterialReceipt = {
        ...input,
        id: createId('RM'),
        refNo,
        netWeightKg,
        consumedWeightKg: 0,
        totalCost,
        paidAmount: Math.min(totalCost, Math.max(0, input.paidAmount)),
        createdBy: ROLE_META[db.activeRoleId].defaultUser,
        createdAt: nowISO(),
        updatedAt: nowISO(),
      };
      commit((prev) => ({
        ...prev,
        rawReceipts: [created, ...prev.rawReceipts],
        auditLogs: [
          makeAudit(prev, 'raw_materials', 'CREATE', created.id, created.refNo, `Recorded ${created.materialLabel} (${created.netWeightKg} kg net) under ${created.lotCode}.`, created.branchId),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true, data: created };
    },

    updateRawReceipt: (id, patch) => {
      const db = get().db;
      const existing = db.rawReceipts.find((r) => r.id === id);
      if (!existing) return { ok: false, error: 'Receipt not found.' };
      const gross = patch.grossWeightKg ?? existing.grossWeightKg;
      const tare = patch.tareWeightKg ?? existing.tareWeightKg;
      if (gross <= tare) return { ok: false, error: 'Gross weight must be greater than tare weight.' };
      const netWeightKg = calculateNetWeight(gross, tare);
      if (netWeightKg < existing.consumedWeightKg) {
        return { ok: false, error: `Net weight (${netWeightKg} kg) cannot be less than already consumed weight (${existing.consumedWeightKg} kg).` };
      }
      const rate = patch.ratePerKg ?? existing.ratePerKg;
      const totalCost = calculateReceiptCost(netWeightKg, rate);
      const updated: RawMaterialReceipt = {
        ...existing,
        ...patch,
        netWeightKg,
        totalCost,
        updatedAt: nowISO(),
      };
      commit((prev) => ({
        ...prev,
        rawReceipts: prev.rawReceipts.map((r) => (r.id === id ? updated : r)),
        auditLogs: [
          makeAudit(prev, 'raw_materials', 'UPDATE', updated.id, updated.refNo, `Updated receipt ${updated.refNo} (${updated.netWeightKg} kg net).`, updated.branchId),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true };
    },

    setRawReceiptStatus: (id, status, reason) => {
      const db = get().db;
      const existing = db.rawReceipts.find((r) => r.id === id);
      if (!existing) return { ok: false, error: 'Receipt not found.' };
      if (status === 'archived' && db.batches.some((b) => b.inputReceiptId === id && b.status !== 'archived' && b.status !== 'cancelled')) {
        return { ok: false, error: 'Cannot archive a receipt linked to active production batches.' };
      }
      commit((prev) => ({
        ...prev,
        rawReceipts: prev.rawReceipts.map((r) =>
          r.id === id ? { ...r, status, notes: reason ? `${r.notes ? r.notes + ' | ' : ''}${reason}` : r.notes, updatedAt: nowISO() } : r
        ),
        auditLogs: [
          makeAudit(prev, 'raw_materials', `STATUS_${status.toUpperCase()}`, existing.id, existing.refNo, `Changed ${existing.refNo} status to ${status}.${reason ? ` Note: ${reason}` : ''}`, existing.branchId),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true };
    },

    recordSupplierPayment: (receiptId, amount, note) => {
      const db = get().db;
      const existing = db.rawReceipts.find((r) => r.id === receiptId);
      if (!existing) return { ok: false, error: 'Receipt not found.' };
      const due = round2(existing.totalCost - existing.paidAmount);
      if (amount <= 0) return { ok: false, error: 'Payment amount must be greater than zero.' };
      if (amount > due + 0.01) return { ok: false, error: `Payment exceeds balance due (₹${due}).` };
      commit((prev) => ({
        ...prev,
        rawReceipts: prev.rawReceipts.map((r) =>
          r.id === receiptId
            ? {
                ...r,
                paidAmount: round2(r.paidAmount + amount),
                notes: note ? `${r.notes ? r.notes + ' | ' : ''}Payment ₹${amount}: ${note}` : r.notes,
                updatedAt: nowISO(),
              }
            : r
        ),
        auditLogs: [
          makeAudit(prev, 'raw_materials', 'SUPPLIER_PAYMENT', existing.id, existing.refNo, `Recorded supplier payment ₹${amount} against ${existing.refNo}.`, existing.branchId),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true };
    },

    // 02 Product Catalogue
    addCatalogueItem: (input) => {
      const db = get().db;
      if (db.catalogue.some((c) => c.sku.toLowerCase() === input.sku.toLowerCase() && c.status !== 'archived')) {
        return { ok: false, error: `SKU "${input.sku}" already exists.` };
      }
      const created: ProductCatalogueItem = {
        ...input,
        id: createId('PRD'),
        refNo: `CAT-${String(db.catalogue.length + 1).padStart(3, '0')}`,
        createdAt: nowISO(),
        updatedAt: nowISO(),
      };
      commit((prev) => ({
        ...prev,
        catalogue: [created, ...prev.catalogue],
        auditLogs: [
          makeAudit(prev, 'catalogue', 'CREATE', created.id, created.sku, `Added catalogue SKU ${created.sku} (${created.name}).`),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true, data: created };
    },

    updateCatalogueItem: (id, patch) => {
      const db = get().db;
      const existing = db.catalogue.find((c) => c.id === id);
      if (!existing) return { ok: false, error: 'Catalogue item not found.' };
      if (patch.status === 'archived' && db.orders.some((o) => o.status !== 'archived' && o.status !== 'cancelled' && o.items.some((i) => i.productId === id))) {
        return { ok: false, error: 'Cannot archive a SKU referenced in active orders. Mark as Discontinued instead.' };
      }
      commit((prev) => ({
        ...prev,
        catalogue: prev.catalogue.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: nowISO() } : c)),
        auditLogs: [
          makeAudit(prev, 'catalogue', 'UPDATE', existing.id, existing.sku, `Updated SKU ${existing.sku} (${patch.revision || existing.revision}).`),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true };
    },

    duplicateCatalogueItem: (id) => {
      const db = get().db;
      const existing = db.catalogue.find((c) => c.id === id);
      if (!existing) return { ok: false, error: 'Catalogue item not found.' };
      const copy: ProductCatalogueItem = {
        ...existing,
        id: createId('PRD'),
        refNo: `CAT-${String(db.catalogue.length + 1).padStart(3, '0')}`,
        sku: `${existing.sku}-COPY`,
        name: `${existing.name} (Copy)`,
        revision: 'Rev 1.0',
        status: 'draft',
        createdAt: nowISO(),
        updatedAt: nowISO(),
      };
      commit((prev) => ({
        ...prev,
        catalogue: [copy, ...prev.catalogue],
        auditLogs: [
          makeAudit(prev, 'catalogue', 'DUPLICATE', copy.id, copy.sku, `Duplicated ${existing.sku} as draft ${copy.sku}.`),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true, data: copy };
    },

    // 03 Production Batches
    addProductionBatch: (input) => {
      const db = get().db;
      const receipt = db.rawReceipts.find((r) => r.id === input.inputReceiptId);
      if (!receipt) return { ok: false, error: 'Selected input receipt lot does not exist.' };
      if (receipt.status === 'hold' || receipt.status === 'archived') {
        return { ok: false, error: `Input lot ${receipt.lotCode} is currently ${receipt.status} and cannot be consumed.` };
      }
      const availableKg = round2(receipt.netWeightKg - receipt.consumedWeightKg);
      if (input.recordedInputKg > availableKg + 0.01) {
        return { ok: false, error: `Insufficient raw material in ${receipt.lotCode}. Available: ${availableKg} kg.` };
      }
      const bal = calculateBatchMassBalance(input.recordedInputKg, input.recordedOutputKg, input.recordedByproductKg);
      if (!bal.isValid) {
        return { ok: false, error: 'Output + by-product weight cannot exceed recorded input weight.' };
      }
      const refNo = seqRef(db.settings.batchPrefix, db.batches.length);
      const created: ProductionBatch = {
        ...input,
        id: createId('PB'),
        refNo,
        inputLotCode: receipt.lotCode,
        lossKg: bal.lossKg,
        yieldPercent: bal.yieldPercent,
        createdBy: ROLE_META[db.activeRoleId].defaultUser,
        createdAt: nowISO(),
        updatedAt: nowISO(),
      };

      const nextConsumed = round2(receipt.consumedWeightKg + input.recordedInputKg);
      const nextReceiptStatus: RawReceiptStatus =
        nextConsumed >= receipt.netWeightKg - 0.5 ? 'exhausted' : 'in_production';

      commit((prev) => ({
        ...prev,
        batches: [created, ...prev.batches],
        rawReceipts: prev.rawReceipts.map((r) =>
          r.id === receipt.id
            ? { ...r, consumedWeightKg: nextConsumed, status: nextReceiptStatus, updatedAt: nowISO() }
            : r
        ),
        auditLogs: [
          makeAudit(prev, 'production', 'CREATE', created.id, created.batchCode, `Created batch ${created.batchCode} consuming ${created.recordedInputKg} kg from ${receipt.lotCode}.`, created.branchId),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true, data: created };
    },

    updateProductionBatch: (id, patch) => {
      const db = get().db;
      const existing = db.batches.find((b) => b.id === id);
      if (!existing) return { ok: false, error: 'Production batch not found.' };
      const inputKg = patch.recordedInputKg ?? existing.recordedInputKg;
      const outputKg = patch.recordedOutputKg ?? existing.recordedOutputKg;
      const byprodKg = patch.recordedByproductKg ?? existing.recordedByproductKg;
      const bal = calculateBatchMassBalance(inputKg, outputKg, byprodKg);
      if (!bal.isValid) {
        return { ok: false, error: 'Output + by-product weight cannot exceed recorded input weight.' };
      }

      const deltaInput = round2(inputKg - existing.recordedInputKg);
      const receipt = db.rawReceipts.find((r) => r.id === existing.inputReceiptId);
      if (receipt && deltaInput > 0) {
        const available = round2(receipt.netWeightKg - receipt.consumedWeightKg);
        if (deltaInput > available + 0.01) {
          return { ok: false, error: `Insufficient raw material to increase input weight. Available: ${available} kg.` };
        }
      }

      commit((prev) => ({
        ...prev,
        batches: prev.batches.map((b) =>
          b.id === id
            ? {
                ...b,
                ...patch,
                lossKg: bal.lossKg,
                yieldPercent: bal.yieldPercent,
                updatedAt: nowISO(),
              }
            : b
        ),
        rawReceipts:
          receipt && deltaInput !== 0
            ? prev.rawReceipts.map((r) => {
                if (r.id !== receipt.id) return r;
                const nextConsumed = round2(Math.max(0, r.consumedWeightKg + deltaInput));
                return {
                  ...r,
                  consumedWeightKg: nextConsumed,
                  status: nextConsumed >= r.netWeightKg - 0.5 ? 'exhausted' : 'in_production',
                  updatedAt: nowISO(),
                };
              })
            : prev.rawReceipts,
        auditLogs: [
          makeAudit(prev, 'production', 'UPDATE', existing.id, existing.batchCode, `Updated batch ${existing.batchCode} (Yield ${bal.yieldPercent}%).`, existing.branchId),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true };
    },

    setBatchStatus: (id, status, note) => {
      const db = get().db;
      const existing = db.batches.find((b) => b.id === id);
      if (!existing) return { ok: false, error: 'Batch not found.' };
      const shouldRefund = (status === 'cancelled' || status === 'archived') && existing.status !== 'cancelled' && existing.status !== 'archived';
      commit((prev) => ({
        ...prev,
        batches: prev.batches.map((b) =>
          b.id === id
            ? {
                ...b,
                status,
                endDate: status === 'completed' && !b.endDate ? todayISO() : b.endDate,
                notes: note ? `${b.notes ? b.notes + ' | ' : ''}${note}` : b.notes,
                updatedAt: nowISO(),
              }
            : b
        ),
        rawReceipts: shouldRefund
          ? prev.rawReceipts.map((r) => {
              if (r.id !== existing.inputReceiptId) return r;
              const nextConsumed = round2(Math.max(0, r.consumedWeightKg - existing.recordedInputKg));
              return { ...r, consumedWeightKg: nextConsumed, status: nextConsumed > 0 ? 'in_production' : 'verified', updatedAt: nowISO() };
            })
          : prev.rawReceipts,
        auditLogs: [
          makeAudit(prev, 'production', `STATUS_${status.toUpperCase()}`, existing.id, existing.batchCode, `Batch ${existing.batchCode} moved to ${status}.`, existing.branchId),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true };
    },

    // 04 Quality & Packing
    addQualityRecord: (input) => {
      const db = get().db;
      const batch = db.batches.find((b) => b.id === input.batchId);
      if (!batch) return { ok: false, error: 'Linked production batch not found.' };
      const refNo = seqRef(db.settings.qaPrefix, db.qualityRecords.length);
      const created: QualityPackingRecord = {
        ...input,
        id: createId('QA'),
        refNo,
        createdAt: nowISO(),
        updatedAt: nowISO(),
      };

      const movementsToAdd: StockMovement[] = [];
      if (created.status === 'released' && created.quantityUnits > 0) {
        movementsToAdd.push({
          id: createId('SM'),
          refNo: `MV-${String(db.stockMovements.length + 1).padStart(3, '0')}`,
          branchId: created.branchId,
          productId: created.productId,
          lotCode: batch.inputLotCode,
          balePackId: created.balePackId,
          location: created.location,
          movementType: 'pack_release',
          quantityUnits: created.quantityUnits,
          reservedDelta: 0,
          referenceEntityId: created.id,
          referenceLabel: created.refNo,
          note: `Released from QA (${created.balePackId})`,
          createdBy: ROLE_META[db.activeRoleId].defaultUser,
          createdAt: nowISO(),
        });
      }

      commit((prev) => ({
        ...prev,
        qualityRecords: [created, ...prev.qualityRecords],
        stockMovements: [...movementsToAdd, ...prev.stockMovements],
        batches:
          created.status === 'released'
            ? prev.batches.map((b) => (b.id === batch.id ? { ...b, status: 'completed', endDate: b.endDate || todayISO(), updatedAt: nowISO() } : b))
            : prev.batches,
        auditLogs: [
          makeAudit(prev, 'quality', created.status === 'released' ? 'RELEASE' : 'CREATE', created.id, created.refNo, `QA record ${created.refNo} (${created.balePackId}) saved as ${created.status}.`, created.branchId),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true, data: created };
    },

    updateQualityRecord: (id, patch) => {
      const db = get().db;
      const existing = db.qualityRecords.find((q) => q.id === id);
      if (!existing) return { ok: false, error: 'QA record not found.' };
      if (existing.status === 'released') {
        return { ok: false, error: 'Released QA records are locked to protect stock lineage.' };
      }
      commit((prev) => ({
        ...prev,
        qualityRecords: prev.qualityRecords.map((q) => (q.id === id ? { ...q, ...patch, updatedAt: nowISO() } : q)),
      }));
      return { ok: true };
    },

    transitionQualityStatus: (id, status, note) => {
      const db = get().db;
      const existing = db.qualityRecords.find((q) => q.id === id);
      if (!existing) return { ok: false, error: 'QA record not found.' };
      const batch = db.batches.find((b) => b.id === existing.batchId);
      const alreadyReleased = db.stockMovements.some(
        (m) => m.referenceEntityId === existing.id && m.movementType === 'pack_release'
      );

      const newMovements: StockMovement[] = [];
      if (status === 'released' && !alreadyReleased) {
        if (existing.quantityUnits <= 0) {
          return { ok: false, error: 'Packed quantity must be greater than 0 to release to inventory.' };
        }
        newMovements.push({
          id: createId('SM'),
          refNo: `MV-${String(db.stockMovements.length + 1).padStart(3, '0')}`,
          branchId: existing.branchId,
          productId: existing.productId,
          lotCode: batch?.inputLotCode || 'UNKNOWN',
          balePackId: existing.balePackId,
          location: existing.location,
          movementType: 'pack_release',
          quantityUnits: existing.quantityUnits,
          reservedDelta: 0,
          referenceEntityId: existing.id,
          referenceLabel: existing.refNo,
          note: note || `Approved and released pack ${existing.balePackId}`,
          createdBy: ROLE_META[db.activeRoleId].defaultUser,
          createdAt: nowISO(),
        });
      }

      commit((prev) => ({
        ...prev,
        qualityRecords: prev.qualityRecords.map((q) =>
          q.id === id
            ? {
                ...q,
                status,
                reworkReason: status === 'rework' || status === 'hold' ? note || q.reworkReason : q.reworkReason,
                inspectionNote: note ? `${q.inspectionNote} | ${note}` : q.inspectionNote,
                updatedAt: nowISO(),
              }
            : q
        ),
        stockMovements: [...newMovements, ...prev.stockMovements],
        batches:
          status === 'released' && batch
            ? prev.batches.map((b) => (b.id === batch.id ? { ...b, status: 'completed', endDate: b.endDate || todayISO(), updatedAt: nowISO() } : b))
            : prev.batches,
        notifications:
          status === 'hold'
            ? [makeNotification(`QA Hold: ${existing.balePackId}`, note || 'Placed on quality hold.', 'warning', '/quality'), ...prev.notifications]
            : prev.notifications,
        auditLogs: [
          makeAudit(prev, 'quality', `STATUS_${status.toUpperCase()}`, existing.id, existing.refNo, `QA ${existing.refNo} moved to ${status}.`, existing.branchId),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true };
    },

    // 05 Stock & Orders
    addStockAdjustment: ({ branchId, productId, lotCode, balePackId, location, quantityDelta, note }) => {
      const db = get().db;
      const lots = deriveInventoryLots(db.stockMovements, db.catalogue, branchId);
      const lot = lots.find(
        (l) => l.productId === productId && l.balePackId === balePackId && l.location === location
      );
      const currentAvail = lot?.availableUnits || 0;
      if (currentAvail + quantityDelta < 0) {
        return { ok: false, error: `Negative inventory blocked. Available: ${currentAvail} units.` };
      }
      const movement: StockMovement = {
        id: createId('SM'),
        refNo: `MV-${String(db.stockMovements.length + 1).padStart(3, '0')}`,
        branchId,
        productId,
        lotCode,
        balePackId,
        location,
        movementType: 'adjustment',
        quantityUnits: quantityDelta,
        reservedDelta: 0,
        referenceLabel: 'MANUAL-ADJ',
        note,
        createdBy: ROLE_META[db.activeRoleId].defaultUser,
        createdAt: nowISO(),
      };
      commit((prev) => ({
        ...prev,
        stockMovements: [movement, ...prev.stockMovements],
        auditLogs: [
          makeAudit(prev, 'orders', 'STOCK_ADJUST', movement.id, movement.refNo, `Adjusted ${balePackId} by ${quantityDelta > 0 ? '+' : ''}${quantityDelta} units. Reason: ${note}`, branchId),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true };
    },

    addSalesOrder: (input) => {
      const db = get().db;
      if (input.dueDate < input.orderDate) {
        return { ok: false, error: 'Due date cannot precede order date.' };
      }
      if (!input.items.length) {
        return { ok: false, error: 'Order must contain at least one line item.' };
      }
      const items: OrderLineItem[] = input.items.map((it) => ({
        ...it,
        id: createId('OL'),
        ...calculateOrderLineTotals(it.quantityUnits, it.ratePerUnit, it.discountPercent, it.taxPercent),
      }));
      const totals = calculateOrderTotals(items, input.extraCharges);
      const refNo = seqRef(db.settings.orderPrefix, db.orders.length);
      const orderNo = `ORD-${2401 + db.orders.length}`;
      const created: SalesOrder = {
        id: createId('SO'),
        refNo,
        orderNo,
        branchId: input.branchId,
        buyerId: input.buyerId,
        orderDate: input.orderDate,
        dueDate: input.dueDate,
        items,
        ...totals,
        extraCharges: input.extraCharges,
        status: input.status || 'confirmed',
        notes: input.notes,
        createdBy: ROLE_META[db.activeRoleId].defaultUser,
        createdAt: nowISO(),
        updatedAt: nowISO(),
      };
      commit((prev) => ({
        ...prev,
        orders: [created, ...prev.orders],
        auditLogs: [
          makeAudit(prev, 'orders', 'CREATE', created.id, created.orderNo, `Created order ${created.orderNo} (₹${created.grandTotal}).`, created.branchId),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true, data: created };
    },

    updateSalesOrder: (id, patch) => {
      commit((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => (o.id === id ? { ...o, ...patch, updatedAt: nowISO() } : o)),
      }));
      return { ok: true };
    },

    allocateOrderStock: (orderId) => {
      const db = get().db;
      const order = db.orders.find((o) => o.id === orderId);
      if (!order) return { ok: false, error: 'Order not found.' };
      if (order.status !== 'confirmed' && order.status !== 'draft') {
        return { ok: false, error: `Order ${order.orderNo} is already ${order.status}.` };
      }

      const lots = deriveInventoryLots(db.stockMovements, db.catalogue, order.branchId);
      // Verify availability before mutating anything
      for (const item of order.items) {
        const match = lots.find(
          (l) => l.productId === item.productId && l.balePackId === item.balePackId && l.location === item.location
        );
        const avail = match?.availableUnits || 0;
        if (avail < item.quantityUnits) {
          return {
            ok: false,
            error: `Insufficient available stock for ${item.sku} (${item.balePackId} @ ${item.location}). Available: ${avail}, Requested: ${item.quantityUnits}.`,
          };
        }
      }

      const newMovements: StockMovement[] = order.items.map((item, idx) => ({
        id: createId('SM'),
        refNo: `MV-${String(db.stockMovements.length + idx + 1).padStart(3, '0')}`,
        branchId: order.branchId,
        productId: item.productId,
        lotCode: item.lotCode,
        balePackId: item.balePackId,
        location: item.location,
        movementType: 'order_reserve',
        quantityUnits: -item.quantityUnits,
        reservedDelta: item.quantityUnits,
        referenceEntityId: order.id,
        referenceLabel: order.orderNo,
        note: `Allocated to order ${order.orderNo}`,
        createdBy: ROLE_META[db.activeRoleId].defaultUser,
        createdAt: nowISO(),
      }));

      commit((prev) => ({
        ...prev,
        stockMovements: [...newMovements, ...prev.stockMovements],
        orders: prev.orders.map((o) => (o.id === orderId ? { ...o, status: 'allocated', updatedAt: nowISO() } : o)),
        auditLogs: [
          makeAudit(prev, 'orders', 'ALLOCATE', order.id, order.orderNo, `Reserved stock for order ${order.orderNo}.`, order.branchId),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true };
    },

    dispatchOrder: (orderId, dispatchNote) => {
      const db = get().db;
      const order = db.orders.find((o) => o.id === orderId);
      if (!order) return { ok: false, error: 'Order not found.' };
      if (order.status !== 'allocated') {
        return { ok: false, error: 'Allocate stock before dispatching an order.' };
      }

      const newMovements: StockMovement[] = order.items.map((item, idx) => ({
        id: createId('SM'),
        refNo: `MV-${String(db.stockMovements.length + idx + 1).padStart(3, '0')}`,
        branchId: order.branchId,
        productId: item.productId,
        lotCode: item.lotCode,
        balePackId: item.balePackId,
        location: item.location,
        movementType: 'dispatch',
        quantityUnits: 0,
        reservedDelta: -item.quantityUnits,
        referenceEntityId: order.id,
        referenceLabel: order.orderNo,
        note: dispatchNote || `Dispatched order ${order.orderNo}`,
        createdBy: ROLE_META[db.activeRoleId].defaultUser,
        createdAt: nowISO(),
      }));

      commit((prev) => ({
        ...prev,
        stockMovements: [...newMovements, ...prev.stockMovements],
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? { ...o, status: 'dispatched', dispatchedAt: todayISO(), dispatchNote, updatedAt: nowISO() }
            : o
        ),
        auditLogs: [
          makeAudit(prev, 'orders', 'DISPATCH', order.id, order.orderNo, `Dispatched order ${order.orderNo}.`, order.branchId),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true };
    },

    deliverOrder: (orderId) => {
      const db = get().db;
      const order = db.orders.find((o) => o.id === orderId);
      if (!order || order.status !== 'dispatched') {
        return { ok: false, error: 'Only dispatched orders can be marked delivered.' };
      }
      commit((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => (o.id === orderId ? { ...o, status: 'delivered', updatedAt: nowISO() } : o)),
        auditLogs: [
          makeAudit(prev, 'orders', 'DELIVER', order.id, order.orderNo, `Marked order ${order.orderNo} delivered.`, order.branchId),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true };
    },

    recordOrderReturn: (orderId, reason) => {
      const db = get().db;
      const order = db.orders.find((o) => o.id === orderId);
      if (!order || (order.status !== 'dispatched' && order.status !== 'delivered')) {
        return { ok: false, error: 'Only dispatched or delivered orders can log returns.' };
      }
      const newMovements: StockMovement[] = order.items.map((item, idx) => ({
        id: createId('SM'),
        refNo: `MV-${String(db.stockMovements.length + idx + 1).padStart(3, '0')}`,
        branchId: order.branchId,
        productId: item.productId,
        lotCode: item.lotCode,
        balePackId: item.balePackId,
        location: item.location,
        movementType: 'return_in',
        quantityUnits: item.quantityUnits,
        reservedDelta: 0,
        referenceEntityId: order.id,
        referenceLabel: order.orderNo,
        note: `Return recorded: ${reason}`,
        createdBy: ROLE_META[db.activeRoleId].defaultUser,
        createdAt: nowISO(),
      }));
      commit((prev) => ({
        ...prev,
        stockMovements: [...newMovements, ...prev.stockMovements],
        orders: prev.orders.map((o) =>
          o.id === orderId ? { ...o, status: 'returned', returnNote: reason, updatedAt: nowISO() } : o
        ),
        auditLogs: [
          makeAudit(prev, 'orders', 'RETURN', order.id, order.orderNo, `Recorded return for ${order.orderNo}: ${reason}`, order.branchId),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true };
    },

    cancelOrder: (orderId, reason) => {
      const db = get().db;
      const order = db.orders.find((o) => o.id === orderId);
      if (!order) return { ok: false, error: 'Order not found.' };
      if (order.status === 'dispatched' || order.status === 'delivered') {
        return { ok: false, error: 'Dispatched orders cannot be cancelled; record a return instead.' };
      }
      const releaseMovements: StockMovement[] =
        order.status === 'allocated'
          ? order.items.map((item, idx) => ({
              id: createId('SM'),
              refNo: `MV-${String(db.stockMovements.length + idx + 1).padStart(3, '0')}`,
              branchId: order.branchId,
              productId: item.productId,
              lotCode: item.lotCode,
              balePackId: item.balePackId,
              location: item.location,
              movementType: 'order_release_reserve',
              quantityUnits: item.quantityUnits,
              reservedDelta: -item.quantityUnits,
              referenceEntityId: order.id,
              referenceLabel: order.orderNo,
              note: `Released reservation (cancelled): ${reason}`,
              createdBy: ROLE_META[db.activeRoleId].defaultUser,
              createdAt: nowISO(),
            }))
          : [];
      commit((prev) => ({
        ...prev,
        stockMovements: [...releaseMovements, ...prev.stockMovements],
        orders: prev.orders.map((o) =>
          o.id === orderId ? { ...o, status: 'cancelled', notes: `${o.notes ? o.notes + ' | ' : ''}Cancelled: ${reason}`, updatedAt: nowISO() } : o
        ),
        auditLogs: [
          makeAudit(prev, 'orders', 'CANCEL', order.id, order.orderNo, `Cancelled order ${order.orderNo}: ${reason}`, order.branchId),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true };
    },

    // 06 Sales Invoices & Payments
    createInvoiceFromOrder: (orderId, depositAmount = 0) => {
      const db = get().db;
      const order = db.orders.find((o) => o.id === orderId);
      if (!order) return { ok: false, error: 'Order not found.' };
      if (order.status === 'cancelled' || order.status === 'draft') {
        return { ok: false, error: 'Cannot invoice a draft or cancelled order.' };
      }
      if (db.invoices.some((inv) => inv.orderId === orderId && inv.status !== 'void' && inv.status !== 'reversed' && inv.status !== 'archived')) {
        return { ok: false, error: `An active invoice already exists for order ${order.orderNo}.` };
      }

      const branch = db.branches.find((b) => b.id === order.branchId);
      const refNo = seqRef(db.settings.invoicePrefix, db.invoices.length);
      const invoiceNo = `CW/26-27/${String(db.invoices.length + 1).padStart(3, '0')}`;
      const invoiceDate = todayISO();
      const dueDateObj = new Date();
      dueDateObj.setDate(dueDateObj.getDate() + 15);
      const dueDate = dueDateObj.toISOString().slice(0, 10);

      // Estimate allocated batch expenses from matching QA / batches if available
      let expensesAllocated = 0;
      for (const item of order.items) {
        const qa = db.qualityRecords.find((q) => q.balePackId === item.balePackId);
        const batch = qa ? db.batches.find((b) => b.id === qa.batchId) : undefined;
        if (batch && qa && qa.quantityUnits > 0) {
          const share = Math.min(1, item.quantityUnits / qa.quantityUnits);
          expensesAllocated += round2(batch.batchExpenses * share);
        }
      }

      const safeDeposit = Math.min(order.grandTotal, Math.max(0, depositAmount));
      const dueAmount = round2(order.grandTotal - safeDeposit);
      const created: SalesInvoice = {
        id: createId('INV'),
        refNo,
        invoiceNo,
        branchId: order.branchId,
        orderId: order.id,
        buyerId: order.buyerId,
        invoiceDate,
        dueDate,
        items: structuredClone(order.items),
        subtotal: order.subtotal,
        taxTotal: order.taxTotal,
        extraCharges: order.extraCharges,
        grandTotal: order.grandTotal,
        paidAmount: 0,
        dueAmount,
        depositAmount: safeDeposit,
        batchExpensesAllocated: round2(expensesAllocated),
        estimatedMargin: round2(order.subtotal - expensesAllocated),
        gstLabel: db.settings.defaultGstLabel,
        gstinDemo: branch?.gstinDemo || db.settings.gstinDemo,
        payments: [],
        status: dueAmount <= 0 ? 'paid' : 'posted',
        isDemoDocument: true,
        createdAt: nowISO(),
        updatedAt: nowISO(),
      };

      commit((prev) => ({
        ...prev,
        invoices: [created, ...prev.invoices],
        auditLogs: [
          makeAudit(prev, 'sales', 'POST_INVOICE', created.id, created.invoiceNo, `Posted demo invoice ${created.invoiceNo} for order ${order.orderNo}.`, created.branchId),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true, data: created };
    },

    recordInvoicePayment: (invoiceId, payment) => {
      const db = get().db;
      const inv = db.invoices.find((i) => i.id === invoiceId);
      if (!inv) return { ok: false, error: 'Invoice not found.' };
      if (inv.status === 'void' || inv.status === 'reversed' || inv.status === 'archived') {
        return { ok: false, error: `Cannot record payment against ${inv.status} invoice.` };
      }
      if (payment.amount <= 0) return { ok: false, error: 'Payment amount must be > 0.' };
      if (payment.amount > inv.dueAmount + 0.01) {
        return { ok: false, error: `Payment exceeds balance due (₹${inv.dueAmount}).` };
      }
      const entry: PaymentEntry = {
        ...payment,
        id: createId('PAY'),
        refNo: `RCPT-${String(inv.payments.length + 1).padStart(3, '0')}`,
        recordedBy: ROLE_META[db.activeRoleId].defaultUser,
      };
      const updatedPayments = [...inv.payments, entry];
      const balances = calculateInvoiceBalances({ ...inv, payments: updatedPayments });
      const nextStatus: InvoiceStatus = balances.dueAmount <= 0.01 ? 'paid' : 'partial';

      commit((prev) => ({
        ...prev,
        invoices: prev.invoices.map((i) =>
          i.id === invoiceId
            ? { ...i, payments: updatedPayments, paidAmount: balances.paidAmount, dueAmount: balances.dueAmount, status: nextStatus, updatedAt: nowISO() }
            : i
        ),
        auditLogs: [
          makeAudit(prev, 'sales', 'PAYMENT', inv.id, inv.invoiceNo, `Recorded ₹${payment.amount} (${payment.mode}) against ${inv.invoiceNo}.`, inv.branchId),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true };
    },

    reverseInvoice: (invoiceId, reason) => {
      const db = get().db;
      const inv = db.invoices.find((i) => i.id === invoiceId);
      if (!inv) return { ok: false, error: 'Invoice not found.' };
      if (!reason.trim()) return { ok: false, error: 'Reversal reason is required.' };
      commit((prev) => ({
        ...prev,
        invoices: prev.invoices.map((i) =>
          i.id === invoiceId ? { ...i, status: 'reversed', reversalReason: reason, updatedAt: nowISO() } : i
        ),
        auditLogs: [
          makeAudit(prev, 'sales', 'REVERSE_INVOICE', inv.id, inv.invoiceNo, `Reversed demo invoice ${inv.invoiceNo}. Reason: ${reason}`, inv.branchId),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true };
    },

    // Communications
    addCommunicationDraft: (draft) => {
      const db = get().db;
      const created: CommunicationDraft = {
        ...draft,
        id: createId('COM'),
        refNo: seqRef('MSG', db.communications.length),
        createdAt: nowISO(),
        updatedAt: nowISO(),
      };
      commit((prev) => ({
        ...prev,
        communications: [created, ...prev.communications],
        auditLogs: [
          makeAudit(prev, 'communications', 'CREATE_DRAFT', created.id, created.refNo, `Created ${created.channel} draft for ${created.recipientAlias}.`, created.branchId),
          ...prev.auditLogs.slice(0, 199),
        ],
      }));
      return { ok: true, data: created };
    },

    updateCommunicationDraft: (id, patch) => {
      commit((prev) => ({
        ...prev,
        communications: prev.communications.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: nowISO() } : c)),
      }));
      return { ok: true };
    },

    restoreFromBackupJson: (rawJson) => {
      const result = localStorageAdapter.validateBackupJson(rawJson);
      if (!result.ok) {
        return { ok: false, error: result.error };
      }
      localStorageAdapter.save(result.data);
      set({ db: result.data });
      get().pushToast('Backup restored successfully', 'success', 'All relationships verified.');
      return { ok: true };
    },

    resetDemoData: () => {
      const fresh = createSeedDatabase();
      localStorageAdapter.save(fresh);
      set({ db: fresh });
      get().pushToast('Demo data reset', 'info', 'Initial realistic dataset restored.');
    },
  };
});
