import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useCoirStore } from '../../store/useCoirStore';
import { calculateSupplierBalance, deriveInventoryLots } from '../../domain/calculations';
import { exportRowsToCSV, exportRowsToExcel, triggerPrint } from '../../domain/exporters';
import { formatCurrency, formatWeight, safePercent } from '../../lib/utils';
import { Button, Card, Input, PageHeader, Tabs } from '../../components/ui/Primitives';

export function ReportsPage() {
  const { db, pushToast } = useCoirStore();
  const [tab, setTab] = useState<'production' | 'sales' | 'suppliers' | 'stock'>('production');
  const [dateFrom, setDateFrom] = useState('2026-11-01');
  const [dateTo, setDateTo] = useState('2027-01-31');

  const branchOk = (id: string) => db.activeBranchId === 'ALL' || id === db.activeBranchId;

  const prodRows = useMemo(
    () =>
      db.batches
        .filter((b) => branchOk(b.branchId) && b.status !== 'archived' && b.startDate >= dateFrom && b.startDate <= dateTo)
        .map((b) => ({
          Batch: b.batchCode,
          Lot: b.inputLotCode,
          Date: b.startDate,
          Grade: b.outputGrade,
          InputKg: b.recordedInputKg,
          OutputKg: b.recordedOutputKg,
          ByproductKg: b.recordedByproductKg,
          LossKg: b.lossKg,
          YieldPct: b.yieldPercent,
          ExpensesINR: b.batchExpenses,
          Status: b.status,
        })),
    [db.batches, db.activeBranchId, dateFrom, dateTo]
  );

  const salesRows = useMemo(() => {
    const buyerMap = new Map(db.buyers.map((b) => [b.id, b.name]));
    return db.invoices
      .filter((i) => branchOk(i.branchId) && !['archived', 'reversed', 'void'].includes(i.status) && i.invoiceDate >= dateFrom && i.invoiceDate <= dateTo)
      .map((i) => ({
        Invoice: i.invoiceNo,
        Date: i.invoiceDate,
        Buyer: buyerMap.get(i.buyerId) || i.buyerId,
        SubtotalINR: i.subtotal,
        TaxINR: i.taxTotal,
        GrandTotalINR: i.grandTotal,
        PaidINR: i.paidAmount + (i.depositAmount || 0),
        DueINR: i.dueAmount,
        EstMarginINR: i.estimatedMargin,
        Status: i.status,
      }));
  }, [db.invoices, db.buyers, db.activeBranchId, dateFrom, dateTo]);

  const supplierRows = useMemo(
    () =>
      db.suppliers
        .filter((s) => branchOk(s.branchId))
        .map((s) => {
          const bal = calculateSupplierBalance(s, db.rawReceipts);
          return {
            Supplier: s.name,
            Village: s.village,
            Material: s.materialFocus,
            OpeningINR: s.openingBalance,
            PurchasesINR: bal.totalPurchases,
            PaidINR: bal.totalPaid,
            BalanceDueINR: bal.balanceDue,
          };
        }),
    [db.suppliers, db.rawReceipts, db.activeBranchId]
  );

  const stockRows = useMemo(
    () =>
      deriveInventoryLots(db.stockMovements, db.catalogue, db.activeBranchId).map((l) => ({
        SKU: l.sku,
        Product: l.productName,
        PackID: l.balePackId,
        Lot: l.lotCode,
        Location: l.location,
        Unit: l.unit,
        Available: l.availableUnits,
        Reserved: l.reservedUnits,
        Dispatched: l.dispatchedUnits,
      })),
    [db.stockMovements, db.catalogue, db.activeBranchId]
  );

  const activeRows =
    tab === 'production' ? prodRows : tab === 'sales' ? salesRows : tab === 'suppliers' ? supplierRows : stockRows;

  const prodTotals = useMemo(() => {
    const inp = prodRows.reduce((s, r) => s + r.InputKg, 0);
    const out = prodRows.reduce((s, r) => s + r.OutputKg + r.ByproductKg, 0);
    const exp = prodRows.reduce((s, r) => s + r.ExpensesINR, 0);
    return { inp, out, exp, yieldPct: safePercent(out, inp) };
  }, [prodRows]);

  const salesTotals = useMemo(
    () => ({
      total: salesRows.reduce((s, r) => s + r.GrandTotalINR, 0),
      due: salesRows.reduce((s, r) => s + r.DueINR, 0),
      margin: salesRows.reduce((s, r) => s + r.EstMarginINR, 0),
    }),
    [salesRows]
  );

  const handleExport = (type: 'csv' | 'xlsx') => {
    const name = `leo-coirworks-report-${tab}`;
    if (type === 'csv') exportRowsToCSV(activeRows as Record<string, unknown>[], `${name}.csv`);
    else exportRowsToExcel(activeRows as Record<string, unknown>[], `${name}.xlsx`, tab);
    pushToast(`Exported ${activeRows.length} rows (${type.toUpperCase()})`, 'success');
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Report Centre"
        subtitle="Dynamic operational, yield, sales and ledger reports matching exact filtered rows on screen and in export files."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => handleExport('csv')}><Download className="h-3.5 w-3.5" /> CSV</Button>
            <Button variant="outline" size="sm" onClick={() => handleExport('xlsx')}><Download className="h-3.5 w-3.5" /> Excel</Button>
            <Button variant="outline" size="sm" onClick={triggerPrint}><Printer className="h-3.5 w-3.5" /> Print / PDF</Button>
          </>
        }
      />

      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label className="block text-[11px] font-medium text-coconut-600 dark:text-cream-200">From Date</label>
          <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="py-1.5 text-xs" />
        </div>
        <div className="space-y-1">
          <label className="block text-[11px] font-medium text-coconut-600 dark:text-cream-200">To Date</label>
          <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="py-1.5 text-xs" />
        </div>
      </div>

      <Tabs
        tabs={[
          { id: 'production', label: 'Production & Yield', count: prodRows.length },
          { id: 'sales', label: 'Sales & Margins', count: salesRows.length },
          { id: 'suppliers', label: 'Supplier Ledger', count: supplierRows.length },
          { id: 'stock', label: 'Stock Snapshot', count: stockRows.length },
        ]}
        active={tab}
        onChange={(id) => setTab(id as typeof tab)}
      />

      {tab === 'production' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card className="p-3.5"><div className="text-[11px] text-coconut-500">Total Input</div><div className="text-lg font-bold">{formatWeight(prodTotals.inp, 'mt')}</div></Card>
            <Card className="p-3.5"><div className="text-[11px] text-coconut-500">Recovered Output</div><div className="text-lg font-bold text-moss-700 dark:text-moss-300">{formatWeight(prodTotals.out, 'mt')}</div></Card>
            <Card className="p-3.5"><div className="text-[11px] text-coconut-500">Overall Yield</div><div className="text-lg font-bold">{prodTotals.yieldPct}%</div></Card>
            <Card className="p-3.5"><div className="text-[11px] text-coconut-500">Batch Expenses</div><div className="text-lg font-bold">{formatCurrency(prodTotals.exp)}</div></Card>
          </div>
          {prodRows.length > 0 && (
            <Card className="p-4 h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={prodRows}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="Batch" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="InputKg" fill="#8d5d39" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="OutputKg" fill="#456339" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          )}
        </div>
      )}

      {tab === 'sales' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Card className="p-3.5"><div className="text-[11px] text-coconut-500">Filtered Sales Total</div><div className="text-lg font-bold">{formatCurrency(salesTotals.total)}</div></Card>
          <Card className="p-3.5"><div className="text-[11px] text-coconut-500">Outstanding Due</div><div className="text-lg font-bold text-rose-600">{formatCurrency(salesTotals.due)}</div></Card>
          <Card className="p-3.5"><div className="text-[11px] text-coconut-500">Est. Margin</div><div className="text-lg font-bold text-moss-700 dark:text-moss-300">{formatCurrency(salesTotals.margin)}</div></Card>
        </div>
      )}

      {/* Underlying rows table */}
      <Card className="overflow-x-auto">
        {activeRows.length === 0 ? (
          <div className="p-8 text-center text-xs text-coconut-500">No records found in selected date/branch range.</div>
        ) : (
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="bg-cream-100/80 text-[11px] uppercase text-coconut-700 dark:bg-[#251d17] dark:text-cream-200">
              <tr>
                {Object.keys(activeRows[0]).map((key) => (
                  <th key={key} className="px-3 py-2.5 whitespace-nowrap">{key}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-coconut-100 dark:divide-coconut-800">
              {activeRows.map((row, idx) => (
                <tr key={idx} className="hover:bg-cream-50 dark:hover:bg-coconut-900/30">
                  {Object.values(row).map((val, i) => (
                    <td key={i} className="px-3 py-2 whitespace-nowrap tabular-nums">
                      {typeof val === 'number' ? val.toLocaleString('en-IN') : String(val)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
