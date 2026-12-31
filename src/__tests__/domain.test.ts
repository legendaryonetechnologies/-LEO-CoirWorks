import { describe, expect, it } from 'vitest';
import {
  calculateBatchMassBalance,
  calculateInvoiceBalances,
  calculateNetWeight,
  calculateOrderLineTotals,
  calculateOrderTotals,
  calculateReceiptCost,
  deriveInventoryLots,
} from '../domain/calculations';
import { hasPermission } from '../domain/permissions';
import { createSeedDatabase } from '../data/seedData';
import { localStorageAdapter } from '../services/localAdapter';

describe('LEO CoirWorks Domain Calculations', () => {
  it('computes weighbridge net weight and receipt cost accurately', () => {
    expect(calculateNetWeight(6850, 2350)).toBe(4500);
    expect(calculateNetWeight(2000, 2500)).toBe(0);
    expect(calculateReceiptCost(4500, 4.5)).toBe(20250);
  });

  it('reconciles production batch mass balance and loss', () => {
    const valid = calculateBatchMassBalance(2400, 1200, 960);
    expect(valid.isValid).toBe(true);
    expect(valid.lossKg).toBe(240);
    expect(valid.yieldPercent).toBe(90);

    const invalid = calculateBatchMassBalance(1000, 800, 300);
    expect(invalid.isValid).toBe(false);
    expect(invalid.lossKg).toBe(-100);
  });

  it('calculates order line totals with discount, tax, and extra charges', () => {
    const line = calculateOrderLineTotals(100, 115, 2, 5);
    expect(line.lineSubtotal).toBe(11270);
    expect(line.lineTax).toBe(563.5);
    expect(line.lineTotal).toBe(11833.5);

    const orderTotals = calculateOrderTotals([line], 850);
    expect(orderTotals.grandTotal).toBe(12683.5);
  });

  it('deducts deposits and payments from invoice balance due', () => {
    const bal = calculateInvoiceBalances({
      grandTotal: 34000,
      depositAmount: 5000,
      payments: [
        { id: '1', refNo: 'R1', date: '2026-12-20', amount: 10000, mode: 'UPI (Demo)', recordedBy: 'Demo' },
      ],
    });
    expect(bal.paidAmount).toBe(10000);
    expect(bal.dueAmount).toBe(19000);
  });

  it('derives accurate inventory availability and reservations from stock movements', () => {
    const seed = createSeedDatabase();
    const lots = deriveInventoryLots(seed.stockMovements, seed.catalogue, 'BR-POL');
    const bp01 = lots.find((l) => l.balePackId === 'BP-POL-01A');
    expect(bp01?.availableUnits).toBe(15); // 40 released - 25 dispatched
    expect(bp01?.reservedUnits).toBe(0);

    const bp03 = lots.find((l) => l.balePackId === 'BP-POL-03A');
    expect(bp03?.availableUnits).toBe(22); // 40 released - 18 reserved
    expect(bp03?.reservedUnits).toBe(18);
  });
});

describe('Permissions & Backup Integrity', () => {
  it('enforces demo role permissions matrix correctly', () => {
    expect(hasPermission('super_admin', 'settings', 'configure')).toBe(true);
    expect(hasPermission('procurement_clerk', 'raw_materials', 'create')).toBe(true);
    expect(hasPermission('procurement_clerk', 'settings', 'configure')).toBe(false);
    expect(hasPermission('employee', 'orders', 'create')).toBe(false);
    expect(hasPermission('quality_recorder', 'quality', 'approve')).toBe(true);
  });

  it('validates seed backup JSON and rejects corrupted data', () => {
    const seed = createSeedDatabase();
    const good = localStorageAdapter.validateBackupJson(JSON.stringify(seed));
    expect(good.ok).toBe(true);

    const badJson = localStorageAdapter.validateBackupJson('{broken');
    expect(badJson.ok).toBe(false);

    const brokenRef = structuredClone(seed);
    brokenRef.batches[0].inputReceiptId = 'NON-EXISTENT-ID';
    const badIntegrity = localStorageAdapter.validateBackupJson(JSON.stringify(brokenRef));
    expect(badIntegrity.ok).toBe(false);
  });
});
