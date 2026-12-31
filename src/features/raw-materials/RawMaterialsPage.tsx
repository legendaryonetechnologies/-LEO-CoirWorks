import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Download,
  LayoutGrid,
  Table2,
  Scale,
  Users,
  Printer,
  CheckCircle2,
  AlertOctagon,
  Archive,
  IndianRupee,
} from 'lucide-react';
import { useCoirStore } from '../../store/useCoirStore';
import { MATERIAL_GRADES } from '../../domain/constants';
import { calculateNetWeight, calculateReceiptCost, calculateSupplierBalance } from '../../domain/calculations';
import { rawReceiptSchema } from '../../domain/validators';
import { exportRowsToCSV, exportRowsToExcel, triggerPrint } from '../../domain/exporters';
import { hasPermission } from '../../domain/permissions';
import { MaterialGrade, RawMaterialReceipt, Supplier } from '../../types/domain';
import { DataTable, ColumnDef } from '../../components/ui/DataTable';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import {
  Button,
  Card,
  Drawer,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Tabs,
  Textarea,
} from '../../components/ui/Primitives';
import { formatCurrency, formatDate, formatWeight, safePercent, todayISO } from '../../lib/utils';

export function RawMaterialsPage() {
  const {
    db,
    pushToast,
    addRawReceipt,
    updateRawReceipt,
    setRawReceiptStatus,
    recordSupplierPayment,
    upsertSupplier,
  } = useCoirStore();

  const canCreate = hasPermission(db.activeRoleId, 'raw_materials', 'create');
  const canEdit = hasPermission(db.activeRoleId, 'raw_materials', 'edit');
  const canApprove = hasPermission(db.activeRoleId, 'raw_materials', 'approve');
  const canArchive = hasPermission(db.activeRoleId, 'raw_materials', 'archive');

  const [tab, setTab] = useState<'receipts' | 'suppliers'>('receipts');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<RawMaterialReceipt | null>(null);
  const [selected, setSelected] = useState<RawMaterialReceipt | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ id: string; status: RawMaterialReceipt['status']; label: string } | null>(null);
  const [payModal, setPayModal] = useState<RawMaterialReceipt | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payNote, setPayNote] = useState('');

  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [supForm, setSupForm] = useState({
    code: '',
    name: '',
    village: '',
    contactAlias: '',
    phonePlaceholder: '+91 94XXX X0000',
    branchId: db.activeBranchId === 'ALL' ? db.branches[0]?.id || 'BR-POL' : db.activeBranchId,
    materialFocus: 'Brown Husk' as Supplier['materialFocus'],
    openingBalance: '0',
    creditTermsDays: '15',
  });

  const [form, setForm] = useState({
    branchId: db.activeBranchId === 'ALL' ? db.branches[0]?.id || 'BR-POL' : db.activeBranchId,
    supplierId: db.suppliers[0]?.id || '',
    slipNo: '',
    materialLabel: 'Dry Brown Coconut Husk',
    lotCode: '',
    arrivalDate: todayISO(),
    grossWeightKg: '',
    tareWeightKg: '',
    grade: 'Grade A' as MaterialGrade,
    ratePerKg: '4.5',
    paidAmount: '0',
    vehicleLabel: '',
    moistureNote: '',
    notes: '',
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const supplierMap = useMemo(() => new Map(db.suppliers.map((s) => [s.id, s])), [db.suppliers]);
  const branchMap = useMemo(() => new Map(db.branches.map((b) => [b.id, b])), [db.branches]);

  const filteredReceipts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.rawReceipts.filter((r) => {
      if (db.activeBranchId !== 'ALL' && r.branchId !== db.activeBranchId) return false;
      if (statusFilter === 'ALL' && r.status === 'archived') return false;
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (gradeFilter !== 'ALL' && r.grade !== gradeFilter) return false;
      if (q) {
        const sup = supplierMap.get(r.supplierId)?.name.toLowerCase() || '';
        return (
          r.refNo.toLowerCase().includes(q) ||
          r.lotCode.toLowerCase().includes(q) ||
          r.slipNo.toLowerCase().includes(q) ||
          r.materialLabel.toLowerCase().includes(q) ||
          sup.includes(q)
        );
      }
      return true;
    });
  }, [db.rawReceipts, db.activeBranchId, statusFilter, gradeFilter, search, supplierMap]);

  const openCreate = () => {
    setEditing(null);
    const nextNum = 1050 + db.rawReceipts.length;
    setForm({
      branchId: db.activeBranchId === 'ALL' ? db.branches[0]?.id || 'BR-POL' : db.activeBranchId,
      supplierId: db.suppliers[0]?.id || '',
      slipNo: `WB-${nextNum}`,
      materialLabel: 'Dry Brown Coconut Husk',
      lotCode: `LOT-POL-${2401 + db.rawReceipts.length}`,
      arrivalDate: todayISO(),
      grossWeightKg: '',
      tareWeightKg: '',
      grade: 'Grade A',
      ratePerKg: '4.5',
      paidAmount: '0',
      vehicleLabel: 'TN-41-XX-1000',
      moistureNote: '',
      notes: '',
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const openEdit = (r: RawMaterialReceipt) => {
    setEditing(r);
    setForm({
      branchId: r.branchId,
      supplierId: r.supplierId,
      slipNo: r.slipNo,
      materialLabel: r.materialLabel,
      lotCode: r.lotCode,
      arrivalDate: r.arrivalDate,
      grossWeightKg: String(r.grossWeightKg),
      tareWeightKg: String(r.tareWeightKg),
      grade: r.grade,
      ratePerKg: String(r.ratePerKg),
      paidAmount: String(r.paidAmount),
      vehicleLabel: r.vehicleLabel,
      moistureNote: r.moistureNote || '',
      notes: r.notes || '',
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const liveNet = calculateNetWeight(Number(form.grossWeightKg) || 0, Number(form.tareWeightKg) || 0);
  const liveCost = calculateReceiptCost(liveNet, Number(form.ratePerKg) || 0);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = rawReceiptSchema.safeParse({
      ...form,
      grossWeightKg: Number(form.grossWeightKg),
      tareWeightKg: Number(form.tareWeightKg),
      ratePerKg: Number(form.ratePerKg),
      paidAmount: Number(form.paidAmount || 0),
    });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      parsed.error.issues.forEach((i) => {
        errs[String(i.path[0])] = i.message;
      });
      setFormErrors(errs);
      return;
    }

    if (editing) {
      const res = updateRawReceipt(editing.id, parsed.data);
      if (!res.ok) return pushToast('Cannot update receipt', 'error', res.error);
      pushToast('Receipt updated', 'success', editing.refNo);
    } else {
      const res = addRawReceipt({ ...parsed.data, status: 'received' });
      if (!res.ok) return pushToast('Cannot create receipt', 'error', res.error);
      pushToast('Raw material lot received', 'success', `${res.data?.lotCode} (${res.data?.netWeightKg} kg net)`);
    }
    setFormOpen(false);
  };

  const handleSupplierSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supForm.name.trim() || !supForm.code.trim()) {
      return pushToast('Supplier code and name are required', 'error');
    }
    const res = upsertSupplier({
      ...supForm,
      openingBalance: Number(supForm.openingBalance) || 0,
      creditTermsDays: Number(supForm.creditTermsDays) || 15,
      isActive: true,
    });
    if (!res.ok) return pushToast('Error adding supplier', 'error', res.error);
    pushToast('Supplier saved', 'success', supForm.name);
    setSupplierModalOpen(false);
  };

  const columns: ColumnDef<RawMaterialReceipt>[] = [
    {
      key: 'refNo',
      label: 'Reference / Lot',
      sortable: true,
      sortValue: (r) => r.refNo,
      render: (r) => (
        <div>
          <div className="font-mono text-xs font-bold text-coconut-900 dark:text-cream-50">{r.lotCode}</div>
          <div className="text-[11px] text-coconut-500">{r.refNo} · Slip {r.slipNo}</div>
        </div>
      ),
    },
    {
      key: 'supplier',
      label: 'Supplier',
      sortable: true,
      sortValue: (r) => supplierMap.get(r.supplierId)?.name || '',
      render: (r) => (
        <div>
          <div className="font-medium">{supplierMap.get(r.supplierId)?.name || 'Unknown'}</div>
          <div className="text-[11px] text-coconut-500">{branchMap.get(r.branchId)?.code}</div>
        </div>
      ),
    },
    {
      key: 'material',
      label: 'Material',
      render: (r) => (
        <div>
          <div>{r.materialLabel}</div>
          <div className="text-[11px] text-coconut-500">{r.grade} · {r.vehicleLabel}</div>
        </div>
      ),
    },
    {
      key: 'arrivalDate',
      label: 'Arrival Date',
      sortable: true,
      sortValue: (r) => r.arrivalDate,
      render: (r) => formatDate(r.arrivalDate),
    },
    {
      key: 'weights',
      label: 'Gross / Tare / Net (kg)',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.netWeightKg,
      render: (r) => (
        <div className="tabular-nums">
          <div className="font-semibold text-moss-700 dark:text-moss-300">{r.netWeightKg.toLocaleString('en-IN')} kg</div>
          <div className="text-[10px] text-coconut-500">
            G {r.grossWeightKg.toLocaleString('en-IN')} − T {r.tareWeightKg.toLocaleString('en-IN')}
          </div>
        </div>
      ),
    },
    {
      key: 'cost',
      label: 'Total Cost',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.totalCost,
      render: (r) => (
        <div className="tabular-nums">
          <div className="font-medium">{formatCurrency(r.totalCost)}</div>
          <div className="text-[10px] text-coconut-500">
            Bal: {formatCurrency(Math.max(0, r.totalCost - r.paidAmount))}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      sortValue: (r) => r.status,
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="sm" onClick={() => setSelected(r)}>
            View
          </Button>
          {canEdit && r.status !== 'archived' && (
            <Button variant="outline" size="sm" onClick={() => openEdit(r)}>
              Edit
            </Button>
          )}
        </div>
      ),
    },
  ];

  const handleExport = (type: 'csv' | 'xlsx') => {
    const rows = filteredReceipts.map((r) => ({
      Reference: r.refNo,
      SlipNo: r.slipNo,
      LotCode: r.lotCode,
      Branch: branchMap.get(r.branchId)?.name || r.branchId,
      Supplier: supplierMap.get(r.supplierId)?.name || r.supplierId,
      Material: r.materialLabel,
      Grade: r.grade,
      ArrivalDate: r.arrivalDate,
      GrossKg: r.grossWeightKg,
      TareKg: r.tareWeightKg,
      NetKg: r.netWeightKg,
      ConsumedKg: r.consumedWeightKg,
      RatePerKg: r.ratePerKg,
      TotalCostINR: r.totalCost,
      PaidINR: r.paidAmount,
      Status: r.status,
    }));
    if (type === 'csv') exportRowsToCSV(rows, 'leo-coirworks-raw-materials.csv');
    else exportRowsToExcel(rows, 'leo-coirworks-raw-materials.xlsx', 'RawMaterials');
    pushToast(`Exported ${rows.length} receipts (${type.toUpperCase()})`, 'success');
  };

  const supplierRows = useMemo(() => {
    return db.suppliers
      .filter((s) => db.activeBranchId === 'ALL' || s.branchId === db.activeBranchId)
      .map((s) => ({ supplier: s, ...calculateSupplierBalance(s, db.rawReceipts) }));
  }, [db.suppliers, db.rawReceipts, db.activeBranchId]);

  const linkedBatches = useMemo(() => {
    if (!selected) return [];
    return db.batches.filter((b) => b.inputReceiptId === selected.id);
  }, [selected, db.batches]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="01 · Raw Material & Supplier Register"
        subtitle="Purchase slips, weighbridge net-weight arithmetic (Gross − Tare), lot tracing, and supplier balance ledger."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleExport('xlsx')}>
              <Download className="h-3.5 w-3.5" /> Excel
            </Button>
            {tab === 'suppliers' && canCreate && (
              <Button variant="moss" size="sm" onClick={() => setSupplierModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Add Supplier
              </Button>
            )}
            {tab === 'receipts' && canCreate && (
              <Button variant="moss" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" /> Receive Husk Lot
              </Button>
            )}
          </>
        }
      />

      <Tabs
        tabs={[
          { id: 'receipts', label: 'Purchase Receipts & Lots', count: filteredReceipts.length },
          { id: 'suppliers', label: 'Supplier Ledger', count: supplierRows.length },
        ]}
        active={tab}
        onChange={(id) => setTab(id as 'receipts' | 'suppliers')}
      />

      {tab === 'receipts' ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-coconut-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search lot code, slip no, material or supplier..."
                className="pl-8 py-1.5 text-xs"
              />
            </div>
            <Select value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)} className="w-32 py-1.5 text-xs">
              <option value="ALL">All Grades</option>
              {MATERIAL_GRADES.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </Select>
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-36 py-1.5 text-xs">
              <option value="ALL">Active Statuses</option>
              <option value="received">Received</option>
              <option value="verified">Verified</option>
              <option value="in_production">In Production</option>
              <option value="exhausted">Exhausted</option>
              <option value="hold">Hold</option>
              <option value="archived">Archived</option>
            </Select>
            <div className="flex rounded-lg border border-coconut-200 bg-white p-0.5 dark:border-coconut-700 dark:bg-[#1e1813]">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`rounded px-2 py-1 text-xs ${viewMode === 'table' ? 'bg-moss-600 text-white' : 'text-coconut-600 dark:text-cream-200'}`}
                aria-label="Table view"
              >
                <Table2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`rounded px-2 py-1 text-xs ${viewMode === 'cards' ? 'bg-moss-600 text-white' : 'text-coconut-600 dark:text-cream-200'}`}
                aria-label="Lot cards view"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {viewMode === 'table' ? (
            <DataTable
              rows={filteredReceipts}
              columns={columns}
              onRowClick={(r) => setSelected(r)}
              emptyState={
                <EmptyState
                  icon={<Scale className="h-6 w-6" />}
                  title="No receipts match your filters"
                  description="Record a new coconut husk or fibre purchase slip to begin lot tracking."
                  action={canCreate ? <Button variant="moss" size="sm" onClick={openCreate}>Receive Husk Lot</Button> : undefined}
                />
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredReceipts.map((r) => {
                const pct = safePercent(r.consumedWeightKg, r.netWeightKg);
                return (
                  <Card key={r.id} className="cursor-pointer p-4 transition-all hover:border-moss-400">
                    <div onClick={() => setSelected(r)}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono text-sm font-bold text-coconut-950 dark:text-cream-50">
                            {r.lotCode}
                          </div>
                          <div className="text-[11px] text-coconut-500">
                            {r.refNo} · Slip {r.slipNo}
                          </div>
                        </div>
                        <StatusBadge status={r.status} />
                      </div>
                      <p className="mt-2 text-xs font-medium text-coconut-900 dark:text-cream-100">
                        {r.materialLabel}
                      </p>
                      <p className="text-[11px] text-coconut-500">
                        {supplierMap.get(r.supplierId)?.name} · {r.grade} · {formatDate(r.arrivalDate)}
                      </p>
                      <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-cream-100/70 p-2 text-[11px] dark:bg-[#17120e]">
                        <div>
                          <span className="text-coconut-500">Net Weight</span>
                          <div className="font-bold text-moss-700 dark:text-moss-300">{formatWeight(r.netWeightKg)}</div>
                        </div>
                        <div>
                          <span className="text-coconut-500">Cost</span>
                          <div className="font-bold text-coconut-900 dark:text-cream-100">{formatCurrency(r.totalCost)}</div>
                        </div>
                      </div>
                      <div className="mt-2.5">
                        <div className="flex justify-between text-[10px] text-coconut-500">
                          <span>Allocated to production</span>
                          <span>{pct}% ({r.consumedWeightKg} kg)</span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-coconut-200 dark:bg-coconut-800">
                          <div className="h-full rounded-full bg-moss-600" style={{ width: `${Math.min(100, pct)}%` }} />
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {supplierRows.length === 0 ? (
            <div className="col-span-full">
              <EmptyState icon={<Users className="h-6 w-6" />} title="No suppliers in this branch" description="Add a supplier to start recording purchase slips." />
            </div>
          ) : (
            supplierRows.map(({ supplier, totalPurchases, totalPaid, balanceDue }) => (
              <Card key={supplier.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-coconut-950 dark:text-cream-50">{supplier.name}</div>
                    <div className="text-[11px] text-coconut-500">{supplier.code} · {supplier.village} · {supplier.materialFocus}</div>
                  </div>
                  <StatusBadge status={supplier.isActive ? 'active' : 'archived'} />
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-cream-50 p-2.5 text-[11px] dark:bg-[#17120e]">
                  <div>
                    <div className="text-coconut-500">Purchases</div>
                    <div className="font-semibold tabular-nums">{formatCurrency(totalPurchases)}</div>
                  </div>
                  <div>
                    <div className="text-coconut-500">Paid</div>
                    <div className="font-semibold text-moss-700 dark:text-moss-300 tabular-nums">{formatCurrency(totalPaid)}</div>
                  </div>
                  <div>
                    <div className="text-coconut-500">Balance</div>
                    <div className="font-bold text-rose-700 dark:text-rose-300 tabular-nums">{formatCurrency(balanceDue)}</div>
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-coconut-500">
                  <span>Contact: {supplier.contactAlias}</span>
                  <span>Terms: {supplier.creditTermsDays}d</span>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Create / Edit Receipt Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Receipt ${editing.refNo}` : 'Receive Raw Husk / Fibre Lot'}
        subtitle="Net weight and total purchase value are calculated automatically from weighbridge figures."
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="moss" onClick={handleSave}>{editing ? 'Save Changes' : 'Post Receipt'}</Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Branch / Unit" required error={formErrors.branchId}>
            <Select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
              {db.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </Select>
          </Field>
          <Field label="Supplier" required error={formErrors.supplierId}>
            <Select value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}>
              {db.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.village})</option>)}
            </Select>
          </Field>
          <Field label="Purchase Slip No." required error={formErrors.slipNo}>
            <Input value={form.slipNo} onChange={(e) => setForm({ ...form, slipNo: e.target.value })} placeholder="WB-1050" />
          </Field>
          <Field label="Lot Code" required error={formErrors.lotCode}>
            <Input value={form.lotCode} onChange={(e) => setForm({ ...form, lotCode: e.target.value })} placeholder="LOT-POL-2410" />
          </Field>
          <Field label="Coconut Husk / Fibre Label" required error={formErrors.materialLabel}>
            <Input value={form.materialLabel} onChange={(e) => setForm({ ...form, materialLabel: e.target.value })} />
          </Field>
          <Field label="Arrival Date" required error={formErrors.arrivalDate}>
            <Input type="date" value={form.arrivalDate} onChange={(e) => setForm({ ...form, arrivalDate: e.target.value })} />
          </Field>
          <Field label="Gross Weight (kg)" required error={formErrors.grossWeightKg}>
            <Input type="number" step="0.1" value={form.grossWeightKg} onChange={(e) => setForm({ ...form, grossWeightKg: e.target.value })} placeholder="e.g. 6500" />
          </Field>
          <Field label="Tare Weight (kg)" required error={formErrors.tareWeightKg}>
            <Input type="number" step="0.1" value={form.tareWeightKg} onChange={(e) => setForm({ ...form, tareWeightKg: e.target.value })} placeholder="e.g. 2200" />
          </Field>
          <Field label="Grade" required>
            <Select value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value as MaterialGrade })}>
              {MATERIAL_GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
            </Select>
          </Field>
          <Field label="Rate per kg (INR)" required error={formErrors.ratePerKg}>
            <Input type="number" step="0.05" value={form.ratePerKg} onChange={(e) => setForm({ ...form, ratePerKg: e.target.value })} />
          </Field>
          <Field label="Paid on Arrival (INR)" error={formErrors.paidAmount}>
            <Input type="number" step="1" value={form.paidAmount} onChange={(e) => setForm({ ...form, paidAmount: e.target.value })} />
          </Field>
          <Field label="Vehicle Reference" required error={formErrors.vehicleLabel}>
            <Input value={form.vehicleLabel} onChange={(e) => setForm({ ...form, vehicleLabel: e.target.value })} placeholder="TN-41-AB-1234" />
          </Field>
          <div className="sm:col-span-2 rounded-lg border border-moss-200 bg-moss-50/70 p-3 text-xs flex flex-wrap items-center justify-between gap-2 dark:border-moss-800 dark:bg-moss-950/30">
            <span>Calculated Net Weight: <strong className="text-moss-800 dark:text-moss-200">{liveNet.toLocaleString('en-IN')} kg</strong></span>
            <span>Estimated Purchase Cost: <strong className="text-coconut-950 dark:text-cream-50">{formatCurrency(liveCost)}</strong></span>
          </div>
          <Field label="Notes / Visual Check" className="sm:col-span-2">
            <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Optional arrival or weighbridge notes..." />
          </Field>
        </form>
      </Modal>

      {/* Receipt Detail Drawer */}
      <Drawer
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.lotCode} (${selected.refNo})` : ''}
        subtitle={selected ? `Purchase Slip ${selected.slipNo} · Arrived ${formatDate(selected.arrivalDate)}` : ''}
        footer={
          selected && (
            <>
              <Button variant="outline" size="sm" onClick={triggerPrint}>
                <Printer className="h-3.5 w-3.5" /> Print Slip
              </Button>
              {canApprove && selected.status === 'received' && (
                <Button variant="moss" size="sm" onClick={() => {
                  setRawReceiptStatus(selected.id, 'verified', 'Verified by reviewer');
                  setSelected({ ...selected, status: 'verified' });
                  pushToast('Lot verified', 'success', selected.lotCode);
                }}>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Verify Lot
                </Button>
              )}
              {canEdit && selected.totalCost > selected.paidAmount && (
                <Button variant="secondary" size="sm" onClick={() => {
                  setPayModal(selected);
                  setPayAmount(String(selected.totalCost - selected.paidAmount));
                }}>
                  <IndianRupee className="h-3.5 w-3.5" /> Pay Supplier
                </Button>
              )}
              {canApprove && selected.status !== 'hold' && selected.status !== 'archived' && (
                <Button variant="outline" size="sm" onClick={() => setConfirmAction({ id: selected.id, status: 'hold', label: 'Place on Hold' })}>
                  <AlertOctagon className="h-3.5 w-3.5" /> Hold
                </Button>
              )}
              {canArchive && selected.status !== 'archived' && (
                <Button variant="danger" size="sm" onClick={() => setConfirmAction({ id: selected.id, status: 'archived', label: 'Archive Receipt' })}>
                  <Archive className="h-3.5 w-3.5" /> Archive
                </Button>
              )}
            </>
          )
        }
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <StatusBadge status={selected.status} />
              <span className="text-coconut-500">{branchMap.get(selected.branchId)?.name}</span>
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-coconut-200 p-3 dark:border-coconut-800">
              <div><div className="text-coconut-500">Supplier</div><div className="font-semibold">{supplierMap.get(selected.supplierId)?.name}</div></div>
              <div><div className="text-coconut-500">Material & Grade</div><div className="font-semibold">{selected.materialLabel} ({selected.grade})</div></div>
              <div><div className="text-coconut-500">Weighbridge (G / T / N)</div><div className="font-semibold tabular-nums">{selected.grossWeightKg} − {selected.tareWeightKg} = {selected.netWeightKg} kg</div></div>
              <div><div className="text-coconut-500">Consumed / Available</div><div className="font-semibold tabular-nums text-moss-700 dark:text-moss-300">{selected.consumedWeightKg} / {Math.max(0, selected.netWeightKg - selected.consumedWeightKg)} kg</div></div>
              <div><div className="text-coconut-500">Rate & Total Cost</div><div className="font-semibold tabular-nums">₹{selected.ratePerKg}/kg · {formatCurrency(selected.totalCost)}</div></div>
              <div><div className="text-coconut-500">Paid / Supplier Due</div><div className="font-semibold tabular-nums">{formatCurrency(selected.paidAmount)} / {formatCurrency(Math.max(0, selected.totalCost - selected.paidAmount))}</div></div>
            </div>

            {selected.notes && (
              <div className="rounded-lg bg-cream-100/70 p-3 dark:bg-[#17120e]">
                <div className="font-semibold text-coconut-800 dark:text-cream-200">Notes</div>
                <p className="mt-1 text-coconut-600 dark:text-coconut-300">{selected.notes}</p>
              </div>
            )}

            <div>
              <h3 className="mb-2 font-semibold text-coconut-900 dark:text-cream-100">
                Linked Production Batches ({linkedBatches.length})
              </h3>
              {linkedBatches.length === 0 ? (
                <p className="rounded-lg border border-dashed border-coconut-200 p-3 text-coconut-500 dark:border-coconut-800">
                  No production batches have consumed this lot yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {linkedBatches.map((b) => (
                    <div key={b.id} className="flex items-center justify-between rounded-lg border border-coconut-200 px-3 py-2 dark:border-coconut-800">
                      <div>
                        <div className="font-mono font-semibold">{b.batchCode}</div>
                        <div className="text-[11px] text-coconut-500">Input {b.recordedInputKg} kg → Output {b.recordedOutputKg} kg (Yield {b.yieldPercent}%)</div>
                      </div>
                      <StatusBadge status={b.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* Supplier Payment Modal */}
      <Modal
        open={!!payModal}
        onClose={() => setPayModal(null)}
        title={`Record Supplier Payment — ${payModal?.refNo || ''}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setPayModal(null)}>Cancel</Button>
            <Button
              variant="moss"
              onClick={() => {
                if (!payModal) return;
                const res = recordSupplierPayment(payModal.id, Number(payAmount), payNote);
                if (!res.ok) return pushToast('Payment rejected', 'error', res.error);
                pushToast('Supplier payment recorded', 'success', formatCurrency(Number(payAmount)));
                setPayModal(null);
                setSelected(null);
                setPayNote('');
              }}
            >
              Record Payment
            </Button>
          </>
        }
      >
        {payModal && (
          <div className="space-y-3 text-xs">
            <p className="text-coconut-600 dark:text-coconut-300">
              Balance due: <strong>{formatCurrency(Math.max(0, payModal.totalCost - payModal.paidAmount))}</strong>
            </p>
            <Field label="Amount (INR)" required>
              <Input type="number" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
            </Field>
            <Field label="Payment Note">
              <Input value={payNote} onChange={(e) => setPayNote(e.target.value)} placeholder="e.g. Demo bank transfer ref" />
            </Field>
          </div>
        )}
      </Modal>

      {/* Add Supplier Modal */}
      <Modal
        open={supplierModalOpen}
        onClose={() => setSupplierModalOpen(false)}
        title="Add Coconut Husk / Fibre Supplier"
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setSupplierModalOpen(false)}>Cancel</Button>
            <Button variant="moss" onClick={handleSupplierSubmit}>Save Supplier</Button>
          </>
        }
      >
        <form onSubmit={handleSupplierSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Supplier Code" required><Input value={supForm.code} onChange={(e) => setSupForm({ ...supForm, code: e.target.value })} placeholder="SP-009" /></Field>
          <Field label="Supplier Name" required><Input value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} placeholder="Pollachi Green Farms" /></Field>
          <Field label="Village / Area"><Input value={supForm.village} onChange={(e) => setSupForm({ ...supForm, village: e.target.value })} /></Field>
          <Field label="Contact Alias"><Input value={supForm.contactAlias} onChange={(e) => setSupForm({ ...supForm, contactAlias: e.target.value })} /></Field>
          <Field label="Primary Material"><Select value={supForm.materialFocus} onChange={(e) => setSupForm({ ...supForm, materialFocus: e.target.value as Supplier['materialFocus'] })}>
            <option>Green Husk</option><option>Brown Husk</option><option>Mixed Husk</option><option>Unbaled Fibre</option>
          </Select></Field>
          <Field label="Opening Balance (INR)"><Input type="number" value={supForm.openingBalance} onChange={(e) => setSupForm({ ...supForm, openingBalance: e.target.value })} /></Field>
        </form>
      </Modal>

      {/* Confirm Hold / Archive */}
      <ConfirmDialog
        open={!!confirmAction}
        onClose={() => setConfirmAction(null)}
        title={confirmAction?.label || ''}
        description="This action updates the lot status and records an entry in the local audit trail."
        confirmLabel={confirmAction?.label}
        danger={confirmAction?.status === 'archived'}
        requireReason
        onConfirm={(reason) => {
          if (!confirmAction) return;
          const res = setRawReceiptStatus(confirmAction.id, confirmAction.status, reason);
          if (!res.ok) return pushToast('Action blocked', 'error', res.error);
          pushToast(`Receipt marked ${confirmAction.status}`, 'success');
          setSelected(null);
        }}
      />
    </div>
  );
}
