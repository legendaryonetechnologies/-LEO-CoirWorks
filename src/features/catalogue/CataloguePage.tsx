import React, { useMemo, useState } from 'react';
import { Plus, Search, Download, LayoutGrid, Table2, Package, Copy, Archive } from 'lucide-react';
import { useCoirStore } from '../../store/useCoirStore';
import { MATERIAL_GRADES, PRODUCT_TYPES, PRODUCT_UNITS } from '../../domain/constants';
import { catalogueItemSchema } from '../../domain/validators';
import { hasPermission } from '../../domain/permissions';
import { exportRowsToCSV } from '../../domain/exporters';
import { CatalogueStatus, MaterialGrade, ProductCatalogueItem, ProductType, ProductUnit } from '../../types/domain';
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

export function CataloguePage() {
  const { db, pushToast, addCatalogueItem, updateCatalogueItem, duplicateCatalogueItem } = useCoirStore();
  const canCreate = hasPermission(db.activeRoleId, 'catalogue', 'create');
  const canEdit = hasPermission(db.activeRoleId, 'catalogue', 'edit');

  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ProductCatalogueItem | null>(null);
  const [selected, setSelected] = useState<ProductCatalogueItem | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    sku: '',
    name: '',
    productType: 'Fibre' as ProductType,
    grade: 'Grade A' as MaterialGrade,
    dimensionsOrPackSize: '30 kg compressed bale',
    packWeightKg: '30',
    unit: 'bale' as ProductUnit,
    pricePerUnit: '840',
    gstRatePercent: '5',
    revision: 'Rev 1.0',
    effectiveDate: todayISO(),
    status: 'active' as CatalogueStatus,
    description: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.catalogue.filter((c) => {
      if (statusFilter === 'ALL' && c.status === 'archived') return false;
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (typeFilter !== 'ALL' && c.productType !== typeFilter) return false;
      if (q) {
        return (
          c.sku.toLowerCase().includes(q) ||
          c.name.toLowerCase().includes(q) ||
          c.productType.toLowerCase().includes(q) ||
          c.dimensionsOrPackSize.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [db.catalogue, search, typeFilter, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      sku: `CW-NEW-${String(db.catalogue.length + 1).padStart(2, '0')}`,
      name: '',
      productType: 'Fibre',
      grade: 'Grade A',
      dimensionsOrPackSize: '30 kg compressed bale',
      packWeightKg: '30',
      unit: 'bale',
      pricePerUnit: '850',
      gstRatePercent: String(db.settings.defaultGstRate),
      revision: 'Rev 1.0',
      effectiveDate: todayISO(),
      status: 'active',
      description: '',
    });
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (item: ProductCatalogueItem) => {
    setEditing(item);
    setForm({
      sku: item.sku,
      name: item.name,
      productType: item.productType,
      grade: item.grade,
      dimensionsOrPackSize: item.dimensionsOrPackSize,
      packWeightKg: String(item.packWeightKg),
      unit: item.unit,
      pricePerUnit: String(item.pricePerUnit),
      gstRatePercent: String(item.gstRatePercent),
      revision: item.revision,
      effectiveDate: item.effectiveDate,
      status: item.status,
      description: item.description || '',
    });
    setErrors({});
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = catalogueItemSchema.safeParse({
      ...form,
      packWeightKg: Number(form.packWeightKg),
      pricePerUnit: Number(form.pricePerUnit),
      gstRatePercent: Number(form.gstRatePercent),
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
      const res = updateCatalogueItem(editing.id, parsed.data);
      if (!res.ok) return pushToast('Update blocked', 'error', res.error);
      pushToast('SKU updated', 'success', parsed.data.sku);
    } else {
      const res = addCatalogueItem(parsed.data);
      if (!res.ok) return pushToast('Cannot add SKU', 'error', res.error);
      pushToast('SKU created', 'success', parsed.data.sku);
    }
    setFormOpen(false);
  };

  const columns: ColumnDef<ProductCatalogueItem>[] = [
    {
      key: 'sku',
      label: 'SKU / Reference',
      sortable: true,
      sortValue: (c) => c.sku,
      render: (c) => (
        <div>
          <div className="font-mono text-xs font-bold">{c.sku}</div>
          <div className="text-[11px] text-coconut-500">{c.refNo} · {c.revision}</div>
        </div>
      ),
    },
    { key: 'name', label: 'Product Name', sortable: true, sortValue: (c) => c.name, render: (c) => <span className="font-medium">{c.name}</span> },
    { key: 'productType', label: 'Type', sortable: true, sortValue: (c) => c.productType, render: (c) => c.productType },
    { key: 'grade', label: 'Grade', render: (c) => c.grade },
    { key: 'pack', label: 'Dimensions / Pack', render: (c) => <div><div>{c.dimensionsOrPackSize}</div><div className="text-[10px] text-coconut-500">1 {c.unit} = {c.packWeightKg} kg</div></div> },
    { key: 'price', label: 'Price / Unit', align: 'right', sortable: true, sortValue: (c) => c.pricePerUnit, render: (c) => <div><div className="font-semibold">{formatCurrency(c.pricePerUnit)}</div><div className="text-[10px] text-coconut-500">per {c.unit} · {c.gstRatePercent}% tax</div></div> },
    { key: 'status', label: 'Status', render: (c) => <StatusBadge status={c.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (c) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {canCreate && <Button variant="ghost" size="sm" onClick={() => { duplicateCatalogueItem(c.id); pushToast('SKU duplicated as draft', 'info'); }}><Copy className="h-3.5 w-3.5" /></Button>}
          {canEdit && <Button variant="outline" size="sm" onClick={() => openEdit(c)}>Edit</Button>}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="02 · Product Catalogue"
        subtitle="Manage coir SKU variants, unit conversion factors (unit → kg), pricing and administrative revisions. No processing recipes stored."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => {
              exportRowsToCSV(filtered.map((c) => ({
                SKU: c.sku, Name: c.name, Type: c.productType, Grade: c.grade, Pack: c.dimensionsOrPackSize,
                WeightKgPerUnit: c.packWeightKg, Unit: c.unit, PriceINR: c.pricePerUnit, GstPercent: c.gstRatePercent,
                Revision: c.revision, Status: c.status,
              })), 'leo-coirworks-catalogue.csv');
              pushToast('Catalogue exported (CSV)', 'success');
            }}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            {canCreate && (
              <Button variant="moss" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" /> Add Product SKU
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-coconut-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search SKU, product name or pack size..." className="pl-8 py-1.5 text-xs" />
        </div>
        <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="w-36 py-1.5 text-xs">
          <option value="ALL">All Types</option>
          {PRODUCT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </Select>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-36 py-1.5 text-xs">
          <option value="ALL">Active / Draft</option>
          <option value="active">Active</option>
          <option value="draft">Draft</option>
          <option value="discontinued">Discontinued</option>
          <option value="archived">Archived</option>
        </Select>
        <div className="flex rounded-lg border border-coconut-200 bg-white p-0.5 dark:border-coconut-700 dark:bg-[#1e1813]">
          <button type="button" onClick={() => setViewMode('cards')} className={`rounded px-2 py-1 text-xs ${viewMode === 'cards' ? 'bg-moss-600 text-white' : 'text-coconut-600 dark:text-cream-200'}`}><LayoutGrid className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={() => setViewMode('table')} className={`rounded px-2 py-1 text-xs ${viewMode === 'table' ? 'bg-moss-600 text-white' : 'text-coconut-600 dark:text-cream-200'}`}><Table2 className="h-3.5 w-3.5" /></button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={<Package className="h-6 w-6" />} title="No catalogue SKUs found" description="Try clearing filters or add a new product variant." />
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <Card key={item.id} className="p-4 flex flex-col justify-between transition-all hover:border-moss-400">
              <div className="cursor-pointer" onClick={() => setSelected(item)}>
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded bg-coconut-100 px-2 py-0.5 font-mono text-[11px] font-bold text-coconut-800 dark:bg-coconut-900 dark:text-cream-200">
                    {item.sku}
                  </span>
                  <StatusBadge status={item.status} />
                </div>
                <h3 className="mt-2 text-sm font-semibold text-coconut-950 dark:text-cream-50">{item.name}</h3>
                <p className="mt-0.5 text-[11px] text-coconut-500">
                  {item.productType} · {item.grade} · {item.revision}
                </p>
                <div className="mt-3 rounded-lg bg-cream-50 p-2.5 text-xs dark:bg-[#17120e]">
                  <div className="flex justify-between">
                    <span className="text-coconut-500">Pack Size</span>
                    <span className="font-medium text-right">{item.dimensionsOrPackSize}</span>
                  </div>
                  <div className="mt-1 flex justify-between">
                    <span className="text-coconut-500">Unit Conversion</span>
                    <span className="font-medium">1 {item.unit} = {item.packWeightKg} kg</span>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-coconut-100 pt-2.5 dark:border-coconut-800">
                <div>
                  <div className="text-sm font-bold text-moss-700 dark:text-moss-300 tabular-nums">
                    {formatCurrency(item.pricePerUnit)}
                  </div>
                  <div className="text-[10px] text-coconut-500">
                    per {item.unit} · ₹{(item.pricePerUnit / item.packWeightKg).toFixed(2)}/kg
                  </div>
                </div>
                <div className="flex gap-1">
                  {canCreate && (
                    <Button variant="ghost" size="sm" onClick={() => { duplicateCatalogueItem(item.id); pushToast('Duplicated as draft', 'info'); }} title="Duplicate SKU">
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  {canEdit && (
                    <Button variant="outline" size="sm" onClick={() => openEdit(item)}>Edit</Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <DataTable rows={filtered} columns={columns} onRowClick={(c) => setSelected(c)} />
      )}

      {/* Create/Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit SKU — ${editing.sku}` : 'Add Product Catalogue SKU'}
        subtitle="Administrative product specification & unit conversion record."
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="moss" onClick={handleSave}>{editing ? 'Save Changes' : 'Create SKU'}</Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="SKU" required error={errors.sku}><Input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} /></Field>
          <Field label="Product Name" required error={errors.name}><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Brown Coir Fibre Bale (30 kg)" /></Field>
          <Field label="Product Type" required><Select value={form.productType} onChange={(e) => setForm({ ...form, productType: e.target.value as ProductType })}>{PRODUCT_TYPES.map((t) => <option key={t}>{t}</option>)}</Select></Field>
          <Field label="Grade" required><Select value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value as MaterialGrade })}>{MATERIAL_GRADES.map((g) => <option key={g}>{g}</option>)}</Select></Field>
          <Field label="Dimensions / Pack Size" required error={errors.dimensionsOrPackSize}><Input value={form.dimensionsOrPackSize} onChange={(e) => setForm({ ...form, dimensionsOrPackSize: e.target.value })} /></Field>
          <Field label="Unit Weight (kg per unit)" required error={errors.packWeightKg}><Input type="number" step="0.1" value={form.packWeightKg} onChange={(e) => setForm({ ...form, packWeightKg: e.target.value })} /></Field>
          <Field label="Unit" required><Select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value as ProductUnit })}>{PRODUCT_UNITS.map((u) => <option key={u}>{u}</option>)}</Select></Field>
          <Field label="Price per Unit (INR)" required error={errors.pricePerUnit}><Input type="number" step="0.5" value={form.pricePerUnit} onChange={(e) => setForm({ ...form, pricePerUnit: e.target.value })} /></Field>
          <Field label="Demo Tax Rate (%)" required error={errors.gstRatePercent}><Input type="number" step="0.5" value={form.gstRatePercent} onChange={(e) => setForm({ ...form, gstRatePercent: e.target.value })} /></Field>
          <Field label="Revision" required error={errors.revision}><Input value={form.revision} onChange={(e) => setForm({ ...form, revision: e.target.value })} /></Field>
          <Field label="Effective Date" required><Input type="date" value={form.effectiveDate} onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })} /></Field>
          <Field label="Status" required><Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as CatalogueStatus })}>
            <option value="active">Active</option><option value="draft">Draft</option><option value="discontinued">Discontinued</option><option value="archived">Archived</option>
          </Select></Field>
          <Field label="Description" className="sm:col-span-2"><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Manually entered administrative label notes (no process recipes)." /></Field>
        </form>
      </Modal>

      {/* Detail Drawer */}
      <Drawer
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? selected.name : ''}
        subtitle={selected ? `${selected.sku} · ${selected.revision}` : ''}
        footer={
          selected && canEdit && (
            <>
              <Button variant="outline" size="sm" onClick={() => { openEdit(selected); setSelected(null); }}>Edit SKU</Button>
              {selected.status !== 'archived' && (
                <Button variant="danger" size="sm" onClick={() => {
                  const res = updateCatalogueItem(selected.id, { status: 'archived' });
                  if (!res.ok) return pushToast('Cannot archive SKU', 'error', res.error);
                  pushToast('SKU archived', 'info', selected.sku);
                  setSelected(null);
                }}>
                  <Archive className="h-3.5 w-3.5" /> Archive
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
              <div><div className="text-coconut-500">Product Type</div><div className="font-semibold">{selected.productType}</div></div>
              <div><div className="text-coconut-500">Grade</div><div className="font-semibold">{selected.grade}</div></div>
              <div><div className="text-coconut-500">Pack Size</div><div className="font-semibold">{selected.dimensionsOrPackSize}</div></div>
              <div><div className="text-coconut-500">Conversion</div><div className="font-semibold">1 {selected.unit} = {selected.packWeightKg} kg</div></div>
              <div><div className="text-coconut-500">Unit Price</div><div className="font-semibold">{formatCurrency(selected.pricePerUnit)} ({selected.gstRatePercent}% demo tax)</div></div>
              <div><div className="text-coconut-500">Effective Date</div><div className="font-semibold">{formatDate(selected.effectiveDate)}</div></div>
            </div>
            {selected.description && (
              <div className="rounded-lg bg-cream-100/70 p-3 dark:bg-[#17120e]">{selected.description}</div>
            )}
            <div className="rounded-lg border border-dashed border-coconut-200 p-3 text-coconut-500 dark:border-coconut-800">
              Note: Product catalogue stores administrative specifications, pricing, and unit conversions only. No manufacturing recipes or machine settings are stored.
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
