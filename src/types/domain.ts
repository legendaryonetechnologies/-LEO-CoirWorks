export type DemoRoleId =
  | 'super_admin'
  | 'business_admin'
  | 'coir_unit_owner'
  | 'procurement_clerk'
  | 'production_supervisor'
  | 'quality_recorder'
  | 'warehouse_clerk'
  | 'employee';

export type PermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'approve'
  | 'review'
  | 'archive'
  | 'export'
  | 'configure';

export type ModuleKey =
  | 'dashboard'
  | 'raw_materials'
  | 'catalogue'
  | 'production'
  | 'quality'
  | 'orders'
  | 'sales'
  | 'reports'
  | 'assistant'
  | 'communications'
  | 'settings';

export interface Branch {
  id: string;
  code: string;
  name: string;
  location: string;
  managerName: string;
  phonePlaceholder: string;
  gstinDemo: string;
  address: string;
  workingHours: string;
  isActive: boolean;
  createdAt: string;
}

export interface StaffMember {
  id: string;
  code: string;
  name: string;
  roleId: DemoRoleId;
  branchId: string;
  designation: string;
  shift: string;
  isActive: boolean;
}

export interface Supplier {
  id: string;
  code: string;
  name: string;
  village: string;
  contactAlias: string;
  phonePlaceholder: string;
  branchId: string;
  materialFocus: 'Green Husk' | 'Brown Husk' | 'Mixed Husk' | 'Unbaled Fibre';
  openingBalance: number;
  creditTermsDays: number;
  isActive: boolean;
  createdAt: string;
}

export interface Buyer {
  id: string;
  code: string;
  name: string;
  city: string;
  contactAlias: string;
  phonePlaceholder: string;
  gstinDemo: string;
  branchId: string;
  buyerType: 'Dealer' | 'Horticulture' | 'Export House' | 'Mat Weaver' | 'Retail';
  creditLimit: number;
  isActive: boolean;
  createdAt: string;
}

export type MaterialGrade = 'Grade A' | 'Grade B' | 'Grade C' | 'Mixed';
export type RawReceiptStatus = 'draft' | 'received' | 'verified' | 'in_production' | 'exhausted' | 'hold' | 'archived';

export interface RawMaterialReceipt {
  id: string;
  refNo: string;
  slipNo: string;
  branchId: string;
  supplierId: string;
  materialLabel: string; // Coconut husk / fibre label
  lotCode: string;
  arrivalDate: string;
  grossWeightKg: number;
  tareWeightKg: number;
  netWeightKg: number; // derived/verified: gross - tare
  consumedWeightKg: number; // tracked from production batches
  grade: MaterialGrade;
  ratePerKg: number;
  totalCost: number; // netWeightKg * ratePerKg
  paidAmount: number;
  vehicleLabel: string;
  moistureNote?: string;
  status: RawReceiptStatus;
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type ProductType = 'Fibre' | 'Pith' | 'Mat' | 'Twisted Yarn' | 'Grow Bag' | 'Rope';
export type ProductUnit = 'kg' | 'bale' | 'block' | 'piece' | 'roll' | 'bundle';
export type CatalogueStatus = 'active' | 'draft' | 'discontinued' | 'archived';

export interface ProductCatalogueItem {
  id: string;
  refNo: string;
  sku: string;
  name: string;
  productType: ProductType;
  grade: MaterialGrade;
  dimensionsOrPackSize: string; // e.g., "30 kg bale" or "5 kg block (30x30x12 cm)"
  packWeightKg: number; // unit conversion factor to kg
  unit: ProductUnit;
  pricePerUnit: number;
  gstRatePercent: number;
  revision: string;
  effectiveDate: string;
  status: CatalogueStatus;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export type BatchStatus =
  | 'planned'
  | 'in_progress'
  | 'awaiting_qa'
  | 'completed'
  | 'hold'
  | 'cancelled'
  | 'archived';

export interface ProductionBatch {
  id: string;
  refNo: string;
  batchCode: string;
  branchId: string;
  inputReceiptId: string; // linked RawMaterialReceipt
  inputLotCode: string;
  targetProductId: string; // linked ProductCatalogueItem
  outputGrade: MaterialGrade;
  machineLabel: string; // fictional asset label only
  recordedInputKg: number;
  recordedOutputKg: number;
  recordedByproductKg: number; // e.g. pith / dust recovered
  lossKg: number; // input - (output + byproduct)
  yieldPercent: number; // (output + byproduct) / input * 100
  shift: 'Morning' | 'Afternoon' | 'Night';
  staffId: string;
  startDate: string;
  endDate?: string;
  batchExpenses: number; // labour/power/handling recorded cost
  status: BatchStatus;
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type QualityStatus =
  | 'pending_review'
  | 'approved'
  | 'hold'
  | 'rework'
  | 'rejected'
  | 'released'
  | 'archived';

export interface QualityPackingRecord {
  id: string;
  refNo: string;
  batchId: string; // linked ProductionBatch
  branchId: string;
  productId: string; // linked ProductCatalogueItem
  balePackId: string; // human-readable bale/pack lot ID
  inspectionDate: string;
  inspectionNote: string;
  acceptedWeightKg: number;
  rejectedWeightKg: number;
  grade: MaterialGrade;
  quantityUnits: number; // packed units (bales/blocks/pieces)
  unit: ProductUnit;
  reviewerId: string; // StaffMember id
  releaseRef: string;
  location: string; // Warehouse bay / zone
  status: QualityStatus;
  reworkReason?: string;
  createdAt: string;
  updatedAt: string;
}

export type StockMovementType =
  | 'pack_release'
  | 'order_reserve'
  | 'order_release_reserve'
  | 'dispatch'
  | 'return_in'
  | 'adjustment';

export interface StockMovement {
  id: string;
  refNo: string;
  branchId: string;
  productId: string;
  lotCode: string;
  balePackId?: string;
  location: string;
  movementType: StockMovementType;
  quantityUnits: number; // positive adds available, negative removes
  reservedDelta: number; // changes reserved count
  referenceEntityId?: string;
  referenceLabel: string;
  note: string;
  createdBy: string;
  createdAt: string;
}

export interface InventoryLot {
  id: string; // composite key branchId__productId__balePackId__location
  branchId: string;
  productId: string;
  sku: string;
  productName: string;
  lotCode: string;
  balePackId: string;
  grade: MaterialGrade;
  location: string;
  unit: ProductUnit;
  availableUnits: number;
  reservedUnits: number;
  dispatchedUnits: number;
  lastUpdated: string;
}

export type OrderStatus =
  | 'draft'
  | 'confirmed'
  | 'allocated'
  | 'dispatched'
  | 'delivered'
  | 'returned'
  | 'cancelled'
  | 'archived';

export interface OrderLineItem {
  id: string;
  productId: string;
  sku: string;
  productName: string;
  lotCode: string;
  balePackId: string;
  location: string;
  quantityUnits: number;
  unit: ProductUnit;
  ratePerUnit: number;
  discountPercent: number;
  taxPercent: number;
  lineSubtotal: number;
  lineTax: number;
  lineTotal: number;
}

export interface SalesOrder {
  id: string;
  refNo: string;
  orderNo: string;
  branchId: string;
  buyerId: string;
  orderDate: string;
  dueDate: string;
  items: OrderLineItem[];
  subtotal: number;
  taxTotal: number;
  extraCharges: number;
  grandTotal: number;
  dispatchNote?: string;
  dispatchedAt?: string;
  returnNote?: string;
  status: OrderStatus;
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type InvoiceStatus = 'draft' | 'posted' | 'partial' | 'paid' | 'void' | 'reversed' | 'archived';

export interface PaymentEntry {
  id: string;
  refNo: string;
  date: string;
  amount: number;
  mode: 'Bank Transfer (Demo)' | 'UPI (Demo)' | 'Cheque (Demo)' | 'Cash (Demo)';
  note?: string;
  recordedBy: string;
}

export interface SalesInvoice {
  id: string;
  refNo: string;
  invoiceNo: string;
  branchId: string;
  orderId: string;
  buyerId: string;
  invoiceDate: string;
  dueDate: string;
  items: OrderLineItem[]; // snapshot from order at posting time
  subtotal: number;
  taxTotal: number;
  extraCharges: number;
  grandTotal: number;
  paidAmount: number;
  dueAmount: number;
  depositAmount: number;
  batchExpensesAllocated: number;
  estimatedMargin: number;
  gstLabel: string;
  gstinDemo: string;
  payments: PaymentEntry[];
  status: InvoiceStatus;
  reversalReason?: string;
  isDemoDocument: true;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: DemoRoleId;
  branchId: string;
  module: ModuleKey;
  action: string;
  entityId: string;
  entityRef: string;
  summary: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  linkTo: string;
  createdAt: string;
  isRead: boolean;
}

export interface CommunicationDraft {
  id: string;
  refNo: string;
  channel: 'WhatsApp Demo' | 'Local Reminder';
  eventType: 'Order Confirmed' | 'Dispatch Update' | 'Invoice Issued' | 'Payment Follow-up' | 'Quality Hold';
  recipientAlias: string;
  relatedRef: string;
  branchId: string;
  message: string;
  status: 'draft' | 'simulated_sent' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  companyName: string;
  productName: string;
  tagline: string;
  officialWebsite: string;
  gstinDemo: string;
  defaultGstRate: number;
  defaultGstLabel: string;
  currency: 'INR';
  dateFormat: 'dd MMM yyyy' | 'dd/MM/yyyy' | 'yyyy-MM-dd';
  theme: 'light' | 'dark';
  printFooterNote: string;
  receiptPrefix: string;
  batchPrefix: string;
  qaPrefix: string;
  orderPrefix: string;
  invoicePrefix: string;
  defaultLocationNames: string[];
  shiftNames: Array<'Morning' | 'Afternoon' | 'Night'>;
  whatsappTemplateOrder: string;
  whatsappTemplateInvoice: string;
  whatsappTemplateDispatch: string;
  workingHours: string;
}

export interface CoirDatabase {
  schemaVersion: number;
  lastSavedAt: string;
  activeBranchId: string; // 'ALL' or branch id
  activeRoleId: DemoRoleId;
  settings: AppSettings;
  branches: Branch[];
  staff: StaffMember[];
  suppliers: Supplier[];
  buyers: Buyer[];
  rawReceipts: RawMaterialReceipt[];
  catalogue: ProductCatalogueItem[];
  batches: ProductionBatch[];
  qualityRecords: QualityPackingRecord[];
  stockMovements: StockMovement[];
  orders: SalesOrder[];
  invoices: SalesInvoice[];
  communications: CommunicationDraft[];
  auditLogs: AuditLogEntry[];
  notifications: NotificationItem[];
}
