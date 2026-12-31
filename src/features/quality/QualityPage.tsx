import React, { useMemo, useState } from 'react';
import { Plus, Search, Download, ClipboardCheck, CheckCircle2, AlertOctagon, RotateCcw } from 'lucide-react';
import { useCoirStore } from '../../store/useCoirStore';
import { MATERIAL_GRADES } from '../../domain/constants';
import { qualityRecordSchema } from '../../domain/validators';
import { hasPermission } from '../../domain/permissions';
import { exportRowsToCSV } from '../../domain/exporters';
import { MaterialGrade, QualityPackingRecord } from '../../types/domain';
import { DataTable, ColumnDef } from '../../components/ui/DataTable';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import {
  Button,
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
import { formatDate, todayISO } from '../../lib/utils';

export function QualityPage() {
  const { db, pushToast, addQualityRecord, transitionQualityStatus } = useCoirStore();
  const canCreate = hasPermission(db.activeRoleId, 'quality', 'create');
  const canApprove = hasPermission(db.activeRoleId, 'quality', 'approve');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<QualityPackingRecord | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ id: string; status: QualityPackingRecord['status']; label: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const batchMap = useMemo(() => new Map(db.batches.map((b) => [b.id, b])), [db.batches]);
  const productMap = useMemo(() => new Map(db.catalogue.map((c) => [c.id, c])), [db.catalogue]);
  const staffMap = useMemo(() => new Map(db.staff.map((s) => [s.id, s])), [db.staff]);

  const [form, setForm] = useState({
    batchId: db.batches[0]?.id || '',
    balePackId: '',
    inspectionDate: todayISO(),
    inspectionNote: 'Manual visual check & bale weight verification recorded.',
    acceptedWeightKg: '600',
    rejectedWeightKg: '0',
    grade: 'Grade A' as MaterialGrade,
    quantityUnits: '20',
    reviewerId: db.staff[5]?.id || db.staff[0]?.id || '',
    releaseRef: '',
    location: db.settings.defaultLocationNames[0] || 'Bay A — Fibre Store',
    status: 'pending_review' as QualityPackingRecord['status'],
    reworkReason: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.qualityRecords.filter((rec) => {
      if (db.activeBranchId !== 'ALL' && rec.branchId !== db.activeBranchId) return false;
      if (statusFilter === 'ALL' && rec.status === 'archived') return false;
      if (statusFilter !== 'ALL' && rec.status !== statusFilter) return false;
      if (q) {
        const batch = batchMap.get(rec.batchId)?.batchCode.toLowerCase() || '';
        return (
          rec.refNo.toLowerCase().includes(q) ||
          rec.balePackId.toLowerCase().includes(q) ||
          rec.inspectionNote.toLowerCase().includes(q) ||
          batch.includes(q)
        );
      }
      return true;
    });
  }, [db.qualityRecords, db.activeBranchId, statusFilter, search, batchMap]);

  const openCreate = () => {
    const firstBatch = db.batches.find((b) => b.status === 'awaiting_qa' || b.status === 'in_progress') || db.batches[0];
    const prod = firstBatch ? productMap.get(firstBatch.targetProductId) : undefined;
    const estUnits = prod && firstBatch ? Math.max(1, Math.floor(firstBatch.recordedOutputKg / prod.packWeightKg)) : 10;
    setForm({
      batchId: firstBatch?.id || '',
      balePackId: `BP-${String(db.qualityRecords.length + 101)}A`,
      inspectionDate: todayISO(),
      inspectionNote: 'Manual visual check & bale weight verification recorded.',
      acceptedWeightKg: String(firstBatch?.recordedOutputKg || 500),
      rejectedWeightKg: '0',
      grade: firstBatch?.outputGrade || 'Grade A',
      quantityUnits: String(estUnits),
      reviewerId: db.staff[5]?.id || db.staff[0]?.id || '',
      releaseRef: `REL-${110 + db.qualityRecords.length}`,
      location: db.settings.defaultLocationNames[0] || 'Bay A — Fibre Store',
      status: 'pending_review',
      reworkReason: '',
    });
    setErrors({});
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = qualityRecordSchema.safeParse({
      ...form,
      acceptedWeightKg: Number(form.acceptedWeightKg),
      rejectedWeightKg: Number(form.rejectedWeightKg),
      quantityUnits: Number(form.quantityUnits),
    });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      parsed.error.issues.forEach((i) => {
        errs[String(i.path[0])] = i.message;
      });
      setErrors(errs);
      return;
    }
    const batch = batchMap.get(parsed.data.batchId);
    const prod = batch ? productMap.get(batch.targetProductId) : undefined;
    if (!batch || !prod) return pushToast('Invalid batch selected', 'error');

    const res = addQualityRecord({
      ...parsed.data,
      branchId: batch.branchId,
      productId: prod.id,
      unit: prod.unit,
      status: form.status,
    });
    if (!res.ok) return pushToast('Cannot save QA record', 'error', res.error);
    pushToast(
      form.status === 'released' ? 'Pack released to stock' : 'QA record saved',
      'success',
      `${res.data?.balePackId} (${res.data?.quantityUnits} ${prod.unit})`
    );
    setFormOpen(false);
  };

  const columns: ColumnDef<QualityPackingRecord>[] = [
    {
      key: 'pack',
      label: 'Bale / Pack ID',
      sortable: true,
      sortValue: (q) => q.balePackId,
      render: (q) => (
        <div>
          <div className="font-mono text-xs font-bold">{q.balePackId}</div>
          <div className="text-[11px] text-coconut-500">{q.refNo} · {q.releaseRef}</div>
        </div>
      ),
    },
    {
      key: 'batch',
      label: 'Batch / SKU',
      render: (q) => (
        <div>
          <div className="font-mono font-medium">{batchMap.get(q.batchId)?.batchCode || q.batchId}</div>
          <div className="text-[11px] text-coconut-500">{productMap.get(q.productId)?.sku}</div>
        </div>
      ),
    },
    {
      key: 'weights',
      label: 'Accepted / Rejected (kg)',
      align: 'right',
      sortable: true,
      sortValue: (q) => q.acceptedWeightKg,
      render: (q) => (
        <div className="tabular-nums">
          <div className="font-semibold text-moss-700 dark:text-moss-300">{q.acceptedWeightKg} kg</div>
          {q.rejectedWeightKg > 0 && <div className="text-[10px] text-rose-600">Rej: {q.rejectedWeightKg} kg</div>}
        </div>
      ),
    },
    {
      key: 'qty',
      label: 'Packed Qty',
      align: 'right',
      render: (q) => <span className="font-semibold tabular-nums">{q.quantityUnits} {q.unit}</span>,
    },
    { key: 'grade', label: 'Grade', render: (q) => q.grade },
    { key: 'location', label: 'Bay / Location', render: (q) => <span className="text-[11px]">{q.location}</span> },
    { key: 'status', label: 'Status', render: (q) => <StatusBadge status={q.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (q) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="sm" onClick={() => setSelected(q)}>Review</Button>
          {canApprove && q.status !== 'released' && q.status !== 'rejected' && (
            <Button
              variant="moss"
              size="sm"
              onClick={() => {
                const res = transitionQualityStatus(q.id, 'released', 'Released via QA review queue');
                if (!res.ok) return pushToast('Release blocked', 'error', res.error);
                pushToast('Released to inventory', 'success', `${q.balePackId} (+${q.quantityUnits} ${q.unit})`);
              }}
            >
              Release
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="04 · Quality & Packing"
        subtitle="Entered QA disposition records, bale/pack IDs, hold/rework tracking, and atomic release into warehouse stock."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => {
              exportRowsToCSV(filtered.map((q) => ({
                Ref: q.refNo, BalePackId: q.balePackId, Batch: batchMap.get(q.batchId)?.batchCode || q.batchId,
                AcceptedKg: q.acceptedWeightKg, RejectedKg: q.rejectedWeightKg, Grade: q.grade,
                Quantity: q.quantityUnits, Unit: q.unit, Location: q.location, Status: q.status,
              })), 'leo-coirworks-quality.csv');
              pushToast('QA records exported (CSV)', 'success');
            }}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            {canCreate && (
              <Button variant="moss" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" /> Record Inspection & Pack
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-coconut-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search bale ID, batch code, ref or notes..." className="pl-8 py-1.5 text-xs" />
        </div>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-40 py-1.5 text-xs">
          <option value="ALL">All Active QA</option>
          <option value="pending_review">Pending Review</option>
          <option value="approved">Approved</option>
          <option value="released">Released</option>
          <option value="hold">Hold</option>
          <option value="rework">Rework</option>
          <option value="rejected">Rejected</option>
        </Select>
      </div>

      <DataTable
        rows={filtered}
        columns={columns}
        onRowClick={(q) => setSelected(q)}
        emptyState={<EmptyState icon={<ClipboardCheck className="h-6 w-6" />} title="No QA records found" description="Create an inspection & packing record linked to a production batch." />}
      />

      {/* Create Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title="Record Quality Review & Packing"
        subtitle="Manual QA disposition only — releasing a pack immediately posts available stock to the chosen warehouse bay."
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="moss" onClick={handleSave}>Save QA Record</Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Production Batch" required error={errors.batchId}>
            <Select
              value={form.batchId}
              onChange={(e) => {
                const b = batchMap.get(e.target.value);
                const prod = b ? productMap.get(b.targetProductId) : undefined;
                const estUnits = prod && b ? Math.max(1, Math.floor(b.recordedOutputKg / prod.packWeightKg)) : 10;
                setForm({
                  ...form,
                  batchId: e.target.value,
                  acceptedWeightKg: String(b?.recordedOutputKg || 0),
                  grade: b?.outputGrade || 'Grade A',
                  quantityUnits: String(estUnits),
                });
              }}
            >
              {db.batches.filter((b) => b.status !== 'archived' && b.status !== 'cancelled').map((b) => (
                <option key={b.id} value={b.id}>{b.batchCode} — Lot {b.inputLotCode} ({b.recordedOutputKg} kg)</option>
              ))}
            </Select>
          </Field>
          <Field label="Bale / Pack ID" required error={errors.balePackId}><Input value={form.balePackId} onChange={(e) => setForm({ ...form, balePackId: e.target.value })} /></Field>
          <Field label="Accepted Weight (kg)" required error={errors.acceptedWeightKg}><Input type="number" step="0.1" value={form.acceptedWeightKg} onChange={(e) => setForm({ ...form, acceptedWeightKg: e.target.value })} /></Field>
          <Field label="Rejected Weight (kg)" error={errors.rejectedWeightKg}><Input type="number" step="0.1" value={form.rejectedWeightKg} onChange={(e) => setForm({ ...form, rejectedWeightKg: e.target.value })} /></Field>
          <Field label="Packed Quantity (units)" required error={errors.quantityUnits}><Input type="number" value={form.quantityUnits} onChange={(e) => setForm({ ...form, quantityUnits: e.target.value })} /></Field>
          <Field label="Grade"><Select value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value as MaterialGrade })}>{MATERIAL_GRADES.map((g) => <option key={g}>{g}</option>)}</Select></Field>
          <Field label="Reviewer" required><Select value={form.reviewerId} onChange={(e) => setForm({ ...form, reviewerId: e.target.value })}>{db.staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
          <Field label="Release Ref" required error={errors.releaseRef}><Input value={form.releaseRef} onChange={(e) => setForm({ ...form, releaseRef: e.target.value })} /></Field>
          <Field label="Warehouse Bay / Location" required><Select value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })}>{db.settings.defaultLocationNames.map((l) => <option key={l}>{l}</option>)}</Select></Field>
          <Field label="Initial Disposition"><Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as QualityPackingRecord['status'] })}>
            <option value="pending_review">Pending Review</option>
            <option value="released">Approve & Release to Stock</option>
            <option value="hold">Hold</option>
            <option value="rework">Rework</option>
          </Select></Field>
          <Field label="Inspection Date"><Input type="date" value={form.inspectionDate} onChange={(e) => setForm({ ...form, inspectionDate: e.target.value })} /></Field>
          <Field label="Entered Inspection Note" required className="sm:col-span-2" error={errors.inspectionNote}>
            <Textarea value={form.inspectionNote} onChange={(e) => setForm({ ...form, inspectionNote: e.target.value })} />
          </Field>
        </form>
      </Modal>

      {/* Detail Review Drawer */}
      <Drawer
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `Pack ${selected.balePackId}` : ''}
        subtitle={selected ? `${selected.refNo} · Inspected ${formatDate(selected.inspectionDate)}` : ''}
        footer={
          selected && canApprove && selected.status !== 'released' && (
            <>
              <Button variant="outline" size="sm" onClick={() => setConfirmAction({ id: selected.id, status: 'rework', label: 'Mark Rework' })}>
                <RotateCcw className="h-3.5 w-3.5" /> Rework
              </Button>
              <Button variant="outline" size="sm" onClick={() => setConfirmAction({ id: selected.id, status: 'hold', label: 'Place on Hold' })}>
                <AlertOctagon className="h-3.5 w-3.5" /> Hold
              </Button>
              <Button variant="moss" size="sm" onClick={() => {
                const res = transitionQualityStatus(selected.id, 'released', 'Approved & released');
                if (!res.ok) return pushToast('Cannot release', 'error', res.error);
                pushToast('Pack released to inventory', 'success', selected.balePackId);
                setSelected({ ...selected, status: 'released' });
              }}>
                <CheckCircle2 className="h-3.5 w-3.5" /> Approve & Release
              </Button>
            </>
          )
        }
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <StatusBadge status={selected.status} />
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-coconut-200 p-3 dark:border-coconut-800">
              <div><div className="text-coconut-500">Linked Batch</div><div className="font-mono font-bold">{batchMap.get(selected.batchId)?.batchCode}</div></div>
              <div><div className="text-coconut-500">SKU</div><div className="font-semibold">{productMap.get(selected.productId)?.name}</div></div>
              <div><div className="text-coconut-500">Accepted / Rejected</div><div className="font-semibold tabular-nums">{selected.acceptedWeightKg} / {selected.rejectedWeightKg} kg</div></div>
              <div><div className="text-coconut-500">Packed Quantity</div><div className="font-semibold tabular-nums">{selected.quantityUnits} {selected.unit}</div></div>
              <div><div className="text-coconut-500">Reviewer</div><div className="font-semibold">{staffMap.get(selected.reviewerId)?.name || '—'}</div></div>
              <div><div className="text-coconut-500">Bay Location</div><div className="font-semibold">{selected.location}</div></div>
            </div>
            <div className="rounded-lg bg-cream-100/70 p-3 dark:bg-[#17120e]">
              <div className="font-semibold text-coconut-800 dark:text-cream-200">Inspection Note</div>
              <p className="mt-1 text-coconut-700 dark:text-cream-200">{selected.inspectionNote}</p>
            </div>
            {selected.reworkReason && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950/30">
                <div className="font-semibold text-amber-800 dark:text-amber-200">Hold / Rework Note</div>
                <p className="mt-1">{selected.reworkReason}</p>
              </div>
            )}
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={!!confirmAction}
        onClose={() => setConfirmAction(null)}
        title={confirmAction?.label || ''}
        description="Enter a brief note for the manual QA hold/rework log."
        confirmLabel={confirmAction?.label}
        requireReason
        onConfirm={(reason) => {
          if (!confirmAction) return;
          const res = transitionQualityStatus(confirmAction.id, confirmAction.status, reason);
          if (!res.ok) return pushToast('Action failed', 'error', res.error);
          pushToast(`QA status updated to ${confirmAction.status}`, 'warning');
          setSelected(null);
        }}
      />
    </div>
  );
}
