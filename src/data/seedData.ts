import { BRANDING, SCHEMA_VERSION } from '../domain/constants';
import {
  AppSettings,
  AuditLogEntry,
  Branch,
  Buyer,
  CoirDatabase,
  CommunicationDraft,
  NotificationItem,
  ProductCatalogueItem,
  ProductionBatch,
  QualityPackingRecord,
  RawMaterialReceipt,
  SalesInvoice,
  SalesOrder,
  StaffMember,
  StockMovement,
  Supplier,
} from '../types/domain';
import { calculateBatchMassBalance, calculateOrderLineTotals, calculateOrderTotals } from '../domain/calculations';

const defaultSettings: AppSettings = {
  companyName: 'LEO CoirWorks Demo Unit',
  productName: BRANDING.productName,
  tagline: BRANDING.tagline,
  officialWebsite: BRANDING.officialWebsite,
  gstinDemo: '33AAACL0000A1Z5',
  defaultGstRate: 5,
  defaultGstLabel: 'GST (Demo)',
  currency: 'INR',
  dateFormat: 'dd MMM yyyy',
  theme: 'light',
  printFooterNote:
    'DEMO DOCUMENT — Generated from synthetic local data by LEO CoirWorks (Powered by Legendary One). Not a statutory tax invoice.',
  receiptPrefix: 'RM',
  batchPrefix: 'PB',
  qaPrefix: 'QA',
  orderPrefix: 'SO',
  invoicePrefix: 'INV',
  defaultLocationNames: [
    'Bay A — Fibre Store',
    'Bay B — Pith Yard',
    'Bay C — Mat Rack',
    'Bay D — Dispatch Dock',
    'Bay E — Hold Quarantine',
  ],
  shiftNames: ['Morning', 'Afternoon', 'Night'],
  whatsappTemplateOrder:
    'Namaskaram {{buyer}}, your demo order {{orderNo}} for {{total}} is confirmed at {{company}}. Estimated dispatch due: {{dueDate}}. (Simulated local draft)',
  whatsappTemplateInvoice:
    'Namaskaram {{buyer}}, demo invoice {{invoiceNo}} dated {{date}} for {{total}} has been generated. Balance due: {{due}}. Thank you — {{company}}. (Simulated local draft)',
  whatsappTemplateDispatch:
    'Namaskaram {{buyer}}, order {{orderNo}} ({{qty}}) has been marked dispatched from {{branch}} on {{date}}. (Simulated local draft)',
  workingHours: 'Mon–Sat, 08:00–18:30 IST',
};

const branches: Branch[] = [
  {
    id: 'BR-POL',
    code: 'POL',
    name: 'Pollachi Main Unit',
    location: 'Pollachi, Tamil Nadu',
    managerName: 'Senthil Murugan',
    phonePlaceholder: '+91 98XXX X1001',
    gstinDemo: '33AAACL0000A1Z5',
    address: '14 Coconut Estate Road, Udumalpet Highway, Pollachi 642001 (Demo)',
    workingHours: 'Mon–Sat, 08:00–18:30',
    isActive: true,
    createdAt: '2026-01-10T08:00:00Z',
  },
  {
    id: 'BR-UDM',
    code: 'UDM',
    name: 'Udumalpet Fibre Annex',
    location: 'Udumalpet, Tamil Nadu',
    managerName: 'Meenakshi Rajendran',
    phonePlaceholder: '+91 98XXX X1002',
    gstinDemo: '33AAACL0000A2Z3',
    address: '88 Mill Compound, Palani Main Road, Udumalpet 642126 (Demo)',
    workingHours: 'Mon–Sat, 08:30–18:00',
    isActive: true,
    createdAt: '2026-02-01T08:00:00Z',
  },
  {
    id: 'BR-KAN',
    code: 'KAN',
    name: 'Kangeyam Packing Yard',
    location: 'Kangeyam, Tamil Nadu',
    managerName: 'Aravind Sundaram',
    phonePlaceholder: '+91 98XXX X1003',
    gstinDemo: '33AAACL0000A3Z1',
    address: '5 Industrial Shed, Vellakovil Bypass, Kangeyam 638701 (Demo)',
    workingHours: 'Mon–Sat, 09:00–17:30',
    isActive: true,
    createdAt: '2026-03-15T08:00:00Z',
  },
];

const staff: StaffMember[] = [
  { id: 'STF-01', code: 'E01', name: 'Aravind Sundaram', roleId: 'super_admin', branchId: 'BR-POL', designation: 'Operations Head', shift: 'Morning', isActive: true },
  { id: 'STF-02', code: 'E02', name: 'Meenakshi Rajendran', roleId: 'business_admin', branchId: 'BR-UDM', designation: 'Branch Manager', shift: 'Morning', isActive: true },
  { id: 'STF-03', code: 'E03', name: 'Senthil Murugan', roleId: 'coir_unit_owner', branchId: 'BR-POL', designation: 'Unit Owner', shift: 'Morning', isActive: true },
  { id: 'STF-04', code: 'E04', name: 'Karthik Palanisamy', roleId: 'procurement_clerk', branchId: 'BR-POL', designation: 'Procurement Clerk', shift: 'Morning', isActive: true },
  { id: 'STF-05', code: 'E05', name: 'Vijayakumar N.', roleId: 'production_supervisor', branchId: 'BR-POL', designation: 'Production Supervisor', shift: 'Morning', isActive: true },
  { id: 'STF-06', code: 'E06', name: 'Deepika Selvam', roleId: 'quality_recorder', branchId: 'BR-POL', designation: 'Quality Recorder', shift: 'Afternoon', isActive: true },
  { id: 'STF-07', code: 'E07', name: 'Prabhu Loganathan', roleId: 'warehouse_clerk', branchId: 'BR-KAN', designation: 'Warehouse Clerk', shift: 'Afternoon', isActive: true },
  { id: 'STF-08', code: 'E08', name: 'Murugesan K.', roleId: 'production_supervisor', branchId: 'BR-UDM', designation: 'Line Supervisor', shift: 'Night', isActive: true },
];

const suppliers: Supplier[] = [
  { id: 'SUP-01', code: 'SP-001', name: 'Anamalai Agro Husk Traders', village: 'Anamalai', contactAlias: 'Natarajan K.', phonePlaceholder: '+91 94XXX X2101', branchId: 'BR-POL', materialFocus: 'Brown Husk', openingBalance: 14500, creditTermsDays: 15, isActive: true, createdAt: '2026-04-01T09:00:00Z' },
  { id: 'SUP-02', code: 'SP-002', name: 'Kovai Coconut Grove Co-op', village: 'Kinathukadavu', contactAlias: 'Saravanan M.', phonePlaceholder: '+91 94XXX X2102', branchId: 'BR-POL', materialFocus: 'Green Husk', openingBalance: 0, creditTermsDays: 10, isActive: true, createdAt: '2026-04-05T09:00:00Z' },
  { id: 'SUP-03', code: 'SP-003', name: 'Palani Hills Husk Supply', village: 'Palani', contactAlias: 'Subramanian R.', phonePlaceholder: '+91 94XXX X2103', branchId: 'BR-UDM', materialFocus: 'Mixed Husk', openingBalance: 8200, creditTermsDays: 21, isActive: true, createdAt: '2026-04-12T09:00:00Z' },
  { id: 'SUP-04', code: 'SP-004', name: 'Valparai Foothill Farms', village: 'Sethumadai', contactAlias: 'Lakshmi P.', phonePlaceholder: '+91 94XXX X2104', branchId: 'BR-POL', materialFocus: 'Brown Husk', openingBalance: 0, creditTermsDays: 14, isActive: true, createdAt: '2026-04-18T09:00:00Z' },
  { id: 'SUP-05', code: 'SP-005', name: 'Dharapuram Fibre Growers', village: 'Dharapuram', contactAlias: 'Balasubramanian T.', phonePlaceholder: '+91 94XXX X2105', branchId: 'BR-KAN', materialFocus: 'Unbaled Fibre', openingBalance: 22000, creditTermsDays: 30, isActive: true, createdAt: '2026-05-02T09:00:00Z' },
  { id: 'SUP-06', code: 'SP-006', name: 'Vellakovil Palm & Husk', village: 'Vellakovil', contactAlias: 'Chitra V.', phonePlaceholder: '+91 94XXX X2106', branchId: 'BR-UDM', materialFocus: 'Green Husk', openingBalance: 5000, creditTermsDays: 15, isActive: true, createdAt: '2026-05-10T09:00:00Z' },
  { id: 'SUP-07', code: 'SP-007', name: 'Theni Green Shell Depot', village: 'Periyakulam', contactAlias: 'Ganesan S.', phonePlaceholder: '+91 94XXX X2107', branchId: 'BR-UDM', materialFocus: 'Brown Husk', openingBalance: 0, creditTermsDays: 15, isActive: true, createdAt: '2026-06-01T09:00:00Z' },
  { id: 'SUP-08', code: 'SP-008', name: 'Negamam Husk Collective', village: 'Negamam', contactAlias: 'Ponnusamy D.', phonePlaceholder: '+91 94XXX X2108', branchId: 'BR-POL', materialFocus: 'Mixed Husk', openingBalance: 3500, creditTermsDays: 7, isActive: true, createdAt: '2026-06-14T09:00:00Z' },
];

const buyers: Buyer[] = [
  { id: 'BUY-01', code: 'BY-001', name: 'Kaveri Horticulture Exports', city: 'Coimbatore', contactAlias: 'Anitha Krishnan', phonePlaceholder: '+91 98XXX X3101', gstinDemo: '33BBBCK1111B1Z2', branchId: 'BR-POL', buyerType: 'Export House', creditLimit: 500000, isActive: true, createdAt: '2026-04-02T10:00:00Z' },
  { id: 'BUY-02', code: 'BY-002', name: 'Nilgiri Grow Substrates', city: 'Mettupalayam', contactAlias: 'Rajeshwari V.', phonePlaceholder: '+91 98XXX X3102', gstinDemo: '33BBBCN2222B1Z4', branchId: 'BR-POL', buyerType: 'Horticulture', creditLimit: 350000, isActive: true, createdAt: '2026-04-10T10:00:00Z' },
  { id: 'BUY-03', code: 'BY-003', name: 'Alleppey Looms & Mats (Demo)', city: 'Alappuzha', contactAlias: 'Thomas Mathew', phonePlaceholder: '+91 98XXX X3103', gstinDemo: '32BBBCA3333B1Z1', branchId: 'BR-KAN', buyerType: 'Mat Weaver', creditLimit: 400000, isActive: true, createdAt: '2026-04-19T10:00:00Z' },
  { id: 'BUY-04', code: 'BY-004', name: 'Madurai Nursery Supplies', city: 'Madurai', contactAlias: 'Velmurugan P.', phonePlaceholder: '+91 98XXX X3104', gstinDemo: '33BBBCM4444B1Z6', branchId: 'BR-UDM', buyerType: 'Dealer', creditLimit: 200000, isActive: true, createdAt: '2026-05-05T10:00:00Z' },
  { id: 'BUY-05', code: 'BY-005', name: 'Salem Eco Decor Traders', city: 'Salem', contactAlias: 'Kavitha R.', phonePlaceholder: '+91 98XXX X3105', gstinDemo: '33BBBCS5555B1Z8', branchId: 'BR-KAN', buyerType: 'Retail', creditLimit: 180000, isActive: true, createdAt: '2026-05-20T10:00:00Z' },
  { id: 'BUY-06', code: 'BY-006', name: 'Tirupur Rope & Packaging', city: 'Tirupur', contactAlias: 'Suresh Kumar', phonePlaceholder: '+91 98XXX X3106', gstinDemo: '33BBBCT6666B1Z0', branchId: 'BR-UDM', buyerType: 'Dealer', creditLimit: 250000, isActive: true, createdAt: '2026-06-02T10:00:00Z' },
  { id: 'BUY-07', code: 'BY-007', name: 'Hosur Greenhouse Farms', city: 'Hosur', contactAlias: 'Prakash Rao', phonePlaceholder: '+91 98XXX X3107', gstinDemo: '33BBBCH7777B1Z9', branchId: 'BR-POL', buyerType: 'Horticulture', creditLimit: 600000, isActive: true, createdAt: '2026-06-15T10:00:00Z' },
  { id: 'BUY-08', code: 'BY-008', name: 'Erode Agro Mart', city: 'Erode', contactAlias: 'Dinesh Babu', phonePlaceholder: '+91 98XXX X3108', gstinDemo: '33BBBCE8888B1Z7', branchId: 'BR-KAN', buyerType: 'Dealer', creditLimit: 150000, isActive: true, createdAt: '2026-07-01T10:00:00Z' },
];

const catalogue: ProductCatalogueItem[] = [
  { id: 'PRD-01', refNo: 'CAT-001', sku: 'CW-FBR-BR-30', name: 'Brown Coir Fibre Bale (30 kg)', productType: 'Fibre', grade: 'Grade A', dimensionsOrPackSize: '30 kg compressed bale', packWeightKg: 30, unit: 'bale', pricePerUnit: 840, gstRatePercent: 5, revision: 'Rev 2.1', effectiveDate: '2026-06-01', status: 'active', description: 'Standard baled brown fibre lot reference for mattress & rope buyers.', createdAt: '2026-04-01T08:00:00Z', updatedAt: '2026-06-01T08:00:00Z' },
  { id: 'PRD-02', refNo: 'CAT-002', sku: 'CW-FBR-WH-25', name: 'White Coir Fibre Bale (25 kg)', productType: 'Fibre', grade: 'Grade A', dimensionsOrPackSize: '25 kg compressed bale', packWeightKg: 25, unit: 'bale', pricePerUnit: 975, gstRatePercent: 5, revision: 'Rev 1.4', effectiveDate: '2026-06-01', status: 'active', description: 'Bright colour sorted fibre pack reference.', createdAt: '2026-04-02T08:00:00Z', updatedAt: '2026-06-01T08:00:00Z' },
  { id: 'PRD-03', refNo: 'CAT-003', sku: 'CW-PTH-5KG', name: 'Washed Coir Pith Block (5 kg)', productType: 'Pith', grade: 'Grade A', dimensionsOrPackSize: '30×30×12 cm (5 kg block)', packWeightKg: 5, unit: 'block', pricePerUnit: 115, gstRatePercent: 5, revision: 'Rev 3.0', effectiveDate: '2026-07-01', status: 'active', description: 'Standard horticulture substrate block administrative specification.', createdAt: '2026-04-03T08:00:00Z', updatedAt: '2026-07-01T08:00:00Z' },
  { id: 'PRD-04', refNo: 'CAT-004', sku: 'CW-PTH-BG25', name: 'Loose Coir Pith Bag (25 kg)', productType: 'Pith', grade: 'Grade B', dimensionsOrPackSize: '25 kg woven sack', packWeightKg: 25, unit: 'bundle', pricePerUnit: 290, gstRatePercent: 5, revision: 'Rev 1.2', effectiveDate: '2026-05-15', status: 'active', description: 'Bulk pith bag for local nursery dealers.', createdAt: '2026-04-05T08:00:00Z', updatedAt: '2026-05-15T08:00:00Z' },
  { id: 'PRD-05', refNo: 'CAT-005', sku: 'CW-MAT-4575', name: 'Natural Coir Door Mat (45×75)', productType: 'Mat', grade: 'Grade A', dimensionsOrPackSize: '45×75 cm, 18 mm thick', packWeightKg: 2.2, unit: 'piece', pricePerUnit: 265, gstRatePercent: 12, revision: 'Rev 1.0', effectiveDate: '2026-05-01', status: 'active', description: 'Finished woven door mat SKU.', createdAt: '2026-04-10T08:00:00Z', updatedAt: '2026-05-01T08:00:00Z' },
  { id: 'PRD-06', refNo: 'CAT-006', sku: 'CW-MAT-6090', name: 'Heavy Coir Floor Mat (60×90)', productType: 'Mat', grade: 'Grade B', dimensionsOrPackSize: '60×90 cm, 22 mm thick', packWeightKg: 3.4, unit: 'piece', pricePerUnit: 390, gstRatePercent: 12, revision: 'Rev 1.1', effectiveDate: '2026-06-10', status: 'active', description: 'Commercial entry mat SKU.', createdAt: '2026-04-12T08:00:00Z', updatedAt: '2026-06-10T08:00:00Z' },
  { id: 'PRD-07', refNo: 'CAT-007', sku: 'CW-YRN-2PLY', name: '2-Ply Twisted Coir Yarn (10 kg)', productType: 'Twisted Yarn', grade: 'Grade A', dimensionsOrPackSize: '10 kg coil bundle', packWeightKg: 10, unit: 'bundle', pricePerUnit: 560, gstRatePercent: 5, revision: 'Rev 2.0', effectiveDate: '2026-08-01', status: 'active', description: 'Spun yarn coil for loom buyers.', createdAt: '2026-04-15T08:00:00Z', updatedAt: '2026-08-01T08:00:00Z' },
  { id: 'PRD-08', refNo: 'CAT-008', sku: 'CW-GRB-100', name: 'Grow Bag Slab (100×15×12 cm)', productType: 'Grow Bag', grade: 'Grade A', dimensionsOrPackSize: '100×15×12 cm poly-sleeved', packWeightKg: 3.0, unit: 'piece', pricePerUnit: 138, gstRatePercent: 5, revision: 'Rev 1.3', effectiveDate: '2026-09-01', status: 'active', description: 'Greenhouse slab packing format.', createdAt: '2026-04-20T08:00:00Z', updatedAt: '2026-09-01T08:00:00Z' },
  { id: 'PRD-09', refNo: 'CAT-009', sku: 'CW-RPE-12MM', name: 'Coir Utility Rope Roll (50 m)', productType: 'Rope', grade: 'Grade B', dimensionsOrPackSize: '12 mm × 50 m roll', packWeightKg: 6.5, unit: 'roll', pricePerUnit: 340, gstRatePercent: 5, revision: 'Rev 1.0', effectiveDate: '2026-07-10', status: 'active', description: 'Agricultural tie rope pack.', createdAt: '2026-05-01T08:00:00Z', updatedAt: '2026-07-10T08:00:00Z' },
  { id: 'PRD-10', refNo: 'CAT-010', sku: 'CW-FBR-BR-50', name: 'Industrial Brown Fibre Bale (50 kg)', productType: 'Fibre', grade: 'Grade C', dimensionsOrPackSize: '50 kg jumbo bale', packWeightKg: 50, unit: 'bale', pricePerUnit: 1120, gstRatePercent: 5, revision: 'Rev 0.9', effectiveDate: '2026-10-01', status: 'draft', description: 'Draft catalogue variant awaiting final pricing review.', createdAt: '2026-09-15T08:00:00Z', updatedAt: '2026-09-15T08:00:00Z' },
];

const rawReceipts: RawMaterialReceipt[] = [
  { id: 'RM-01', refNo: 'RM-2026-001', slipNo: 'WB-1041', branchId: 'BR-POL', supplierId: 'SUP-01', materialLabel: 'Dry Brown Coconut Husk', lotCode: 'LOT-POL-2401', arrivalDate: '2026-11-12', grossWeightKg: 6850, tareWeightKg: 2350, netWeightKg: 4500, consumedWeightKg: 4200, grade: 'Grade A', ratePerKg: 4.5, totalCost: 20250, paidAmount: 20250, vehicleLabel: 'TN-41-AB-1120', moistureNote: 'Recorded visual check: dry lot', status: 'exhausted', createdBy: 'Karthik Palanisamy', createdAt: '2026-11-12T09:15:00Z', updatedAt: '2026-11-20T14:00:00Z' },
  { id: 'RM-02', refNo: 'RM-2026-002', slipNo: 'WB-1042', branchId: 'BR-POL', supplierId: 'SUP-02', materialLabel: 'Green Coconut Husk (Fresh)', lotCode: 'LOT-POL-2402', arrivalDate: '2026-11-18', grossWeightKg: 8200, tareWeightKg: 2400, netWeightKg: 5800, consumedWeightKg: 3500, grade: 'Grade A', ratePerKg: 4.2, totalCost: 24360, paidAmount: 15000, vehicleLabel: 'TN-37-CD-4412', moistureNote: 'Recorded visual check: fresh husk', status: 'in_production', createdBy: 'Karthik Palanisamy', createdAt: '2026-11-18T10:05:00Z', updatedAt: '2026-12-05T11:30:00Z' },
  { id: 'RM-03', refNo: 'RM-2026-003', slipNo: 'WB-1043', branchId: 'BR-UDM', supplierId: 'SUP-03', materialLabel: 'Mixed Estate Husk Load', lotCode: 'LOT-UDM-2403', arrivalDate: '2026-11-25', grossWeightKg: 7400, tareWeightKg: 2200, netWeightKg: 5200, consumedWeightKg: 2800, grade: 'Grade B', ratePerKg: 3.9, totalCost: 20280, paidAmount: 10000, vehicleLabel: 'TN-78-EF-9021', status: 'in_production', createdBy: 'Meenakshi Rajendran', createdAt: '2026-11-25T08:40:00Z', updatedAt: '2026-12-08T16:15:00Z' },
  { id: 'RM-04', refNo: 'RM-2026-004', slipNo: 'WB-1044', branchId: 'BR-POL', supplierId: 'SUP-04', materialLabel: 'Seasoned Brown Husk', lotCode: 'LOT-POL-2404', arrivalDate: '2026-12-02', grossWeightKg: 6150, tareWeightKg: 2150, netWeightKg: 4000, consumedWeightKg: 2400, grade: 'Grade A', ratePerKg: 4.8, totalCost: 19200, paidAmount: 19200, vehicleLabel: 'TN-41-GH-3304', status: 'in_production', createdBy: 'Karthik Palanisamy', createdAt: '2026-12-02T11:20:00Z', updatedAt: '2026-12-12T10:10:00Z' },
  { id: 'RM-05', refNo: 'RM-2026-005', slipNo: 'WB-1045', branchId: 'BR-KAN', supplierId: 'SUP-05', materialLabel: 'Unbaled Brown Fibre Bundle', lotCode: 'LOT-KAN-2405', arrivalDate: '2026-12-06', grossWeightKg: 5100, tareWeightKg: 1900, netWeightKg: 3200, consumedWeightKg: 1500, grade: 'Grade A', ratePerKg: 14.0, totalCost: 44800, paidAmount: 20000, vehicleLabel: 'TN-39-JK-7715', status: 'verified', createdBy: 'Prabhu Loganathan', createdAt: '2026-12-06T09:50:00Z', updatedAt: '2026-12-07T12:00:00Z' },
  { id: 'RM-06', refNo: 'RM-2026-006', slipNo: 'WB-1046', branchId: 'BR-UDM', supplierId: 'SUP-06', materialLabel: 'Green Husk Select Lot', lotCode: 'LOT-UDM-2406', arrivalDate: '2026-12-12', grossWeightKg: 6900, tareWeightKg: 2300, netWeightKg: 4600, consumedWeightKg: 0, grade: 'Grade B', ratePerKg: 4.1, totalCost: 18860, paidAmount: 0, vehicleLabel: 'TN-78-LM-2290', status: 'received', createdBy: 'Meenakshi Rajendran', createdAt: '2026-12-12T14:10:00Z', updatedAt: '2026-12-12T14:10:00Z' },
  { id: 'RM-07', refNo: 'RM-2026-007', slipNo: 'WB-1047', branchId: 'BR-POL', supplierId: 'SUP-08', materialLabel: 'Mixed Orchard Husk', lotCode: 'LOT-POL-2407', arrivalDate: '2026-12-18', grossWeightKg: 5400, tareWeightKg: 2100, netWeightKg: 3300, consumedWeightKg: 0, grade: 'Mixed', ratePerKg: 3.4, totalCost: 11220, paidAmount: 0, vehicleLabel: 'TN-41-NP-5561', notes: 'Flagged for manual weight verification before release.', status: 'hold', createdBy: 'Karthik Palanisamy', createdAt: '2026-12-18T13:05:00Z', updatedAt: '2026-12-19T09:00:00Z' },
  { id: 'RM-08', refNo: 'RM-2026-008', slipNo: 'WB-1048', branchId: 'BR-UDM', supplierId: 'SUP-07', materialLabel: 'Dry Brown Husk — Late Season', lotCode: 'LOT-UDM-2408', arrivalDate: '2026-12-22', grossWeightKg: 7600, tareWeightKg: 2400, netWeightKg: 5200, consumedWeightKg: 0, grade: 'Grade A', ratePerKg: 4.7, totalCost: 24440, paidAmount: 10000, vehicleLabel: 'TN-60-QR-8102', status: 'verified', createdBy: 'Meenakshi Rajendran', createdAt: '2026-12-22T09:30:00Z', updatedAt: '2026-12-23T11:00:00Z' },
  { id: 'RM-09', refNo: 'RM-2026-009', slipNo: 'WB-1049', branchId: 'BR-POL', supplierId: 'SUP-01', materialLabel: 'Dry Brown Coconut Husk', lotCode: 'LOT-POL-2409', arrivalDate: '2026-12-27', grossWeightKg: 6300, tareWeightKg: 2200, netWeightKg: 4100, consumedWeightKg: 0, grade: 'Grade A', ratePerKg: 4.6, totalCost: 18860, paidAmount: 0, vehicleLabel: 'TN-41-ST-4490', status: 'received', createdBy: 'Karthik Palanisamy', createdAt: '2026-12-27T10:20:00Z', updatedAt: '2026-12-27T10:20:00Z' },
];

function makeBatch(
  id: string,
  refNo: string,
  batchCode: string,
  branchId: string,
  inputReceiptId: string,
  inputLotCode: string,
  targetProductId: string,
  outputGrade: ProductionBatch['outputGrade'],
  machineLabel: string,
  inputKg: number,
  outputKg: number,
  byproductKg: number,
  shift: ProductionBatch['shift'],
  staffId: string,
  startDate: string,
  endDate: string | undefined,
  batchExpenses: number,
  status: ProductionBatch['status'],
  notes?: string
): ProductionBatch {
  const bal = calculateBatchMassBalance(inputKg, outputKg, byproductKg);
  return {
    id,
    refNo,
    batchCode,
    branchId,
    inputReceiptId,
    inputLotCode,
    targetProductId,
    outputGrade,
    machineLabel,
    recordedInputKg: inputKg,
    recordedOutputKg: outputKg,
    recordedByproductKg: byproductKg,
    lossKg: bal.lossKg,
    yieldPercent: bal.yieldPercent,
    shift,
    staffId,
    startDate,
    endDate,
    batchExpenses,
    status,
    notes,
    createdBy: 'Vijayakumar N.',
    createdAt: `${startDate}T08:00:00Z`,
    updatedAt: `${endDate || startDate}T17:00:00Z`,
  };
}

const batches: ProductionBatch[] = [
  makeBatch('PB-01', 'PB-2026-001', 'B-POL-01', 'BR-POL', 'RM-01', 'LOT-POL-2401', 'PRD-01', 'Grade A', 'Unit-DF1 (Label)', 2400, 1200, 960, 'Morning', 'STF-05', '2026-11-14', '2026-11-15', 6800, 'completed', 'Reconciled fibre and pith recovery weights.'),
  makeBatch('PB-02', 'PB-2026-002', 'B-POL-02', 'BR-POL', 'RM-01', 'LOT-POL-2401', 'PRD-03', 'Grade A', 'Unit-CP2 (Label)', 1800, 1000, 620, 'Afternoon', 'STF-05', '2026-11-16', '2026-11-17', 5200, 'completed', 'Pith block batch linked to horticulture export order.'),
  makeBatch('PB-03', 'PB-2026-003', 'B-POL-03', 'BR-POL', 'RM-02', 'LOT-POL-2402', 'PRD-02', 'Grade A', 'Unit-DF2 (Label)', 2000, 1000, 780, 'Morning', 'STF-05', '2026-11-22', '2026-11-23', 6100, 'completed'),
  makeBatch('PB-04', 'PB-2026-004', 'B-POL-04', 'BR-POL', 'RM-02', 'LOT-POL-2402', 'PRD-08', 'Grade A', 'Unit-GB1 (Label)', 1500, 900, 420, 'Afternoon', 'STF-05', '2026-12-01', '2026-12-02', 4900, 'awaiting_qa', 'Pending final QA weight confirmation.'),
  makeBatch('PB-05', 'PB-2026-005', 'B-UDM-05', 'BR-UDM', 'RM-03', 'LOT-UDM-2403', 'PRD-04', 'Grade B', 'Unit-SC1 (Label)', 1600, 1000, 430, 'Night', 'STF-08', '2026-12-03', '2026-12-04', 4100, 'completed'),
  makeBatch('PB-06', 'PB-2026-006', 'B-UDM-06', 'BR-UDM', 'RM-03', 'LOT-UDM-2403', 'PRD-09', 'Grade B', 'Unit-RP1 (Label)', 1200, 650, 380, 'Morning', 'STF-08', '2026-12-07', '2026-12-08', 3700, 'hold', 'Held due to higher recorded loss percentage vs typical range.'),
  makeBatch('PB-07', 'PB-2026-007', 'B-POL-07', 'BR-POL', 'RM-04', 'LOT-POL-2404', 'PRD-01', 'Grade A', 'Unit-DF1 (Label)', 2400, 1260, 920, 'Morning', 'STF-05', '2026-12-10', '2026-12-11', 7200, 'completed'),
  makeBatch('PB-08', 'PB-2026-008', 'B-KAN-08', 'BR-KAN', 'RM-05', 'LOT-KAN-2405', 'PRD-05', 'Grade A', 'Unit-ML1 (Label)', 900, 660, 160, 'Afternoon', 'STF-07', '2026-12-14', '2026-12-15', 8400, 'completed'),
  makeBatch('PB-09', 'PB-2026-009', 'B-KAN-09', 'BR-KAN', 'RM-05', 'LOT-KAN-2405', 'PRD-07', 'Grade A', 'Unit-YR1 (Label)', 600, 420, 120, 'Morning', 'STF-07', '2026-12-21', undefined, 3200, 'in_progress', 'Currently running shift recording.'),
];

const qualityRecords: QualityPackingRecord[] = [
  { id: 'QA-01', refNo: 'QA-2026-001', batchId: 'PB-01', branchId: 'BR-POL', productId: 'PRD-01', balePackId: 'BP-POL-01A', inspectionDate: '2026-11-16', inspectionNote: 'Entered manual visual check: uniform bale straps & weight label verified.', acceptedWeightKg: 1200, rejectedWeightKg: 0, grade: 'Grade A', quantityUnits: 40, unit: 'bale', reviewerId: 'STF-06', releaseRef: 'REL-101', location: 'Bay A — Fibre Store', status: 'released', createdAt: '2026-11-16T10:00:00Z', updatedAt: '2026-11-16T12:00:00Z' },
  { id: 'QA-02', refNo: 'QA-2026-002', batchId: 'PB-02', branchId: 'BR-POL', productId: 'PRD-03', balePackId: 'BP-POL-02A', inspectionDate: '2026-11-18', inspectionNote: 'Manual block count and label match recorded.', acceptedWeightKg: 950, rejectedWeightKg: 50, grade: 'Grade A', quantityUnits: 190, unit: 'block', reviewerId: 'STF-06', releaseRef: 'REL-102', location: 'Bay B — Pith Yard', status: 'released', createdAt: '2026-11-18T11:00:00Z', updatedAt: '2026-11-18T14:00:00Z' },
  { id: 'QA-03', refNo: 'QA-2026-003', batchId: 'PB-03', branchId: 'BR-POL', productId: 'PRD-02', balePackId: 'BP-POL-03A', inspectionDate: '2026-11-24', inspectionNote: 'Colour-sorted white fibre bale verification complete.', acceptedWeightKg: 1000, rejectedWeightKg: 0, grade: 'Grade A', quantityUnits: 40, unit: 'bale', reviewerId: 'STF-06', releaseRef: 'REL-103', location: 'Bay A — Fibre Store', status: 'released', createdAt: '2026-11-24T10:30:00Z', updatedAt: '2026-11-24T13:15:00Z' },
  { id: 'QA-04', refNo: 'QA-2026-004', batchId: 'PB-05', branchId: 'BR-UDM', productId: 'PRD-04', balePackId: 'BP-UDM-05A', inspectionDate: '2026-12-05', inspectionNote: 'Sacks weighed & tagged; 2 sacks set aside for repacking.', acceptedWeightKg: 950, rejectedWeightKg: 50, grade: 'Grade B', quantityUnits: 38, unit: 'bundle', reviewerId: 'STF-02', releaseRef: 'REL-104', location: 'Bay B — Pith Yard', status: 'released', createdAt: '2026-12-05T09:45:00Z', updatedAt: '2026-12-05T15:00:00Z' },
  { id: 'QA-05', refNo: 'QA-2026-005', batchId: 'PB-07', branchId: 'BR-POL', productId: 'PRD-01', balePackId: 'BP-POL-07A', inspectionDate: '2026-12-12', inspectionNote: 'Accepted 42 compressed bales; tag audit complete.', acceptedWeightKg: 1260, rejectedWeightKg: 0, grade: 'Grade A', quantityUnits: 42, unit: 'bale', reviewerId: 'STF-06', releaseRef: 'REL-105', location: 'Bay A — Fibre Store', status: 'released', createdAt: '2026-12-12T11:20:00Z', updatedAt: '2026-12-12T14:40:00Z' },
  { id: 'QA-06', refNo: 'QA-2026-006', batchId: 'PB-08', branchId: 'BR-KAN', productId: 'PRD-05', balePackId: 'BP-KAN-08A', inspectionDate: '2026-12-16', inspectionNote: 'Door mat bundle inspection complete; 280 pieces accepted.', acceptedWeightKg: 616, rejectedWeightKg: 44, grade: 'Grade A', quantityUnits: 280, unit: 'piece', reviewerId: 'STF-07', releaseRef: 'REL-106', location: 'Bay C — Mat Rack', status: 'released', createdAt: '2026-12-16T10:15:00Z', updatedAt: '2026-12-16T13:30:00Z' },
  { id: 'QA-07', refNo: 'QA-2026-007', batchId: 'PB-04', branchId: 'BR-POL', productId: 'PRD-08', balePackId: 'BP-POL-04A', inspectionDate: '2026-12-20', inspectionNote: 'Awaiting final supervisor sign-off on sleeve label count.', acceptedWeightKg: 840, rejectedWeightKg: 60, grade: 'Grade A', quantityUnits: 280, unit: 'piece', reviewerId: 'STF-06', releaseRef: 'REL-107-P', location: 'Bay D — Dispatch Dock', status: 'pending_review', createdAt: '2026-12-20T09:00:00Z', updatedAt: '2026-12-20T09:00:00Z' },
  { id: 'QA-08', refNo: 'QA-2026-008', batchId: 'PB-06', branchId: 'BR-UDM', productId: 'PRD-09', balePackId: 'BP-UDM-06A', inspectionDate: '2026-12-11', inspectionNote: 'Manual hold: recorded coil count mismatch against batch sheet.', acceptedWeightKg: 480, rejectedWeightKg: 170, grade: 'Grade B', quantityUnits: 74, unit: 'roll', reviewerId: 'STF-02', releaseRef: 'REL-HOLD-01', location: 'Bay E — Hold Quarantine', status: 'hold', reworkReason: 'Re-weighing required before release.', createdAt: '2026-12-11T15:00:00Z', updatedAt: '2026-12-12T10:00:00Z' },
];

const stockMovements: StockMovement[] = [
  // Pack releases into available inventory
  { id: 'SM-01', refNo: 'MV-001', branchId: 'BR-POL', productId: 'PRD-01', lotCode: 'LOT-POL-2401', balePackId: 'BP-POL-01A', location: 'Bay A — Fibre Store', movementType: 'pack_release', quantityUnits: 40, reservedDelta: 0, referenceEntityId: 'QA-01', referenceLabel: 'QA-2026-001', note: 'Released from QA', createdBy: 'Deepika Selvam', createdAt: '2026-11-16T12:00:00Z' },
  { id: 'SM-02', refNo: 'MV-002', branchId: 'BR-POL', productId: 'PRD-03', lotCode: 'LOT-POL-2401', balePackId: 'BP-POL-02A', location: 'Bay B — Pith Yard', movementType: 'pack_release', quantityUnits: 190, reservedDelta: 0, referenceEntityId: 'QA-02', referenceLabel: 'QA-2026-002', note: 'Released from QA', createdBy: 'Deepika Selvam', createdAt: '2026-11-18T14:00:00Z' },
  { id: 'SM-03', refNo: 'MV-003', branchId: 'BR-POL', productId: 'PRD-02', lotCode: 'LOT-POL-2402', balePackId: 'BP-POL-03A', location: 'Bay A — Fibre Store', movementType: 'pack_release', quantityUnits: 40, reservedDelta: 0, referenceEntityId: 'QA-03', referenceLabel: 'QA-2026-003', note: 'Released from QA', createdBy: 'Deepika Selvam', createdAt: '2026-11-24T13:15:00Z' },
  { id: 'SM-04', refNo: 'MV-004', branchId: 'BR-UDM', productId: 'PRD-04', lotCode: 'LOT-UDM-2403', balePackId: 'BP-UDM-05A', location: 'Bay B — Pith Yard', movementType: 'pack_release', quantityUnits: 38, reservedDelta: 0, referenceEntityId: 'QA-04', referenceLabel: 'QA-2026-004', note: 'Released from QA', createdBy: 'Meenakshi Rajendran', createdAt: '2026-12-05T15:00:00Z' },
  { id: 'SM-05', refNo: 'MV-005', branchId: 'BR-POL', productId: 'PRD-01', lotCode: 'LOT-POL-2404', balePackId: 'BP-POL-07A', location: 'Bay A — Fibre Store', movementType: 'pack_release', quantityUnits: 42, reservedDelta: 0, referenceEntityId: 'QA-05', referenceLabel: 'QA-2026-005', note: 'Released from QA', createdBy: 'Deepika Selvam', createdAt: '2026-12-12T14:40:00Z' },
  { id: 'SM-06', refNo: 'MV-006', branchId: 'BR-KAN', productId: 'PRD-05', lotCode: 'LOT-KAN-2405', balePackId: 'BP-KAN-08A', location: 'Bay C — Mat Rack', movementType: 'pack_release', quantityUnits: 280, reservedDelta: 0, referenceEntityId: 'QA-06', referenceLabel: 'QA-2026-006', note: 'Released from QA', createdBy: 'Prabhu Loganathan', createdAt: '2026-12-16T13:30:00Z' },
  // Order SO-01 dispatched (25 bales of PRD-01 from BP-POL-01A)
  { id: 'SM-07', refNo: 'MV-007', branchId: 'BR-POL', productId: 'PRD-01', lotCode: 'LOT-POL-2401', balePackId: 'BP-POL-01A', location: 'Bay A — Fibre Store', movementType: 'order_reserve', quantityUnits: -25, reservedDelta: 25, referenceEntityId: 'SO-01', referenceLabel: 'SO-2026-001', note: 'Reserved for Kaveri Horticulture Exports', createdBy: 'Prabhu Loganathan', createdAt: '2026-11-19T10:00:00Z' },
  { id: 'SM-08', refNo: 'MV-008', branchId: 'BR-POL', productId: 'PRD-01', lotCode: 'LOT-POL-2401', balePackId: 'BP-POL-01A', location: 'Bay A — Fibre Store', movementType: 'dispatch', quantityUnits: 0, reservedDelta: -25, referenceEntityId: 'SO-01', referenceLabel: 'SO-2026-001', note: 'Dispatched via local carrier', createdBy: 'Prabhu Loganathan', createdAt: '2026-11-20T16:00:00Z' },
  // Order SO-02 dispatched (100 blocks of PRD-03 from BP-POL-02A)
  { id: 'SM-09', refNo: 'MV-009', branchId: 'BR-POL', productId: 'PRD-03', lotCode: 'LOT-POL-2401', balePackId: 'BP-POL-02A', location: 'Bay B — Pith Yard', movementType: 'order_reserve', quantityUnits: -100, reservedDelta: 100, referenceEntityId: 'SO-02', referenceLabel: 'SO-2026-002', note: 'Reserved for Nilgiri Grow Substrates', createdBy: 'Prabhu Loganathan', createdAt: '2026-11-26T09:30:00Z' },
  { id: 'SM-10', refNo: 'MV-010', branchId: 'BR-POL', productId: 'PRD-03', lotCode: 'LOT-POL-2401', balePackId: 'BP-POL-02A', location: 'Bay B — Pith Yard', movementType: 'dispatch', quantityUnits: 0, reservedDelta: -100, referenceEntityId: 'SO-02', referenceLabel: 'SO-2026-002', note: 'Dispatched to Mettupalayam', createdBy: 'Prabhu Loganathan', createdAt: '2026-11-28T14:20:00Z' },
  // Order SO-03 allocated (not yet dispatched): 18 bales of PRD-02 from BP-POL-03A
  { id: 'SM-11', refNo: 'MV-011', branchId: 'BR-POL', productId: 'PRD-02', lotCode: 'LOT-POL-2402', balePackId: 'BP-POL-03A', location: 'Bay A — Fibre Store', movementType: 'order_reserve', quantityUnits: -18, reservedDelta: 18, referenceEntityId: 'SO-03', referenceLabel: 'SO-2026-003', note: 'Allocated for Hosur Greenhouse Farms', createdBy: 'Prabhu Loganathan', createdAt: '2026-12-15T11:00:00Z' },
  // Order SO-04 dispatched: 120 pieces of PRD-05 from BP-KAN-08A
  { id: 'SM-12', refNo: 'MV-012', branchId: 'BR-KAN', productId: 'PRD-05', lotCode: 'LOT-KAN-2405', balePackId: 'BP-KAN-08A', location: 'Bay C — Mat Rack', movementType: 'order_reserve', quantityUnits: -120, reservedDelta: 120, referenceEntityId: 'SO-04', referenceLabel: 'SO-2026-004', note: 'Reserved for Alleppey Looms & Mats', createdBy: 'Prabhu Loganathan', createdAt: '2026-12-17T09:00:00Z' },
  { id: 'SM-13', refNo: 'MV-013', branchId: 'BR-KAN', productId: 'PRD-05', lotCode: 'LOT-KAN-2405', balePackId: 'BP-KAN-08A', location: 'Bay C — Mat Rack', movementType: 'dispatch', quantityUnits: 0, reservedDelta: -120, referenceEntityId: 'SO-04', referenceLabel: 'SO-2026-004', note: 'Dispatched via road parcel', createdBy: 'Prabhu Loganathan', createdAt: '2026-12-18T17:10:00Z' },
];

function buildOrder(
  id: string,
  refNo: string,
  orderNo: string,
  branchId: string,
  buyerId: string,
  orderDate: string,
  dueDate: string,
  rawItems: Array<{
    productId: string;
    sku: string;
    productName: string;
    lotCode: string;
    balePackId: string;
    location: string;
    quantityUnits: number;
    unit: SalesOrder['items'][0]['unit'];
    ratePerUnit: number;
    discountPercent: number;
    taxPercent: number;
  }>,
  extraCharges: number,
  status: SalesOrder['status'],
  dispatchedAt?: string,
  notes?: string
): SalesOrder {
  const items = rawItems.map((it, idx) => ({
    ...it,
    id: `${id}-L${idx + 1}`,
    ...calculateOrderLineTotals(it.quantityUnits, it.ratePerUnit, it.discountPercent, it.taxPercent),
  }));
  const totals = calculateOrderTotals(items, extraCharges);
  return {
    id,
    refNo,
    orderNo,
    branchId,
    buyerId,
    orderDate,
    dueDate,
    items,
    ...totals,
    extraCharges,
    dispatchedAt,
    status,
    notes,
    createdBy: 'Prabhu Loganathan',
    createdAt: `${orderDate}T09:00:00Z`,
    updatedAt: `${dispatchedAt || orderDate}T16:00:00Z`,
  };
}

const orders: SalesOrder[] = [
  buildOrder('SO-01', 'SO-2026-001', 'ORD-2401', 'BR-POL', 'BUY-01', '2026-11-18', '2026-11-25', [
    { productId: 'PRD-01', sku: 'CW-FBR-BR-30', productName: 'Brown Coir Fibre Bale (30 kg)', lotCode: 'LOT-POL-2401', balePackId: 'BP-POL-01A', location: 'Bay A — Fibre Store', quantityUnits: 25, unit: 'bale', ratePerUnit: 840, discountPercent: 0, taxPercent: 5 },
  ], 1200, 'delivered', '2026-11-20', 'Full delivery acknowledged.'),
  buildOrder('SO-02', 'SO-2026-002', 'ORD-2402', 'BR-POL', 'BUY-02', '2026-11-24', '2026-12-02', [
    { productId: 'PRD-03', sku: 'CW-PTH-5KG', productName: 'Washed Coir Pith Block (5 kg)', lotCode: 'LOT-POL-2401', balePackId: 'BP-POL-02A', location: 'Bay B — Pith Yard', quantityUnits: 100, unit: 'block', ratePerUnit: 115, discountPercent: 2, taxPercent: 5 },
  ], 850, 'dispatched', '2026-11-28', 'Delivered to nursery dock.'),
  buildOrder('SO-03', 'SO-2026-003', 'ORD-2403', 'BR-POL', 'BUY-07', '2026-12-14', '2026-12-22', [
    { productId: 'PRD-02', sku: 'CW-FBR-WH-25', productName: 'White Coir Fibre Bale (25 kg)', lotCode: 'LOT-POL-2402', balePackId: 'BP-POL-03A', location: 'Bay A — Fibre Store', quantityUnits: 18, unit: 'bale', ratePerUnit: 975, discountPercent: 0, taxPercent: 5 },
  ], 900, 'allocated', undefined, 'OVERDUE: Dispatch held pending buyer transport confirmation.'),
  buildOrder('SO-04', 'SO-2026-004', 'ORD-2404', 'BR-KAN', 'BUY-03', '2026-12-16', '2026-12-24', [
    { productId: 'PRD-05', sku: 'CW-MAT-4575', productName: 'Natural Coir Door Mat (45×75)', lotCode: 'LOT-KAN-2405', balePackId: 'BP-KAN-08A', location: 'Bay C — Mat Rack', quantityUnits: 120, unit: 'piece', ratePerUnit: 265, discountPercent: 5, taxPercent: 12 },
  ], 1500, 'dispatched', '2026-12-18', 'Dispatched via road parcel.'),
  buildOrder('SO-05', 'SO-2026-005', 'ORD-2405', 'BR-UDM', 'BUY-04', '2026-12-20', '2027-01-05', [
    { productId: 'PRD-04', sku: 'CW-PTH-BG25', productName: 'Loose Coir Pith Bag (25 kg)', lotCode: 'LOT-UDM-2403', balePackId: 'BP-UDM-05A', location: 'Bay B — Pith Yard', quantityUnits: 20, unit: 'bundle', ratePerUnit: 290, discountPercent: 0, taxPercent: 5 },
  ], 500, 'confirmed', undefined, 'Ready to allocate stock.'),
  buildOrder('SO-06', 'SO-2026-006', 'ORD-2406', 'BR-POL', 'BUY-01', '2026-12-26', '2027-01-10', [
    { productId: 'PRD-01', sku: 'CW-FBR-BR-30', productName: 'Brown Coir Fibre Bale (30 kg)', lotCode: 'LOT-POL-2404', balePackId: 'BP-POL-07A', location: 'Bay A — Fibre Store', quantityUnits: 30, unit: 'bale', ratePerUnit: 840, discountPercent: 2, taxPercent: 5 },
  ], 1100, 'draft', undefined, 'Repeat buyer inquiry draft.'),
];

const invoices: SalesInvoice[] = [
  {
    id: 'INV-01',
    refNo: 'INV-2026-001',
    invoiceNo: 'CW/26-27/001',
    branchId: 'BR-POL',
    orderId: 'SO-01',
    buyerId: 'BUY-01',
    invoiceDate: '2026-11-20',
    dueDate: '2026-12-05',
    items: orders[0].items,
    subtotal: orders[0].subtotal,
    taxTotal: orders[0].taxTotal,
    extraCharges: orders[0].extraCharges,
    grandTotal: orders[0].grandTotal,
    paidAmount: orders[0].grandTotal,
    dueAmount: 0,
    depositAmount: 0,
    batchExpensesAllocated: 6800,
    estimatedMargin: Number((orders[0].subtotal - 6800).toFixed(2)),
    gstLabel: 'GST (Demo)',
    gstinDemo: '33AAACL0000A1Z5',
    payments: [
      { id: 'PAY-01', refNo: 'RCPT-001', date: '2026-11-29', amount: orders[0].grandTotal, mode: 'Bank Transfer (Demo)', note: 'Full settlement recorded', recordedBy: 'Aravind Sundaram' },
    ],
    status: 'paid',
    isDemoDocument: true,
    createdAt: '2026-11-20T16:30:00Z',
    updatedAt: '2026-11-29T11:00:00Z',
  },
  {
    id: 'INV-02',
    refNo: 'INV-2026-002',
    invoiceNo: 'CW/26-27/002',
    branchId: 'BR-POL',
    orderId: 'SO-02',
    buyerId: 'BUY-02',
    invoiceDate: '2026-11-28',
    dueDate: '2026-12-13',
    items: orders[1].items,
    subtotal: orders[1].subtotal,
    taxTotal: orders[1].taxTotal,
    extraCharges: orders[1].extraCharges,
    grandTotal: orders[1].grandTotal,
    paidAmount: 6000,
    dueAmount: Number((orders[1].grandTotal - 6000).toFixed(2)),
    depositAmount: 0,
    batchExpensesAllocated: 5200,
    estimatedMargin: Number((orders[1].subtotal - 5200).toFixed(2)),
    gstLabel: 'GST (Demo)',
    gstinDemo: '33AAACL0000A1Z5',
    payments: [
      { id: 'PAY-02', refNo: 'RCPT-002', date: '2026-12-03', amount: 6000, mode: 'UPI (Demo)', note: 'Part payment — balance overdue', recordedBy: 'Aravind Sundaram' },
    ],
    status: 'partial',
    isDemoDocument: true,
    createdAt: '2026-11-28T15:00:00Z',
    updatedAt: '2026-12-03T10:00:00Z',
  },
  {
    id: 'INV-03',
    refNo: 'INV-2026-003',
    invoiceNo: 'CW/26-27/003',
    branchId: 'BR-KAN',
    orderId: 'SO-04',
    buyerId: 'BUY-03',
    invoiceDate: '2026-12-18',
    dueDate: '2027-01-02',
    items: orders[3].items,
    subtotal: orders[3].subtotal,
    taxTotal: orders[3].taxTotal,
    extraCharges: orders[3].extraCharges,
    grandTotal: orders[3].grandTotal,
    paidAmount: 0,
    dueAmount: orders[3].grandTotal,
    depositAmount: 5000,
    batchExpensesAllocated: 8400,
    estimatedMargin: Number((orders[3].subtotal - 8400).toFixed(2)),
    gstLabel: 'GST (Demo)',
    gstinDemo: '33AAACL0000A3Z1',
    payments: [],
    status: 'posted',
    isDemoDocument: true,
    createdAt: '2026-12-18T17:30:00Z',
    updatedAt: '2026-12-18T17:30:00Z',
  },
];

// Adjust dueAmount for INV-03 considering deposit
invoices[2].dueAmount = Number(Math.max(0, invoices[2].grandTotal - invoices[2].depositAmount).toFixed(2));

const communications: CommunicationDraft[] = [
  {
    id: 'COM-01',
    refNo: 'MSG-2026-001',
    channel: 'WhatsApp Demo',
    eventType: 'Payment Follow-up',
    recipientAlias: 'Nilgiri Grow Substrates (Rajeshwari V.)',
    relatedRef: 'CW/26-27/002',
    branchId: 'BR-POL',
    message: 'Namaskaram Rajeshwari V., gentle reminder regarding overdue demo invoice CW/26-27/002 balance ₹6,683.50. Please review at convenience. (Simulated local draft)',
    status: 'draft',
    createdAt: '2026-12-20T09:30:00Z',
    updatedAt: '2026-12-20T09:30:00Z',
  },
  {
    id: 'COM-02',
    refNo: 'MSG-2026-002',
    channel: 'WhatsApp Demo',
    eventType: 'Dispatch Update',
    recipientAlias: 'Alleppey Looms & Mats (Thomas Mathew)',
    relatedRef: 'ORD-2404',
    branchId: 'BR-KAN',
    message: 'Namaskaram Thomas Mathew, order ORD-2404 (120 pieces) has been marked dispatched from Kangeyam Packing Yard on 18 Dec 2026. (Simulated local draft)',
    status: 'simulated_sent',
    createdAt: '2026-12-18T17:20:00Z',
    updatedAt: '2026-12-18T17:25:00Z',
  },
  {
    id: 'COM-03',
    refNo: 'MSG-2026-003',
    channel: 'Local Reminder',
    eventType: 'Quality Hold',
    recipientAlias: 'Udumalpet QA Desk (Meenakshi R.)',
    relatedRef: 'QA-2026-008',
    branchId: 'BR-UDM',
    message: 'Internal reminder: Re-weigh batch B-UDM-06 rope coils held in Bay E Quarantine before release.',
    status: 'draft',
    createdAt: '2026-12-12T10:15:00Z',
    updatedAt: '2026-12-12T10:15:00Z',
  },
];

const auditLogs: AuditLogEntry[] = [
  { id: 'AUD-01', timestamp: '2026-12-27T10:20:00Z', actorName: 'Karthik Palanisamy', actorRole: 'procurement_clerk', branchId: 'BR-POL', module: 'raw_materials', action: 'CREATE', entityId: 'RM-09', entityRef: 'RM-2026-009', summary: 'Recorded husk receipt WB-1049 (4,100 kg net) for LOT-POL-2409.' },
  { id: 'AUD-02', timestamp: '2026-12-20T09:00:00Z', actorName: 'Deepika Selvam', actorRole: 'quality_recorder', branchId: 'BR-POL', module: 'quality', action: 'CREATE', entityId: 'QA-07', entityRef: 'QA-2026-007', summary: 'Logged pending QA record for Grow Bag batch B-POL-04 (280 pcs).' },
  { id: 'AUD-03', timestamp: '2026-12-19T09:00:00Z', actorName: 'Karthik Palanisamy', actorRole: 'procurement_clerk', branchId: 'BR-POL', module: 'raw_materials', action: 'HOLD', entityId: 'RM-07', entityRef: 'RM-2026-007', summary: 'Placed LOT-POL-2407 on manual weight verification hold.' },
  { id: 'AUD-04', timestamp: '2026-12-18T17:30:00Z', actorName: 'Aravind Sundaram', actorRole: 'super_admin', branchId: 'BR-KAN', module: 'sales', action: 'POST_INVOICE', entityId: 'INV-03', entityRef: 'CW/26-27/003', summary: 'Posted demo invoice CW/26-27/003 linked to order ORD-2404.' },
  { id: 'AUD-05', timestamp: '2026-12-18T17:10:00Z', actorName: 'Prabhu Loganathan', actorRole: 'warehouse_clerk', branchId: 'BR-KAN', module: 'orders', action: 'DISPATCH', entityId: 'SO-04', entityRef: 'ORD-2404', summary: 'Dispatched 120 pieces of Natural Coir Door Mat.' },
];

const notifications: NotificationItem[] = [
  { id: 'NTF-01', title: 'Overdue Order Allocation', message: 'Order ORD-2403 (Hosur Greenhouse Farms) passed due date 22 Dec 2026.', severity: 'critical', linkTo: '/orders', createdAt: '2026-12-23T08:00:00Z', isRead: false },
  { id: 'NTF-02', title: 'Invoice Balance Overdue', message: 'Demo invoice CW/26-27/002 has an overdue balance due from Nilgiri Grow Substrates.', severity: 'warning', linkTo: '/sales', createdAt: '2026-12-14T08:00:00Z', isRead: false },
  { id: 'NTF-03', title: 'QA Hold — Re-weighing', message: 'Pack BP-UDM-06A (batch B-UDM-06) is on hold in Bay E Quarantine.', severity: 'warning', linkTo: '/quality', createdAt: '2026-12-12T10:05:00Z', isRead: false },
  { id: 'NTF-04', title: 'Receipt On Hold', message: 'LOT-POL-2407 awaits manual weight verification.', severity: 'info', linkTo: '/raw-materials', createdAt: '2026-12-19T09:05:00Z', isRead: true },
];

export function createSeedDatabase(): CoirDatabase {
  return {
    schemaVersion: SCHEMA_VERSION,
    lastSavedAt: new Date().toISOString(),
    activeBranchId: 'ALL',
    activeRoleId: 'super_admin',
    settings: { ...defaultSettings },
    branches: structuredClone(branches),
    staff: structuredClone(staff),
    suppliers: structuredClone(suppliers),
    buyers: structuredClone(buyers),
    rawReceipts: structuredClone(rawReceipts),
    catalogue: structuredClone(catalogue),
    batches: structuredClone(batches),
    qualityRecords: structuredClone(qualityRecords),
    stockMovements: structuredClone(stockMovements),
    orders: structuredClone(orders),
    invoices: structuredClone(invoices),
    communications: structuredClone(communications),
    auditLogs: structuredClone(auditLogs),
    notifications: structuredClone(notifications),
  };
}
