import { SCHEMA_VERSION, STORAGE_KEY } from '../domain/constants';
import { coirBackupSchema } from '../domain/validators';
import { CoirDatabase } from '../types/domain';
import { CoirRepositoryAdapter } from './repository';

function checkRelationshipIntegrity(db: CoirDatabase): string | null {
  const branchIds = new Set(db.branches.map((b) => b.id));
  const supplierIds = new Set(db.suppliers.map((s) => s.id));
  const buyerIds = new Set(db.buyers.map((b) => b.id));
  const receiptIds = new Set(db.rawReceipts.map((r) => r.id));
  const productIds = new Set(db.catalogue.map((c) => c.id));
  const batchIds = new Set(db.batches.map((b) => b.id));
  const orderIds = new Set(db.orders.map((o) => o.id));

  for (const r of db.rawReceipts) {
    if (!branchIds.has(r.branchId)) return `Receipt ${r.refNo} references unknown branch ${r.branchId}.`;
    if (!supplierIds.has(r.supplierId)) return `Receipt ${r.refNo} references unknown supplier ${r.supplierId}.`;
  }
  for (const b of db.batches) {
    if (!branchIds.has(b.branchId)) return `Batch ${b.batchCode} references unknown branch ${b.branchId}.`;
    if (!receiptIds.has(b.inputReceiptId)) return `Batch ${b.batchCode} references unknown input receipt ${b.inputReceiptId}.`;
    if (!productIds.has(b.targetProductId)) return `Batch ${b.batchCode} references unknown target product ${b.targetProductId}.`;
  }
  for (const q of db.qualityRecords) {
    if (!batchIds.has(q.batchId)) return `QA record ${q.refNo} references unknown batch ${q.batchId}.`;
    if (!productIds.has(q.productId)) return `QA record ${q.refNo} references unknown product ${q.productId}.`;
  }
  for (const o of db.orders) {
    if (!branchIds.has(o.branchId)) return `Order ${o.orderNo} references unknown branch ${o.branchId}.`;
    if (!buyerIds.has(o.buyerId)) return `Order ${o.orderNo} references unknown buyer ${o.buyerId}.`;
  }
  for (const inv of db.invoices) {
    if (!orderIds.has(inv.orderId)) return `Invoice ${inv.invoiceNo} references unknown order ${inv.orderId}.`;
    if (!buyerIds.has(inv.buyerId)) return `Invoice ${inv.invoiceNo} references unknown buyer ${inv.buyerId}.`;
  }
  return null;
}

export const localStorageAdapter: CoirRepositoryAdapter = {
  mode: 'local-storage-demo',

  load(): CoirDatabase | null {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as CoirDatabase;
      if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
        return null;
      }
      if (!Array.isArray(parsed.branches) || parsed.branches.length === 0) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  },

  save(db: CoirDatabase): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Gracefully ignore storage quota errors in restricted demo browsers
    }
  },

  clear(): void {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  },

  validateBackupJson(rawJson: string): { ok: true; data: CoirDatabase } | { ok: false; error: string } {
    try {
      const parsed = JSON.parse(rawJson);
      const result = coirBackupSchema.safeParse(parsed);
      if (!result.success) {
        const firstIssue = result.error.issues[0];
        return {
          ok: false,
          error: `Schema validation failed at "${firstIssue.path.join('.') || 'root'}": ${firstIssue.message}`,
        };
      }
      const typed = parsed as CoirDatabase;
      const integrityError = checkRelationshipIntegrity(typed);
      if (integrityError) {
        return { ok: false, error: `Relationship integrity error: ${integrityError}` };
      }
      return { ok: true, data: typed };
    } catch (e) {
      return { ok: false, error: `Invalid JSON file: ${e instanceof Error ? e.message : 'parse error'}` };
    }
  },
};
