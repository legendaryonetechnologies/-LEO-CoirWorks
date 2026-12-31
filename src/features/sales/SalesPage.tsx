import { useMemo, useState } from 'react';
import { Download, Printer, IndianRupee, RotateCcw, ReceiptIndianRupee } from 'lucide-react';
import { useCoirStore } from '../../store/useCoirStore';
import { hasPermission } from '../../domain/permissions';
import { exportRowsToCSV, exportRowsToExcel, triggerPrint } from '../../domain/exporters';
import { PaymentEntry, SalesInvoice } from '../../types/domain';
import { DataTable, ColumnDef } from '../../components/ui/DataTable';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { BrandLogo } from '../../components/ui/Logo';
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
} from '../../components/ui/Primitives';
import { formatCurrency, formatDate, isOverdue, todayISO } from '../../lib/utils';

export function SalesPage() {
  const { db, pushToast, recordInvoicePayment, reverseInvoice } = useCoirStore();
  const canEdit = hasPermission(db.activeRoleId, 'sales', 'edit');
  const canApprove = hasPermission(db.activeRoleId, 'sales', 'approve');

  const [selected, setSelected] = useState<SalesInvoice | null>(null);
  const [payModal, setPayModal] = useState<SalesInvoice | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<PaymentEntry['mode']>('Bank Transfer (Demo)');
  const [payNote, setPayNote] = useState('');
  const [reverseTarget, setReverseTarget] = useState<SalesInvoice | null>(null);

  const buyerMap = useMemo(() => new Map(db.buyers.map((b) => [b.id, b])), [db.buyers]);
  const orderMap = useMemo(() => new Map(db.orders.map((o) => [o.id, o])), [db.orders]);
  const branchMap = useMemo(() => new Map(db.branches.map((b) => [b.id, b])), [db.branches]);

  const invoices = useMemo(
    () => db.invoices.filter((inv) => db.activeBranchId === 'ALL' || inv.branchId === db.activeBranchId),
    [db.invoices, db.activeBranchId]
  );

  const activeInvoices = invoices.filter((i) => i.status !== 'reversed' && i.status !== 'void' && i.status !== 'archived');
  const totalInvoiced = activeInvoices.reduce((s, i) => s + i.grandTotal, 0);
  const totalPaid = activeInvoices.reduce((s, i) => s + i.paidAmount + (i.depositAmount || 0), 0);
  const totalDue = activeInvoices.reduce((s, i) => s + i.dueAmount, 0);
  const totalMargin = activeInvoices.reduce((s, i) => s + i.estimatedMargin, 0);

  const totalSupplierDue = useMemo(() => {
    const receipts = db.rawReceipts.filter((r) => (db.activeBranchId === 'ALL' || r.branchId === db.activeBranchId) && r.status !== 'archived');
    return receipts.reduce((s, r) => s + Math.max(0, r.totalCost - r.paidAmount), 0);
  }, [db.rawReceipts, db.activeBranchId]);

  const columns: ColumnDef<SalesInvoice>[] = [
    {
      key: 'invoiceNo',
      label: 'Invoice / Order',
      sortable: true,
      sortValue: (i) => i.invoiceNo,
      render: (i) => (
        <div>
          <div className="font-mono text-xs font-bold">{i.invoiceNo}</div>
          <div className="text-[11px] text-coconut-500">Order {orderMap.get(i.orderId)?.orderNo || i.orderId}</div>
        </div>
      ),
    },
    {
      key: 'buyer',
      label: 'Buyer',
      render: (i) => <div><div className="font-medium">{buyerMap.get(i.buyerId)?.name}</div><div className="text-[10px] text-coconut-500">{branchMap.get(i.branchId)?.code}</div></div>,
    },
    {
      key: 'date',
      label: 'Date / Due',
      sortable: true,
      sortValue: (i) => i.invoiceDate,
      render: (i) => {
        const overdue = i.dueAmount > 0 && isOverdue(i.dueDate, i.status);
        return (
          <div>
            <div>{formatDate(i.invoiceDate)}</div>
            <div className={`text-[10px] ${overdue ? 'font-semibold text-rose-600' : 'text-coconut-500'}`}>
              Due {formatDate(i.dueDate)}{overdue ? ' (Overdue)' : ''}
            </div>
          </div>
        );
      },
    },
    { key: 'total', label: 'Grand Total', align: 'right', sortable: true, sortValue: (i) => i.grandTotal, render: (i) => <span className="font-semibold tabular-nums">{formatCurrency(i.grandTotal)}</span> },
    { key: 'paid', label: 'Paid', align: 'right', render: (i) => <span className="text-moss-700 dark:text-moss-300 tabular-nums">{formatCurrency(i.paidAmount + (i.depositAmount || 0))}</span> },
    { key: 'due', label: 'Due', align: 'right', render: (i) => <span className={`font-semibold tabular-nums ${i.dueAmount > 0 ? 'text-rose-600' : 'text-coconut-400'}`}>{formatCurrency(i.dueAmount)}</span> },
    { key: 'margin', label: 'Est. Margin', align: 'right', render: (i) => <span className="tabular-nums">{formatCurrency(i.estimatedMargin)}</span> },
    { key: 'status', label: 'Status', render: (i) => <StatusBadge status={i.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (i) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="sm" onClick={() => setSelected(i)}>View</Button>
          {canEdit && i.dueAmount > 0 && !['reversed', 'void', 'archived'].includes(i.status) && (
            <Button variant="moss" size="sm" onClick={() => { setPayModal(i); setPayAmount(String(i.dueAmount)); }}>Pay</Button>
          )}
        </div>
      ),
    },
  ];

  const handleExport = (type: 'csv' | 'xlsx') => {
    const rows = invoices.map((i) => ({
      InvoiceNo: i.invoiceNo,
      OrderNo: orderMap.get(i.orderId)?.orderNo || '',
      Buyer: buyerMap.get(i.buyerId)?.name || '',
      InvoiceDate: i.invoiceDate,
      DueDate: i.dueDate,
      SubtotalINR: i.subtotal,
      TaxINR: i.taxTotal,
      ExtraChargesINR: i.extraCharges,
      GrandTotalINR: i.grandTotal,
      PaidINR: i.paidAmount,
      DepositINR: i.depositAmount,
      DueINR: i.dueAmount,
      BatchExpensesINR: i.batchExpensesAllocated,
      EstMarginINR: i.estimatedMargin,
      Status: i.status,
      DemoDocument: 'YES',
    }));
    if (type === 'csv') exportRowsToCSV(rows, 'leo-coirworks-invoices.csv');
    else exportRowsToExcel(rows, 'leo-coirworks-invoices.xlsx', 'Invoices');
    pushToast(`Exported ${rows.length} invoices (${type.toUpperCase()})`, 'success');
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="06 · Sales, Costs & Invoices"
        subtitle="Demo GST-style invoices, payment reconciliation, deposits, supplier balances, and recorded batch margin estimates."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => handleExport('csv')}><Download className="h-3.5 w-3.5" /> CSV</Button>
            <Button variant="outline" size="sm" onClick={() => handleExport('xlsx')}><Download className="h-3.5 w-3.5" /> Excel</Button>
          </>
        }
      />

      {/* Financial Summary Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Card className="p-3.5"><div className="text-[11px] uppercase text-coconut-500">Total Invoiced</div><div className="mt-1 text-lg font-bold tabular-nums">{formatCurrency(totalInvoiced)}</div></Card>
        <Card className="p-3.5"><div className="text-[11px] uppercase text-coconut-500">Collected + Deposits</div><div className="mt-1 text-lg font-bold text-moss-700 dark:text-moss-300 tabular-nums">{formatCurrency(totalPaid)}</div></Card>
        <Card className="p-3.5"><div className="text-[11px] uppercase text-coconut-500">Buyer Due</div><div className="mt-1 text-lg font-bold text-rose-600 tabular-nums">{formatCurrency(totalDue)}</div></Card>
        <Card className="p-3.5"><div className="text-[11px] uppercase text-coconut-500">Supplier Balance</div><div className="mt-1 text-lg font-bold text-amber-700 dark:text-amber-300 tabular-nums">{formatCurrency(totalSupplierDue)}</div></Card>
        <Card className="p-3.5"><div className="text-[11px] uppercase text-coconut-500">Recorded Margin Est.</div><div className="mt-1 text-lg font-bold text-moss-700 dark:text-moss-300 tabular-nums">{formatCurrency(totalMargin)}</div></Card>
      </div>

      <DataTable
        rows={invoices}
        columns={columns}
        onRowClick={(i) => setSelected(i)}
        emptyState={<EmptyState icon={<ReceiptIndianRupee className="h-6 w-6" />} title="No invoices yet" description="Issue a demo invoice from a confirmed or dispatched order in Stock & Orders." />}
      />

      {/* Printable Invoice Drawer */}
      <Drawer
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `Invoice ${selected.invoiceNo}` : ''}
        subtitle="DEMO DOCUMENT — Synthetic local data only, not a statutory GST tax invoice."
        footer={
          selected && (
            <>
              <Button variant="outline" size="sm" onClick={triggerPrint}><Printer className="h-3.5 w-3.5" /> Print / PDF</Button>
              {canEdit && selected.dueAmount > 0 && !['reversed', 'void'].includes(selected.status) && (
                <Button variant="moss" size="sm" onClick={() => { setPayModal(selected); setPayAmount(String(selected.dueAmount)); }}>
                  <IndianRupee className="h-3.5 w-3.5" /> Record Payment
                </Button>
              )}
              {canApprove && !['reversed', 'void', 'archived'].includes(selected.status) && (
                <Button variant="danger" size="sm" onClick={() => setReverseTarget(selected)}>
                  <RotateCcw className="h-3.5 w-3.5" /> Reverse Invoice
                </Button>
              )}
            </>
          )
        }
      >
        {selected && (
          <div className="space-y-4 text-xs">
            {/* Printable Header */}
            <div className="flex items-start justify-between border-b border-coconut-200 pb-3 dark:border-coconut-800">
              <div className="flex items-center gap-2.5">
                <BrandLogo />
                <div>
                  <div className="text-sm font-bold text-coconut-950 dark:text-cream-50">{db.settings.companyName}</div>
                  <div className="text-[11px] text-coconut-500">GSTIN (Demo): {selected.gstinDemo}</div>
                  <div className="text-[10px] text-moss-700 dark:text-moss-300">Powered by Legendary One</div>
                </div>
              </div>
              <div className="text-right">
                <div className="font-mono text-sm font-bold">{selected.invoiceNo}</div>
                <div className="text-[11px] text-coconut-500">Date: {formatDate(selected.invoiceDate)}</div>
                <div className="mt-1"><StatusBadge status={selected.status} /></div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-[10px] uppercase text-coconut-500">Billed To</div>
                <div className="font-semibold">{buyerMap.get(selected.buyerId)?.name}</div>
                <div className="text-[11px] text-coconut-500">{buyerMap.get(selected.buyerId)?.city}</div>
                <div className="text-[10px] text-coconut-400">GSTIN (Demo): {buyerMap.get(selected.buyerId)?.gstinDemo}</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase text-coconut-500">Branch / Unit</div>
                <div className="font-semibold">{branchMap.get(selected.branchId)?.name}</div>
                <div className="text-[11px] text-coconut-500">Due: {formatDate(selected.dueDate)}</div>
              </div>
            </div>

            <div className="rounded-lg border border-coconut-200 overflow-hidden dark:border-coconut-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-cream-100 dark:bg-[#251d17]">
                  <tr><th className="px-3 py-2">Item / Pack</th><th className="px-3 py-2 text-right">Qty</th><th className="px-3 py-2 text-right">Rate</th><th className="px-3 py-2 text-right">Tax</th><th className="px-3 py-2 text-right">Total</th></tr>
                </thead>
                <tbody>
                  {selected.items.map((it) => (
                    <tr key={it.id} className="border-t border-coconut-100 dark:border-coconut-800">
                      <td className="px-3 py-2"><div className="font-medium">{it.productName}</div><div className="text-[10px] text-coconut-500">{it.sku} · {it.balePackId}</div></td>
                      <td className="px-3 py-2 text-right">{it.quantityUnits} {it.unit}</td>
                      <td className="px-3 py-2 text-right">{formatCurrency(it.ratePerUnit)}</td>
                      <td className="px-3 py-2 text-right">{it.taxPercent}%</td>
                      <td className="px-3 py-2 text-right font-semibold">{formatCurrency(it.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-lg bg-cream-50 p-3 space-y-1 text-right dark:bg-[#17120e]">
              <div>Taxable Subtotal: <strong>{formatCurrency(selected.subtotal)}</strong></div>
              <div>{selected.gstLabel}: <strong>{formatCurrency(selected.taxTotal)}</strong></div>
              <div>Extra Charges: <strong>{formatCurrency(selected.extraCharges)}</strong></div>
              <div className="border-t border-coconut-200 pt-1 text-sm font-bold dark:border-coconut-700">Grand Total: {formatCurrency(selected.grandTotal)}</div>
              <div className="text-moss-700 dark:text-moss-300">Paid: {formatCurrency(selected.paidAmount)} · Deposit: {formatCurrency(selected.depositAmount)}</div>
              <div className="text-rose-600 font-bold">Balance Due: {formatCurrency(selected.dueAmount)}</div>
            </div>

            <div className="rounded-lg border border-dashed border-coconut-300 p-2.5 text-[11px] text-coconut-500 dark:border-coconut-700">
              {db.settings.printFooterNote}
            </div>

            {selected.payments.length > 0 && (
              <div>
                <h3 className="mb-1.5 font-semibold">Payment History</h3>
                <div className="space-y-1.5">
                  {selected.payments.map((p) => (
                    <div key={p.id} className="flex items-center justify-between rounded border border-coconut-200 px-3 py-2 dark:border-coconut-800">
                      <div><span className="font-mono font-semibold">{p.refNo}</span> · {formatDate(p.date)} · {p.mode}</div>
                      <span className="font-bold text-moss-700 dark:text-moss-300">{formatCurrency(p.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* Record Payment Modal */}
      <Modal
        open={!!payModal}
        onClose={() => setPayModal(null)}
        title={`Record Demo Payment — ${payModal?.invoiceNo || ''}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setPayModal(null)}>Cancel</Button>
            <Button variant="moss" onClick={() => {
              if (!payModal) return;
              const res = recordInvoicePayment(payModal.id, {
                date: todayISO(),
                amount: Number(payAmount),
                mode: payMode,
                note: payNote,
              });
              if (!res.ok) return pushToast('Payment rejected', 'error', res.error);
              pushToast('Payment recorded', 'success', formatCurrency(Number(payAmount)));
              setPayModal(null);
              setSelected(null);
              setPayNote('');
            }}>
              Save Payment
            </Button>
          </>
        }
      >
        {payModal && (
          <div className="space-y-3 text-xs">
            <p>Balance due: <strong>{formatCurrency(payModal.dueAmount)}</strong></p>
            <Field label="Amount (INR)" required><Input type="number" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} /></Field>
            <Field label="Mode (Simulated)"><Select value={payMode} onChange={(e) => setPayMode(e.target.value as PaymentEntry['mode'])}>
              <option>Bank Transfer (Demo)</option><option>UPI (Demo)</option><option>Cheque (Demo)</option><option>Cash (Demo)</option>
            </Select></Field>
            <Field label="Note"><Input value={payNote} onChange={(e) => setPayNote(e.target.value)} placeholder="Optional reference note" /></Field>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!reverseTarget}
        onClose={() => setReverseTarget(null)}
        title={`Reverse Invoice ${reverseTarget?.invoiceNo || ''}`}
        description="Reversing keeps the original record for audit history instead of deleting it."
        confirmLabel="Reverse Invoice"
        danger
        requireReason
        onConfirm={(reason) => {
          if (!reverseTarget) return;
          const res = reverseInvoice(reverseTarget.id, reason);
          if (!res.ok) return pushToast('Reversal failed', 'error', res.error);
          pushToast('Invoice reversed', 'warning', reverseTarget.invoiceNo);
          setSelected(null);
        }}
      />
    </div>
  );
}
