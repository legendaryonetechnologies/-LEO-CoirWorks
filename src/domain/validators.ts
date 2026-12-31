import { z } from 'zod';

export const rawReceiptSchema = z
  .object({
    branchId: z.string().min(1, 'Branch is required'),
    supplierId: z.string().min(1, 'Supplier is required'),
    materialLabel: z.string().trim().min(2, 'Material label is required'),
    lotCode: z.string().trim().min(2, 'Lot code is required'),
    arrivalDate: z.string().min(8, 'Arrival date is required'),
    grossWeightKg: z.number().finite().positive('Gross weight must be greater than 0'),
    tareWeightKg: z.number().finite().min(0, 'Tare weight cannot be negative'),
    grade: z.enum(['Grade A', 'Grade B', 'Grade C', 'Mixed']),
    ratePerKg: z.number().finite().min(0, 'Rate cannot be negative'),
    paidAmount: z.number().finite().min(0, 'Paid amount cannot be negative').default(0),
    vehicleLabel: z.string().trim().min(2, 'Vehicle reference is required'),
    slipNo: z.string().trim().min(2, 'Purchase slip no. is required'),
    moistureNote: z.string().optional(),
    notes: z.string().optional(),
  })
  .refine((d) => d.grossWeightKg > d.tareWeightKg, {
    message: 'Gross weight must exceed tare weight to yield positive net weight.',
    path: ['tareWeightKg'],
  });

export const catalogueItemSchema = z.object({
  sku: z.string().trim().min(2, 'SKU is required'),
  name: z.string().trim().min(2, 'Product name is required'),
  productType: z.enum(['Fibre', 'Pith', 'Mat', 'Twisted Yarn', 'Grow Bag', 'Rope']),
  grade: z.enum(['Grade A', 'Grade B', 'Grade C', 'Mixed']),
  dimensionsOrPackSize: z.string().trim().min(2, 'Dimensions or pack size is required'),
  packWeightKg: z.number().finite().positive('Pack weight (kg) must be > 0'),
  unit: z.enum(['kg', 'bale', 'block', 'piece', 'roll', 'bundle']),
  pricePerUnit: z.number().finite().min(0, 'Price must be non-negative'),
  gstRatePercent: z.number().finite().min(0).max(28, 'Tax rate must be between 0% and 28%'),
  revision: z.string().trim().min(1, 'Revision is required'),
  effectiveDate: z.string().min(8, 'Effective date is required'),
  status: z.enum(['active', 'draft', 'discontinued', 'archived']),
  description: z.string().optional(),
});

export const productionBatchSchema = z
  .object({
    branchId: z.string().min(1, 'Branch is required'),
    batchCode: z.string().trim().min(2, 'Batch code is required'),
    inputReceiptId: z.string().min(1, 'Input lot receipt is required'),
    targetProductId: z.string().min(1, 'Target product is required'),
    outputGrade: z.enum(['Grade A', 'Grade B', 'Grade C', 'Mixed']),
    machineLabel: z.string().trim().min(2, 'Machine label is required'),
    recordedInputKg: z.number().finite().positive('Recorded input weight must be > 0'),
    recordedOutputKg: z.number().finite().min(0, 'Output weight cannot be negative'),
    recordedByproductKg: z.number().finite().min(0, 'By-product weight cannot be negative'),
    shift: z.enum(['Morning', 'Afternoon', 'Night']),
    staffId: z.string().min(1, 'Assigned staff is required'),
    startDate: z.string().min(8, 'Start date is required'),
    endDate: z.string().optional(),
    batchExpenses: z.number().finite().min(0, 'Batch expenses cannot be negative'),
    notes: z.string().optional(),
  })
  .refine((d) => d.recordedOutputKg + d.recordedByproductKg <= d.recordedInputKg + 0.01, {
    message: 'Combined output + by-product weight cannot exceed recorded input weight.',
    path: ['recordedOutputKg'],
  })
  .refine((d) => !d.endDate || d.endDate >= d.startDate, {
    message: 'End date cannot precede start date.',
    path: ['endDate'],
  });

export const qualityRecordSchema = z
  .object({
    batchId: z.string().min(1, 'Production batch is required'),
    balePackId: z.string().trim().min(2, 'Bale/Pack ID is required'),
    inspectionDate: z.string().min(8, 'Inspection date is required'),
    inspectionNote: z.string().trim().min(3, 'Inspection note is required'),
    acceptedWeightKg: z.number().finite().min(0, 'Accepted weight cannot be negative'),
    rejectedWeightKg: z.number().finite().min(0, 'Rejected weight cannot be negative'),
    grade: z.enum(['Grade A', 'Grade B', 'Grade C', 'Mixed']),
    quantityUnits: z.number().finite().min(0, 'Packed quantity cannot be negative'),
    reviewerId: z.string().min(1, 'Reviewer is required'),
    releaseRef: z.string().trim().min(2, 'Release reference is required'),
    location: z.string().trim().min(2, 'Warehouse location is required'),
    reworkReason: z.string().optional(),
  })
  .refine((d) => d.acceptedWeightKg + d.rejectedWeightKg > 0, {
    message: 'Enter accepted or rejected weight greater than 0.',
    path: ['acceptedWeightKg'],
  });

export const salesOrderSchema = z
  .object({
    branchId: z.string().min(1, 'Branch is required'),
    buyerId: z.string().min(1, 'Buyer is required'),
    orderDate: z.string().min(8, 'Order date is required'),
    dueDate: z.string().min(8, 'Due date is required'),
    extraCharges: z.number().finite().min(0).default(0),
    notes: z.string().optional(),
    items: z
      .array(
        z.object({
          productId: z.string().min(1),
          sku: z.string().min(1),
          productName: z.string().min(1),
          lotCode: z.string().min(1),
          balePackId: z.string().min(1),
          location: z.string().min(1),
          quantityUnits: z.number().finite().positive('Quantity must be > 0'),
          unit: z.enum(['kg', 'bale', 'block', 'piece', 'roll', 'bundle']),
          ratePerUnit: z.number().finite().min(0),
          discountPercent: z.number().finite().min(0).max(100),
          taxPercent: z.number().finite().min(0).max(28),
        })
      )
      .min(1, 'Add at least one order line item.'),
  })
  .refine((d) => d.dueDate >= d.orderDate, {
    message: 'Due date cannot be earlier than order date.',
    path: ['dueDate'],
  });

export const coirBackupSchema = z.object({
  schemaVersion: z.number().int().positive(),
  lastSavedAt: z.string(),
  activeBranchId: z.string(),
  activeRoleId: z.string(),
  settings: z.record(z.any()),
  branches: z.array(z.object({ id: z.string() }).passthrough()).min(1),
  staff: z.array(z.object({ id: z.string() }).passthrough()),
  suppliers: z.array(z.object({ id: z.string() }).passthrough()),
  buyers: z.array(z.object({ id: z.string() }).passthrough()),
  rawReceipts: z.array(z.object({ id: z.string() }).passthrough()),
  catalogue: z.array(z.object({ id: z.string() }).passthrough()),
  batches: z.array(z.object({ id: z.string() }).passthrough()),
  qualityRecords: z.array(z.object({ id: z.string() }).passthrough()),
  stockMovements: z.array(z.object({ id: z.string() }).passthrough()),
  orders: z.array(z.object({ id: z.string() }).passthrough()),
  invoices: z.array(z.object({ id: z.string() }).passthrough()),
  communications: z.array(z.object({ id: z.string() }).passthrough()),
  auditLogs: z.array(z.object({ id: z.string() }).passthrough()),
  notifications: z.array(z.object({ id: z.string() }).passthrough()),
});
