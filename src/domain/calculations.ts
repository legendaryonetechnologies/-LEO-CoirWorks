import {
  InventoryLot,
  OrderLineItem,
  ProductCatalogueItem,
  RawMaterialReceipt,
  SalesInvoice,
  StockMovement,
  Supplier,
} from '../types/domain';
import { round2, safePercent } from '../lib/utils';

export function calculateNetWeight(grossWeightKg: number, tareWeightKg: number): number {
  return round2(Math.max(0, grossWeightKg - tareWeightKg));
}

export function calculateReceiptCost(netWeightKg: number, ratePerKg: number): number {
  return round2(Math.max(0, netWeightKg) * Math.max(0, ratePerKg));
}

export function calculateBatchMassBalance(
  inputKg: number,
  outputKg: number,
  byproductKg = 0
): { lossKg: number; yieldPercent: number; totalRecoveredKg: number; isValid: boolean } {
  const safeInput = Math.max(0, inputKg);
  const safeOutput = Math.max(0, outputKg);
  const safeByproduct = Math.max(0, byproductKg);
  const totalRecoveredKg = round2(safeOutput + safeByproduct);
  const lossKg = round2(safeInput - totalRecoveredKg);
  const yieldPercent = safePercent(totalRecoveredKg, safeInput);
  return {
    lossKg,
    yieldPercent,
    totalRecoveredKg,
    isValid: totalRecoveredKg <= safeInput + 0.01,
  };
}

export function calculateOrderLineTotals(
  quantityUnits: number,
  ratePerUnit: number,
  discountPercent = 0,
  taxPercent = 0
): { lineSubtotal: number; lineTax: number; lineTotal: number } {
  const gross = Math.max(0, quantityUnits) * Math.max(0, ratePerUnit);
  const discount = gross * (Math.min(100, Math.max(0, discountPercent)) / 100);
  const lineSubtotal = round2(gross - discount);
  const lineTax = round2(lineSubtotal * (Math.max(0, taxPercent) / 100));
  const lineTotal = round2(lineSubtotal + lineTax);
  return { lineSubtotal, lineTax, lineTotal };
}

export function calculateOrderTotals(
  items: Pick<OrderLineItem, 'lineSubtotal' | 'lineTax'>[],
  extraCharges = 0
): { subtotal: number; taxTotal: number; grandTotal: number } {
  const subtotal = round2(items.reduce((sum, i) => sum + i.lineSubtotal, 0));
  const taxTotal = round2(items.reduce((sum, i) => sum + i.lineTax, 0));
  const grandTotal = round2(subtotal + taxTotal + Math.max(0, extraCharges));
  return { subtotal, taxTotal, grandTotal };
}

export function calculateSupplierBalance(
  supplier: Supplier,
  receipts: RawMaterialReceipt[]
): { totalPurchases: number; totalPaid: number; balanceDue: number } {
  const active = receipts.filter(
    (r) => r.supplierId === supplier.id && r.status !== 'archived' && r.status !== 'draft'
  );
  const totalPurchases = round2(active.reduce((sum, r) => sum + r.totalCost, 0));
  const totalPaid = round2(active.reduce((sum, r) => sum + r.paidAmount, 0));
  const balanceDue = round2(supplier.openingBalance + totalPurchases - totalPaid);
  return { totalPurchases, totalPaid, balanceDue };
}

export function calculateInvoiceBalances(invoice: Pick<SalesInvoice, 'grandTotal' | 'payments' | 'depositAmount'>): {
  paidAmount: number;
  dueAmount: number;
} {
  const paidAmount = round2(invoice.payments.reduce((sum, p) => sum + p.amount, 0));
  const dueAmount = round2(Math.max(0, invoice.grandTotal - paidAmount - (invoice.depositAmount || 0)));
  return { paidAmount, dueAmount };
}

export function deriveInventoryLots(
  movements: StockMovement[],
  catalogue: ProductCatalogueItem[],
  branchFilter = 'ALL'
): InventoryLot[] {
  const catMap = new Map(catalogue.map((c) => [c.id, c]));
  const lotMap = new Map<string, InventoryLot>();

  for (const m of movements) {
    if (branchFilter !== 'ALL' && m.branchId !== branchFilter) continue;
    const packKey = m.balePackId || m.lotCode || 'UNASSIGNED';
    const key = `${m.branchId}__${m.productId}__${packKey}__${m.location}`;
    const prod = catMap.get(m.productId);
    const existing = lotMap.get(key) || {
      id: key,
      branchId: m.branchId,
      productId: m.productId,
      sku: prod?.sku || 'UNKNOWN',
      productName: prod?.name || 'Unknown Product',
      lotCode: m.lotCode,
      balePackId: packKey,
      grade: prod?.grade || 'Mixed',
      location: m.location,
      unit: prod?.unit || 'kg',
      availableUnits: 0,
      reservedUnits: 0,
      dispatchedUnits: 0,
      lastUpdated: m.createdAt,
    };

    existing.availableUnits = round2(existing.availableUnits + m.quantityUnits);
    existing.reservedUnits = round2(Math.max(0, existing.reservedUnits + m.reservedDelta));
    if (m.movementType === 'dispatch') {
      existing.dispatchedUnits = round2(existing.dispatchedUnits + Math.abs(m.quantityUnits + m.reservedDelta > 0 ? 0 : m.reservedDelta || m.quantityUnits));
    }
    if (m.createdAt > existing.lastUpdated) {
      existing.lastUpdated = m.createdAt;
    }
    lotMap.set(key, existing);
  }

  return Array.from(lotMap.values()).sort((a, b) => b.lastUpdated.localeCompare(a.lastUpdated));
}
