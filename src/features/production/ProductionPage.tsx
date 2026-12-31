import React, { useMemo, useState } from 'react';
import { Plus, Search, Download, Kanban, Table2, Factory, CheckCircle2, AlertOctagon } from 'lucide-react';
import { useCoirStore } from '../../store/useCoirStore';
import { MATERIAL_GRADES } from '../../domain/constants';
import { calculateBatchMassBalance } from '../../domain/calculations';
import { productionBatchSchema } from '../../domain/validators';
import { hasPermission } from '../../domain/permissions';
import { exportRowsToCSV } from '../../domain/exporters';
import { MaterialGrade, ProductionBatch } from '../../types/domain';
import { DataTable, ColumnDef } from '../../components/ui/DataTable';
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
  Textarea,
} from '../../components/ui/Primitives';
import { formatCurrency, formatDate, todayISO } from '../../lib/utils';

const KANBAN_COLS: Array<{ status: ProductionBatch['status']; label: string }> = [
  { status: 'planned', label: 'Planned' },
  { status: 'in_progress', label: 'In Progress' },
  { status: 'awaiting_qa', label: 'Awaiting QA' },
  { status: 'hold', label: 'On Hold' },
  { status: 'completed', label: 'Completed' },
];

export function ProductionPage() {
  const { db, pushToast, addProductionBatch, updateProductionBatch, setBatchStatus } = useCoirStore();
  const canCreate = hasPermission(db.activeRoleId, 'production', 'create');
  const canEdit = hasPermission(db.activeRoleId, 'production', 'edit');
  const canApprove = hasPermission(db.activeRoleId, 'production', 'approve');

  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ProductionBatch | null>(null);
  const [selected, setSelected] = useState<ProductionBatch | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const availableReceipts = useMemo(
    () =>
      db.rawReceipts.filter(
        (r) =>
          (db.activeBranchId === 'ALL' || r.branchId === db.activeBranchId) &&
          !['hold', 'archived', 'exhausted'].includes(r.status) &&
          r.netWeightKg - r.consumedWeightKg > 0
      ),
    [db.rawReceipts, db.activeBranchId]
  );

  const [form, setForm] = useState({
    branchId: db.activeBranchId === 'ALL' ? db.branches[0]?.id || 'BR-POL' : db.activeBranchId,
    batchCode: '',
    inputReceiptId: availableReceipts[0]?.id || db.rawReceipts[0]?.id || '',
    targetProductId: db.catalogue[0]?.id || '',
    outputGrade: 'Grade A' as MaterialGrade,
    machineLabel: 'Unit-DF1 (Label)',
    recordedInputKg: '1000',
    recordedOutputKg: '550',
    recordedByproductKg: '320',
    shift: 'Morning' as ProductionBatch['shift'],
    staffId: db.staff[4]?.id || db.staff[0]?.id || '',
    startDate: todayISO(),
    endDate: '',
    batchExpenses: '4500',
    notes: '',
  });

  const productMap = useMemo(() => new Map(db.catalogue.map((c) => [c.id, c])), [db.catalogue]);
  const staffMap = useMemo(() => new Map(db.staff.map((s) => [s.id, s])), [db.staff]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.batches.filter((b) => {
      if (db.activeBranchId !== 'ALL' && b.branchId !== db.activeBranchId) return false;
      if (statusFilter === 'ALL' && b.status === 'archived') return false;
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      if (q) {
        return (
          b.batchCode.toLowerCase().includes(q) ||
          b.refNo.toLowerCase().includes(q) ||
          b.inputLotCode.toLowerCase().includes(q) ||
          b.machineLabel.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [db.batches, db.activeBranchId, statusFilter, search]);

  const liveBalance = calculateBatchMassBalance(
    Number(form.recordedInputKg) || 0,
    Number(form.recordedOutputKg) || 0,
    Number(form.recordedByproductKg) || 0
  );

  const openCreate = () => {
    setEditing(null);
    const firstAvail = availableReceipts[0] || db.rawReceipts[0];
    setForm({
      branchId: firstAvail?.branchId || db.branches[0]?.id || 'BR-POL',
      batchCode: `B-CW-${String(db.batches.length + 10)}`,
      inputReceiptId: firstAvail?.id || '',
      targetProductId: db.catalogue[0]?.id || '',
      outputGrade: 'Grade A',
      machineLabel: 'Unit-DF1 (Label)',
      recordedInputKg: '1000',
      recordedOutputKg: '560',
      recordedByproductKg: '320',
      shift: 'Morning',
      staffId: db.staff[4]?.id || db.staff[0]?.id || '',
      startDate: todayISO(),
      endDate: '',
      batchExpenses: '4200',
      notes: '',
    });
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (b: ProductionBatch) => {
    setEditing(b);
    setForm({
      branchId: b.branchId,
      batchCode: b.batchCode,
      inputReceiptId: b.inputReceiptId,
      targetProductId: b.targetProductId,
      outputGrade: b.outputGrade,
      machineLabel: b.machineLabel,
      recordedInputKg: String(b.recordedInputKg),
      recordedOutputKg: String(b.recordedOutputKg),
      recordedByproductKg: String(b.recordedByproductKg),
      shift: b.shift,
      staffId: b.staffId,
      startDate: b.startDate,
      endDate: b.endDate || '',
      batchExpenses: String(b.batchExpenses),
      notes: b.notes || '',
    });
    setErrors({});
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = productionBatchSchema.safeParse({
      ...form,
      recordedInputKg: Number(form.recordedInputKg),
      recordedOutputKg: Number(form.recordedOutputKg),
      recordedByproductKg: Number(form.recordedByproductKg),
      batchExpenses: Number(form.batchExpenses),
      endDate: form.endDate || undefined,
    });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      parsed.error.issues.forEach((i) => {
        errs[String(i.path[0])] = i.message;
      });
      setErrors(errs);
      return;
    }

    if (editing) {
      const res = updateProductionBatch(editing.id, parsed.data);
      if (!res.ok) return pushToast('Update blocked', 'error', res.error);
      pushToast('Batch updated', 'success', editing.batchCode);
    } else {
      const res = addProductionBatch({ ...parsed.data, status: 'awaiting_qa' });
      if (!res.ok) return pushToast('Cannot create batch', 'error', res.error);
      pushToast('Batch recorded', 'success', `${res.data?.batchCode} · Yield ${res.data?.yieldPercent}%`);
    }
    setFormOpen(false);
  };

  const columns: ColumnDef<ProductionBatch>[] = [
    {
      key: 'batchCode',
      label: 'Batch / Ref',
      sortable: true,
      sortValue: (b) => b.batchCode,
      render: (b) => (
        <div>
          <div className="font-mono text-xs font-bold">{b.batchCode}</div>
          <div className="text-[11px] text-coconut-500">{b.refNo} · {b.machineLabel}</div>
        </div>
      ),
    },
    {
      key: 'inputLot',
      label: 'Input Lot',
      sortable: true,
      sortValue: (b) => b.inputLotCode,
      render: (b) => (
        <div>
          <div className="font-mono font-medium">{b.inputLotCode}</div>
          <div className="text-[11px] text-coconut-500">{productMap.get(b.targetProductId)?.sku}</div>
        </div>
      ),
    },
    {
      key: 'inputKg',
      label: 'Input (kg)',
      align: 'right',
      sortable: true,
      sortValue: (b) => b.recordedInputKg,
      render: (b) => `${b.recordedInputKg.toLocaleString('en-IN')} kg`,
    },
    {
      key: 'outputKg',
      label: 'Output + Byprod',
      align: 'right',
      sortable: true,
      sortValue: (b) => b.recordedOutputKg,
      render: (b) => (
        <div className="tabular-nums">
          <div className="font-semibold text-moss-700 dark:text-moss-300">{b.recordedOutputKg.toLocaleString('en-IN')} kg ({b.outputGrade})</div>
          <div className="text-[10px] text-coconut-500">+{b.recordedByproductKg.toLocaleString('en-IN')} kg by-product</div>
        </div>
      ),
    },
    {
      key: 'loss',
      label: 'Loss / Yield',
      align: 'right',
      sortable: true,
      sortValue: (b) => b.yieldPercent,
      render: (b) => (
        <div className="tabular-nums">
          <div className="font-semibold">{b.yieldPercent}%</div>
          <div className="text-[10px] text-rose-600 dark:text-rose-400">Loss {b.lossKg} kg</div>
        </div>
      ),
    },
    {
      key: 'shift',
      label: 'Shift / Staff',
      render: (b) => <div><div>{b.shift}</div><div className="text-[10px] text-coconut-500">{staffMap.get(b.staffId)?.name || '—'}</div></div>,
    },
    { key: 'status', label: 'Status', render: (b) => <StatusBadge status={b.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (b) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="sm" onClick={() => setSelected(b)}>View</Button>
          {canEdit && b.status !== 'archived' && <Button variant="outline" size="sm" onClick={() => openEdit(b)}>Edit</Button>}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="03 · Production Batches"
        subtitle="Mass reconciliation of recorded input lot weight, primary output, by-product recovery and loss. No machine operating settings."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => {
              exportRowsToCSV(filtered.map((b) => ({
                Batch: b.batchCode, Ref: b.refNo, InputLot: b.inputLotCode, TargetSKU: productMap.get(b.targetProductId)?.sku || '',
                InputKg: b.recordedInputKg, OutputKg: b.recordedOutputKg, ByproductKg: b.recordedByproductKg,
                LossKg: b.lossKg, YieldPercent: b.yieldPercent, Shift: b.shift, ExpensesINR: b.batchExpenses, Status: b.status,
              })), 'leo-coirworks-batches.csv');
              pushToast('Production batches exported', 'success');
            }}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            {canCreate && (
              <Button variant="moss" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" /> New Work Batch
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-coconut-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search batch code, input lot or machine label..." className="pl-8 py-1.5 text-xs" />
        </div>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-36 py-1.5 text-xs">
          <option value="ALL">Active Batches</option>
          <option value="planned">Planned</option>
          <option value="in_progress">In Progress</option>
          <option value="awaiting_qa">Awaiting QA</option>
          <option value="completed">Completed</option>
          <option value="hold">Hold</option>
          <option value="cancelled">Cancelled</option>
        </Select>
        <div className="flex rounded-lg border border-coconut-200 bg-white p-0.5 dark:border-coconut-700 dark:bg-[#1e1813]">
          <button type="button" onClick={() => setViewMode('table')} className={`rounded px-2 py-1 text-xs ${viewMode === 'table' ? 'bg-moss-600 text-white' : 'text-coconut-600 dark:text-cream-200'}`}><Table2 className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={() => setViewMode('kanban')} className={`rounded px-2 py-1 text-xs ${viewMode === 'kanban' ? 'bg-moss-600 text-white' : 'text-coconut-600 dark:text-cream-200'}`}><Kanban className="h-3.5 w-3.5" /></button>
        </div>
      </div>

      {viewMode === 'table' ? (
        <DataTable
          rows={filtered}
          columns={columns}
          onRowClick={(b) => setSelected(b)}
          emptyState={<EmptyState icon={<Factory className="h-6 w-6" />} title="No production batches found" description="Create a work record linked to a received raw material lot." />}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 lg:grid-cols-5">
          {KANBAN_COLS.map((col) => {
            const items = filtered.filter((b) => b.status === col.status);
            return (
              <div key={col.status} className="rounded-xl border border-coconut-200/80 bg-cream-100/60 p-2.5 dark:border-coconut-800 dark:bg-[#17120e]">
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-coconut-800 dark:text-cream-100">{col.label}</span>
                  <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-bold text-coconut-700 dark:bg-coconut-900 dark:text-cream-200">
                    {items.length}
                  </span>
                </div>
                <div className="space-y-2">
                  {items.map((b) => (
                    <Card key={b.id} className="cursor-pointer p-2.5 hover:border-moss-400">
                      <div onClick={() => setSelected(b)}>
                        <div className="font-mono text-xs font-bold">{b.batchCode}</div>
                        <div className="text-[11px] text-coconut-500">{b.inputLotCode}</div>
                        <div className="mt-1.5 flex justify-between text-[11px]">
                          <span>{b.recordedInputKg} → {b.recordedOutputKg} kg</span>
                          <span className="font-semibold text-moss-700 dark:text-moss-300">{b.yieldPercent}%</span>
                        </div>
                      </div>
                    </Card>
                  ))}
                  {items.length === 0 && <p className="py-4 text-center text-[11px] text-coconut-400">Empty</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create/Edit Batch Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Batch ${editing.batchCode}` : 'Create Production Work Batch'}
        subtitle="Consumed weight is deducted from the selected input raw material lot automatically."
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="moss" onClick={handleSave}>{editing ? 'Save Changes' : 'Save Batch'}</Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Batch Code" required error={errors.batchCode}><Input value={form.batchCode} onChange={(e) => setForm({ ...form, batchCode: e.target.value })} /></Field>
          <Field label="Input Lot Receipt" required error={errors.inputReceiptId}>
            <Select
              value={form.inputReceiptId}
              disabled={!!editing}
              onChange={(e) => {
                const r = db.rawReceipts.find((x) => x.id === e.target.value);
                setForm({ ...form, inputReceiptId: e.target.value, branchId: r?.branchId || form.branchId });
              }}
            >
              {(editing ? db.rawReceipts : availableReceipts).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.lotCode} — Avail {Math.max(0, r.netWeightKg - r.consumedWeightKg)} kg ({r.materialLabel})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Target Product SKU" required><Select value={form.targetProductId} onChange={(e) => setForm({ ...form, targetProductId: e.target.value })}>
            {db.catalogue.filter((c) => c.status !== 'archived').map((c) => <option key={c.id} value={c.id}>{c.sku} — {c.name}</option>)}
          </Select></Field>
          <Field label="Output Grade" required><Select value={form.outputGrade} onChange={(e) => setForm({ ...form, outputGrade: e.target.value as MaterialGrade })}>{MATERIAL_GRADES.map((g) => <option key={g}>{g}</option>)}</Select></Field>
          <Field label="Machine / Line Label" required error={errors.machineLabel}><Input value={form.machineLabel} onChange={(e) => setForm({ ...form, machineLabel: e.target.value })} /></Field>
          <Field label="Assigned Staff" required><Select value={form.staffId} onChange={(e) => setForm({ ...form, staffId: e.target.value })}>
            {db.staff.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.designation})</option>)}
          </Select></Field>
          <Field label="Recorded Input Weight (kg)" required error={errors.recordedInputKg}><Input type="number" step="0.1" value={form.recordedInputKg} onChange={(e) => setForm({ ...form, recordedInputKg: e.target.value })} /></Field>
          <Field label="Primary Output Weight (kg)" required error={errors.recordedOutputKg}><Input type="number" step="0.1" value={form.recordedOutputKg} onChange={(e) => setForm({ ...form, recordedOutputKg: e.target.value })} /></Field>
          <Field label="By-product Recovery (kg)" error={errors.recordedByproductKg}><Input type="number" step="0.1" value={form.recordedByproductKg} onChange={(e) => setForm({ ...form, recordedByproductKg: e.target.value })} /></Field>
          <Field label="Batch Expenses (INR)" error={errors.batchExpenses}><Input type="number" value={form.batchExpenses} onChange={(e) => setForm({ ...form, batchExpenses: e.target.value })} /></Field>
          <Field label="Shift"><Select value={form.shift} onChange={(e) => setForm({ ...form, shift: e.target.value as ProductionBatch['shift'] })}><option>Morning</option><option>Afternoon</option><option>Night</option></Select></Field>
          <Field label="Start Date" required><Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></Field>
          <div className={`sm:col-span-2 rounded-lg border p-3 text-xs flex flex-wrap justify-between gap-2 ${liveBalance.isValid ? 'border-moss-200 bg-moss-50/70 dark:border-moss-800 dark:bg-moss-950/30' : 'border-rose-300 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/30'}`}>
            <span>Total Recovered: <strong>{liveBalance.totalRecoveredKg} kg</strong></span>
            <span>Process Loss: <strong className={liveBalance.lossKg < 0 ? 'text-rose-600' : ''}>{liveBalance.lossKg} kg</strong></span>
            <span>Recorded Yield: <strong>{liveBalance.yieldPercent}%</strong></span>
          </div>
          <Field label="Notes" className="sm:col-span-2"><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Shift reconciliation notes (no machine settings)." /></Field>
        </form>
      </Modal>

      {/* Batch Detail Drawer */}
      <Drawer
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `Batch ${selected.batchCode}` : ''}
        subtitle={selected ? `${selected.refNo} · Input Lot ${selected.inputLotCode}` : ''}
        footer={
          selected && (
            <>
              {canEdit && selected.status !== 'completed' && selected.status !== 'cancelled' && (
                <Button variant="moss" size="sm" onClick={() => { setBatchStatus(selected.id, 'awaiting_qa'); setSelected({ ...selected, status: 'awaiting_qa' }); pushToast('Sent to QA queue', 'success'); }}>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Send to QA
                </Button>
              )}
              {canApprove && selected.status !== 'hold' && selected.status !== 'cancelled' && (
                <Button variant="outline" size="sm" onClick={() => { setBatchStatus(selected.id, 'hold', 'Placed on manual hold'); setSelected({ ...selected, status: 'hold' }); pushToast('Batch placed on hold', 'warning'); }}>
                  <AlertOctagon className="h-3.5 w-3.5" /> Hold
                </Button>
              )}
            </>
          )
        }
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <StatusBadge status={selected.status} />
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-coconut-200 p-3 dark:border-coconut-800">
              <div><div className="text-coconut-500">Input Lot</div><div className="font-mono font-bold">{selected.inputLotCode}</div></div>
              <div><div className="text-coconut-500">Target SKU</div><div className="font-semibold">{productMap.get(selected.targetProductId)?.name}</div></div>
              <div><div className="text-coconut-500">Input Weight</div><div className="font-semibold tabular-nums">{selected.recordedInputKg} kg</div></div>
              <div><div className="text-coconut-500">Output / By-product</div><div className="font-semibold tabular-nums text-moss-700 dark:text-moss-300">{selected.recordedOutputKg} / {selected.recordedByproductKg} kg</div></div>
              <div><div className="text-coconut-500">Loss / Yield</div><div className="font-semibold tabular-nums">{selected.lossKg} kg / {selected.yieldPercent}%</div></div>
              <div><div className="text-coconut-500">Batch Expenses</div><div className="font-semibold tabular-nums">{formatCurrency(selected.batchExpenses)}</div></div>
              <div><div className="text-coconut-500">Shift & Staff</div><div className="font-semibold">{selected.shift} · {staffMap.get(selected.staffId)?.name}</div></div>
              <div><div className="text-coconut-500">Start / End Date</div><div className="font-semibold">{formatDate(selected.startDate)} → {formatDate(selected.endDate)}</div></div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
