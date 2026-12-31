import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Scale,
  Boxes,
  Factory,
  TrendingUp,
  PackageCheck,
  Truck,
  ArrowRight,
  AlertTriangle,
  Bot,
  Plus,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useCoirStore } from '../../store/useCoirStore';
import { deriveInventoryLots } from '../../domain/calculations';
import { formatCurrencyCompact, formatDate, formatWeight, isOverdue, safePercent } from '../../lib/utils';
import { Button, Card, KpiCard, PageHeader, StatusBadge } from '../../components/ui/Primitives';

const GRADE_COLORS = ['#456339', '#8d5d39', '#d0ab6c', '#9ca3af'];

export function DashboardPage() {
  const { db } = useCoirStore();
  const navigate = useNavigate();
  const branchId = db.activeBranchId;

  const scoped = useMemo(() => {
    const match = (id: string) => branchId === 'ALL' || id === branchId;
    return {
      receipts: db.rawReceipts.filter((r) => match(r.branchId) && r.status !== 'archived'),
      batches: db.batches.filter((b) => match(b.branchId) && b.status !== 'archived'),
      qa: db.qualityRecords.filter((q) => match(q.branchId) && q.status !== 'archived'),
      orders: db.orders.filter((o) => match(o.branchId) && o.status !== 'archived'),
      invoices: db.invoices.filter((i) => match(i.branchId) && i.status !== 'archived' && i.status !== 'reversed'),
      lots: deriveInventoryLots(db.stockMovements, db.catalogue, branchId),
    };
  }, [db, branchId]);

  const totalRawKg = scoped.receipts.reduce((s, r) => s + r.netWeightKg, 0);
  const totalConsumedKg = scoped.receipts.reduce((s, r) => s + r.consumedWeightKg, 0);
  const totalStockUnits = scoped.lots.reduce((s, l) => s + Math.max(0, l.availableUnits), 0);
  const totalReservedUnits = scoped.lots.reduce((s, l) => s + Math.max(0, l.reservedUnits), 0);

  const activeBatches = scoped.batches.filter((b) => ['planned', 'in_progress', 'awaiting_qa'].includes(b.status));
  const totalInputKg = scoped.batches.reduce((s, b) => s + b.recordedInputKg, 0);
  const totalOutputKg = scoped.batches.reduce((s, b) => s + b.recordedOutputKg + b.recordedByproductKg, 0);
  const avgYield = safePercent(totalOutputKg, totalInputKg);

  const releasedOutputKg = scoped.qa
    .filter((q) => q.status === 'released' || q.status === 'approved')
    .reduce((s, q) => s + q.acceptedWeightKg, 0);
  const dispatchOrders = scoped.orders.filter((o) => o.status === 'dispatched' || o.status === 'delivered');

  const gradeChartData = useMemo(() => {
    const map: Record<string, number> = { 'Grade A': 0, 'Grade B': 0, 'Grade C': 0, Mixed: 0 };
    scoped.batches.forEach((b) => {
      map[b.outputGrade] = (map[b.outputGrade] || 0) + b.recordedOutputKg;
    });
    return Object.entries(map)
      .filter(([, v]) => v > 0)
      .map(([name, value]) => ({ name, value: Math.round(value) }));
  }, [scoped.batches]);

  const batchChartData = useMemo(
    () =>
      scoped.batches.slice(0, 7).map((b) => ({
        name: b.batchCode,
        Input: b.recordedInputKg,
        Output: b.recordedOutputKg,
        Byproduct: b.recordedByproductKg,
      })),
    [scoped.batches]
  );

  const pendingQa = scoped.qa.filter((q) => q.status === 'pending_review' || q.status === 'hold' || q.status === 'rework');
  const overdueOrders = scoped.orders.filter((o) => isOverdue(o.dueDate, o.status));
  const overdueInvoices = scoped.invoices.filter((i) => i.dueAmount > 0 && isOverdue(i.dueDate, i.status));
  const holds = scoped.receipts.filter((r) => r.status === 'hold');

  const totalSalesValue = scoped.invoices.reduce((s, i) => s + i.grandTotal, 0);
  const outstandingReceivable = scoped.invoices.reduce((s, i) => s + i.dueAmount, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Coir Unit Operations Dashboard"
        subtitle={
          branchId === 'ALL'
            ? `Combined view across ${db.branches.length} Tamil Nadu demo units · All KPIs dynamically derived from local store`
            : `Scoped to ${db.branches.find((b) => b.id === branchId)?.name || branchId} · Real-time local state`
        }
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => navigate('/assistant')}>
              <Bot className="h-3.5 w-3.5" /> Ask Local Assistant
            </Button>
            <Button variant="moss" size="sm" onClick={() => navigate('/raw-materials')}>
              <Plus className="h-3.5 w-3.5" /> Receive Husk Lot
            </Button>
          </>
        }
      />

      {/* Primary KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <KpiCard
          label="Raw Receipts"
          value={formatWeight(totalRawKg, 'mt')}
          hint={`${scoped.receipts.length} slips · ${formatWeight(Math.max(0, totalRawKg - totalConsumedKg), 'mt')} left`}
          icon={<Scale className="h-4 w-4" />}
          tone="coconut"
          onClick={() => navigate('/raw-materials')}
        />
        <KpiCard
          label="Fibre / Pith Stock"
          value={`${totalStockUnits.toLocaleString('en-IN')} u`}
          hint={`${totalReservedUnits.toLocaleString('en-IN')} units reserved`}
          icon={<Boxes className="h-4 w-4" />}
          tone="moss"
          onClick={() => navigate('/orders')}
        />
        <KpiCard
          label="Work Orders"
          value={activeBatches.length}
          hint={`${scoped.batches.length} total recorded batches`}
          icon={<Factory className="h-4 w-4" />}
          tone="amber"
          onClick={() => navigate('/production')}
        />
        <KpiCard
          label="Recorded Yield"
          value={`${avgYield}%`}
          hint={`${Math.round(totalOutputKg)} / ${Math.round(totalInputKg)} kg`}
          icon={<TrendingUp className="h-4 w-4" />}
          tone="moss"
          onClick={() => navigate('/reports')}
        />
        <KpiCard
          label="Grade Output"
          value={formatWeight(releasedOutputKg, 'mt')}
          hint={`${scoped.qa.filter((q) => q.status === 'released').length} packs released`}
          icon={<PackageCheck className="h-4 w-4" />}
          tone="coconut"
          onClick={() => navigate('/quality')}
        />
        <KpiCard
          label="Dispatches"
          value={dispatchOrders.length}
          hint={`${formatCurrencyCompact(totalSalesValue)} invoiced`}
          icon={<Truck className="h-4 w-4" />}
          tone={overdueOrders.length > 0 ? 'rose' : 'moss'}
          onClick={() => navigate('/sales')}
        />
      </div>

      {/* End-to-End Workflow Strip */}
      <Card className="p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-coconut-700 dark:text-cream-200">
              End-to-End Lot Flow
            </h2>
            <p className="text-[11px] text-coconut-500 dark:text-coconut-300">
              Click any stage to open the live workspace and continue the operational sequence.
            </p>
          </div>
          <span className="hidden text-[11px] font-medium text-moss-700 sm:inline dark:text-moss-300">
            Receivable Due: {formatCurrencyCompact(outstandingReceivable)}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-6">
          {[
            { step: '1', label: 'Receive Husk Lot', stat: `${scoped.receipts.length} lots`, to: '/raw-materials' },
            { step: '2', label: 'Work Record', stat: `${scoped.batches.length} batches`, to: '/production' },
            { step: '3', label: 'Output & Loss', stat: `${avgYield}% yield`, to: '/production' },
            { step: '4', label: 'Grade & Pack', stat: `${scoped.qa.length} packs`, to: '/quality' },
            { step: '5', label: 'Allocate Order', stat: `${scoped.orders.length} orders`, to: '/orders' },
            { step: '6', label: 'Invoice & Reconcile', stat: `${scoped.invoices.length} invoices`, to: '/sales' },
          ].map((s) => (
            <button
              key={s.step}
              type="button"
              onClick={() => navigate(s.to)}
              className="group flex items-center justify-between rounded-lg border border-coconut-200/80 bg-cream-50/80 px-3 py-2 text-left transition-all hover:border-moss-500 hover:bg-moss-50/60 dark:border-coconut-800 dark:bg-[#17120e] dark:hover:border-moss-500"
            >
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase text-moss-700 dark:text-moss-400">
                  Step {s.step}
                </div>
                <div className="truncate text-xs font-semibold text-coconut-950 dark:text-cream-100">
                  {s.label}
                </div>
                <div className="text-[11px] text-coconut-500 dark:text-coconut-300">{s.stat}</div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-coconut-400 transition-transform group-hover:translate-x-0.5 group-hover:text-moss-600" />
            </button>
          ))}
        </div>
      </Card>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-4 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-coconut-950 dark:text-cream-50">
                Batch Mass Reconciliation (kg)
              </h2>
              <p className="text-[11px] text-coconut-500 dark:text-coconut-300">
                Recorded input vs. primary output and recovered by-product per batch
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/production')}>
              Open Batches
            </Button>
          </div>
          {batchChartData.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-xs text-coconut-500">
              No batches recorded in this branch scope.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={batchChartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5d4c0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#6f462d' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#6f462d' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#fefcf8',
                      borderColor: '#d3b695',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="Input" fill="#8d5d39" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Output" fill="#456339" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Byproduct" fill="#d0ab6c" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-4">
          <div className="mb-3">
            <h2 className="text-sm font-semibold text-coconut-950 dark:text-cream-50">
              Output by Grade (kg)
            </h2>
            <p className="text-[11px] text-coconut-500 dark:text-coconut-300">
              Share of recorded primary batch output
            </p>
          </div>
          {gradeChartData.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-xs text-coconut-500">
              No output data yet.
            </div>
          ) : (
            <>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={gradeChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={44}
                      outerRadius={70}
                      paddingAngle={2}
                    >
                      {gradeChartData.map((_, i) => (
                        <Cell key={i} fill={GRADE_COLORS[i % GRADE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: number) => `${val.toLocaleString('en-IN')} kg`}
                      contentStyle={{ borderRadius: '8px', fontSize: '12px' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 space-y-1.5">
                {gradeChartData.map((d, i) => (
                  <div key={d.name} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-coconut-700 dark:text-cream-200">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: GRADE_COLORS[i % GRADE_COLORS.length] }}
                      />
                      {d.name}
                    </span>
                    <span className="font-semibold tabular-nums text-coconut-950 dark:text-cream-50">
                      {d.value.toLocaleString('en-IN')} kg
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>
      </div>

      {/* Actionable Queues & Lot Lineage Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Exceptions & Pending Queue */}
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-coconut-950 dark:text-cream-50">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Exceptions & Pending Reviews ({pendingQa.length + overdueOrders.length + overdueInvoices.length + holds.length})
            </h2>
          </div>
          <div className="space-y-2">
            {holds.map((r) => (
              <div
                key={r.id}
                onClick={() => navigate('/raw-materials')}
                className="flex cursor-pointer items-center justify-between rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs hover:border-rose-400 dark:border-rose-900/60 dark:bg-rose-950/30"
              >
                <div>
                  <div className="font-semibold text-rose-900 dark:text-rose-200">
                    Raw Hold: {r.lotCode}
                  </div>
                  <div className="text-[11px] text-rose-700 dark:text-rose-300">
                    {r.materialLabel} · {formatWeight(r.netWeightKg)}
                  </div>
                </div>
                <StatusBadge status="hold" />
              </div>
            ))}
            {overdueOrders.map((o) => (
              <div
                key={o.id}
                onClick={() => navigate('/orders')}
                className="flex cursor-pointer items-center justify-between rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs hover:border-rose-400 dark:border-rose-900/60 dark:bg-rose-950/30"
              >
                <div>
                  <div className="font-semibold text-rose-900 dark:text-rose-200">
                    Overdue Order: {o.orderNo}
                  </div>
                  <div className="text-[11px] text-rose-700 dark:text-rose-300">
                    Due {formatDate(o.dueDate)} · {formatCurrencyCompact(o.grandTotal)}
                  </div>
                </div>
                <StatusBadge status={o.status} />
              </div>
            ))}
            {overdueInvoices.map((inv) => (
              <div
                key={inv.id}
                onClick={() => navigate('/sales')}
                className="flex cursor-pointer items-center justify-between rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs hover:border-amber-400 dark:border-amber-900/60 dark:bg-amber-950/30"
              >
                <div>
                  <div className="font-semibold text-amber-900 dark:text-amber-200">
                    Overdue Invoice: {inv.invoiceNo}
                  </div>
                  <div className="text-[11px] text-amber-700 dark:text-amber-300">
                    Due {formatDate(inv.dueDate)} · Balance {formatCurrencyCompact(inv.dueAmount)}
                  </div>
                </div>
                <StatusBadge status={inv.status} />
              </div>
            ))}
            {pendingQa.map((q) => (
              <div
                key={q.id}
                onClick={() => navigate('/quality')}
                className="flex cursor-pointer items-center justify-between rounded-lg border border-coconut-200 bg-cream-50 px-3 py-2 text-xs hover:border-moss-400 dark:border-coconut-800 dark:bg-[#17120e]"
              >
                <div>
                  <div className="font-semibold text-coconut-950 dark:text-cream-100">
                    QA Review: {q.balePackId} ({q.refNo})
                  </div>
                  <div className="text-[11px] text-coconut-500 dark:text-coconut-300">
                    {q.quantityUnits} {q.unit} · {q.location}
                  </div>
                </div>
                <StatusBadge status={q.status} />
              </div>
            ))}
            {pendingQa.length + overdueOrders.length + overdueInvoices.length + holds.length === 0 && (
              <p className="py-6 text-center text-xs text-coconut-500">
                No exceptions or pending reviews in this view.
              </p>
            )}
          </div>
        </Card>

        {/* Active Lot Cards */}
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-coconut-950 dark:text-cream-50">
              Recent Lot Cards
            </h2>
            <Button variant="ghost" size="sm" onClick={() => navigate('/raw-materials')}>
              View Register
            </Button>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {scoped.receipts.slice(0, 4).map((r) => {
              const sup = db.suppliers.find((s) => s.id === r.supplierId);
              const pct = safePercent(r.consumedWeightKg, r.netWeightKg);
              return (
                <div
                  key={r.id}
                  onClick={() => navigate('/raw-materials')}
                  className="cursor-pointer rounded-lg border border-coconut-200/90 bg-cream-50/70 p-3 transition-colors hover:border-moss-400 dark:border-coconut-800 dark:bg-[#17120e]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-coconut-900 dark:text-cream-100">
                      {r.lotCode}
                    </span>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="mt-1 truncate text-xs font-medium text-coconut-800 dark:text-cream-200">
                    {r.materialLabel}
                  </p>
                  <p className="truncate text-[11px] text-coconut-500 dark:text-coconut-300">
                    {sup?.name || 'Supplier'} · {r.grade}
                  </p>
                  <div className="mt-2.5">
                    <div className="flex justify-between text-[10px] text-coconut-600 dark:text-coconut-300">
                      <span>Consumed {pct}%</span>
                      <span>{formatWeight(r.netWeightKg)}</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-coconut-200/80 dark:bg-coconut-800">
                      <div
                        className="h-full rounded-full bg-moss-600 transition-all"
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
