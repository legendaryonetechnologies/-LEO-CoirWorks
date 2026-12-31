import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, Send, ArrowRight, Info } from 'lucide-react';
import { useCoirStore } from '../../store/useCoirStore';
import { deriveInventoryLots } from '../../domain/calculations';
import { formatCurrency, formatWeight, isOverdue, safePercent } from '../../lib/utils';
import { Button, Card, Input, PageHeader } from '../../components/ui/Primitives';

interface AssistantReply {
  question: string;
  answer: string;
  filterNote: string;
  items?: Array<{ label: string; meta: string; to: string }>;
}

const SUGGESTIONS = [
  'Show overdue orders and invoices',
  'What is our total raw material stock and holds?',
  'Summarize current production yield and active batches',
  'Which packs are on QA hold or pending review?',
  'What is our available finished stock by bay?',
  'Show total buyer dues and supplier balances',
];

export function AssistantPage() {
  const { db } = useCoirStore();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [history, setHistory] = useState<AssistantReply[]>([]);

  const branchLabel =
    db.activeBranchId === 'ALL'
      ? `All Branches (${db.branches.length})`
      : db.branches.find((b) => b.id === db.activeBranchId)?.name || db.activeBranchId;

  const runQuery = (raw: string) => {
    const q = raw.trim();
    if (!q) return;
    const lower = q.toLowerCase();
    const match = (id: string) => db.activeBranchId === 'ALL' || id === db.activeBranchId;

    const receipts = db.rawReceipts.filter((r) => match(r.branchId) && r.status !== 'archived');
    const batches = db.batches.filter((b) => match(b.branchId) && b.status !== 'archived');
    const qa = db.qualityRecords.filter((x) => match(x.branchId) && x.status !== 'archived');
    const orders = db.orders.filter((o) => match(o.branchId) && o.status !== 'archived');
    const invoices = db.invoices.filter((i) => match(i.branchId) && !['archived', 'reversed', 'void'].includes(i.status));
    const lots = deriveInventoryLots(db.stockMovements, db.catalogue, db.activeBranchId);

    let reply: AssistantReply;

    if (lower.includes('overdue') || lower.includes('late')) {
      const ovOrders = orders.filter((o) => isOverdue(o.dueDate, o.status));
      const ovInv = invoices.filter((i) => i.dueAmount > 0 && isOverdue(i.dueDate, i.status));
      reply = {
        question: q,
        answer: `Found ${ovOrders.length} overdue order(s) and ${ovInv.length} overdue invoice(s) in ${branchLabel}.`,
        filterNote: 'Rule: Due date < today and status not dispatched/delivered/paid/cancelled.',
        items: [
          ...ovOrders.map((o) => ({ label: `Order ${o.orderNo}`, meta: `Due ${o.dueDate} · ${formatCurrency(o.grandTotal)}`, to: '/orders' })),
          ...ovInv.map((i) => ({ label: `Invoice ${i.invoiceNo}`, meta: `Due ${i.dueDate} · Balance ${formatCurrency(i.dueAmount)}`, to: '/sales' })),
        ],
      };
    } else if (lower.includes('raw') || lower.includes('husk') || lower.includes('receipt')) {
      const total = receipts.reduce((s, r) => s + r.netWeightKg, 0);
      const rem = receipts.reduce((s, r) => s + Math.max(0, r.netWeightKg - r.consumedWeightKg), 0);
      const holds = receipts.filter((r) => r.status === 'hold');
      reply = {
        question: q,
        answer: `${receipts.length} active raw material slips totalling ${formatWeight(total)} net received, with ${formatWeight(rem)} remaining unconsumed. ${holds.length} lot(s) are currently on hold.`,
        filterNote: `Branch scope: ${branchLabel}; excluding archived receipts.`,
        items: holds.map((h) => ({ label: `Hold: ${h.lotCode}`, meta: `${h.materialLabel} (${formatWeight(h.netWeightKg)})`, to: '/raw-materials' })),
      };
    } else if (lower.includes('yield') || lower.includes('batch') || lower.includes('production')) {
      const inp = batches.reduce((s, b) => s + b.recordedInputKg, 0);
      const out = batches.reduce((s, b) => s + b.recordedOutputKg + b.recordedByproductKg, 0);
      const active = batches.filter((b) => ['planned', 'in_progress', 'awaiting_qa'].includes(b.status));
      reply = {
        question: q,
        answer: `Across ${batches.length} batches, combined recorded yield is ${safePercent(out, inp)}% (${Math.round(out)} kg recovered from ${Math.round(inp)} kg input). ${active.length} batch(es) are currently active.`,
        filterNote: 'Yield denominator: (primary output + by-product) / recorded input weight.',
        items: active.map((b) => ({ label: `Batch ${b.batchCode}`, meta: `${b.status} · Yield ${b.yieldPercent}%`, to: '/production' })),
      };
    } else if (lower.includes('qa') || lower.includes('quality') || lower.includes('hold') || lower.includes('pack')) {
      const pending = qa.filter((x) => ['pending_review', 'hold', 'rework'].includes(x.status));
      reply = {
        question: q,
        answer: `There are ${pending.length} QA pack record(s) requiring attention (pending review, hold, or rework) out of ${qa.length} total.`,
        filterNote: `Branch scope: ${branchLabel}; statuses checked: pending_review, hold, rework.`,
        items: pending.map((p) => ({ label: `Pack ${p.balePackId}`, meta: `${p.status} · ${p.quantityUnits} ${p.unit} (${p.location})`, to: '/quality' })),
      };
    } else if (lower.includes('stock') || lower.includes('inventory') || lower.includes('bay')) {
      const avail = lots.filter((l) => l.availableUnits > 0);
      const totalUnits = avail.reduce((s, l) => s + l.availableUnits, 0);
      reply = {
        question: q,
        answer: `Derived inventory ledger shows ${totalUnits.toLocaleString('en-IN')} available units across ${avail.length} active pack lot(s).`,
        filterNote: `Calculated directly from StockMovement journal in ${branchLabel}.`,
        items: avail.slice(0, 6).map((l) => ({ label: `${l.sku} · ${l.balePackId}`, meta: `${l.availableUnits} ${l.unit} @ ${l.location}`, to: '/orders' })),
      };
    } else if (lower.includes('due') || lower.includes('balance') || lower.includes('invoice') || lower.includes('supplier') || lower.includes('buyer')) {
      const buyerDue = invoices.reduce((s, i) => s + i.dueAmount, 0);
      const supDue = receipts.reduce((s, r) => s + Math.max(0, r.totalCost - r.paidAmount), 0);
      reply = {
        question: q,
        answer: `Outstanding buyer receivables (active invoices): ${formatCurrency(buyerDue)}. Outstanding supplier receipt balances: ${formatCurrency(supDue)}.`,
        filterNote: 'Calculated from live local invoices and raw material receipts (deposits deducted).',
        items: [
          { label: 'View Buyer Invoices', meta: `${invoices.length} active invoices`, to: '/sales' },
          { label: 'View Supplier Balances', meta: `${receipts.length} active receipts`, to: '/raw-materials' },
        ],
      };
    } else {
      reply = {
        question: q,
        answer: `I cannot answer "${q}" reliably because this is a simulated local query assistant limited to stored operational metrics. Try asking about overdue orders, raw material lots, production yield, QA holds, available stock, or dues.`,
        filterNote: 'Abstention policy: no fabrication or external AI inference.',
      };
    }

    setHistory((h) => [reply, ...h]);
    setQuery('');
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Local AI Assistant (Demo)"
        subtitle="Simulated local assistant — no external AI. Answers come strictly from verified selectors over your local browser data."
      />

      <Card className="p-4 bg-moss-50/60 border-moss-200 dark:bg-moss-950/25 dark:border-moss-800">
        <div className="flex items-start gap-2.5 text-xs text-moss-900 dark:text-moss-200">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <strong>Simulated local assistant — no external AI.</strong> Active scope: <strong>{branchLabel}</strong>. No external models, API keys, or generative predictions are used.
          </div>
        </div>
      </Card>

      <Card className="p-4 space-y-3">
        <div className="flex gap-2">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') runQuery(query); }}
            placeholder="Ask about overdue orders, raw receipts, production yield, QA holds, stock..."
          />
          <Button variant="moss" onClick={() => runQuery(query)}>
            <Send className="h-3.5 w-3.5" /> Ask
          </Button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => runQuery(s)}
              className="rounded-full border border-coconut-200 bg-cream-50 px-3 py-1 text-[11px] font-medium text-coconut-800 hover:border-moss-500 hover:bg-moss-50 dark:border-coconut-700 dark:bg-[#17120e] dark:text-cream-200"
            >
              {s}
            </button>
          ))}
        </div>
      </Card>

      <div className="space-y-3">
        {history.length === 0 ? (
          <Card className="p-8 text-center text-xs text-coconut-500">
            <Bot className="mx-auto mb-2 h-8 w-8 text-coconut-400" />
            Select a suggested question above to inspect live counts from your LEO CoirWorks store.
          </Card>
        ) : (
          history.map((item, idx) => (
            <Card key={idx} className="p-4 space-y-2.5 text-xs">
              <div className="font-semibold text-coconut-600 dark:text-coconut-300">Q: {item.question}</div>
              <div className="text-sm font-medium text-coconut-950 dark:text-cream-50">{item.answer}</div>
              <div className="text-[11px] text-moss-700 dark:text-moss-300">{item.filterNote}</div>
              {item.items && item.items.length > 0 && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 pt-1">
                  {item.items.map((lnk, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => navigate(lnk.to)}
                      className="flex items-center justify-between rounded-lg border border-coconut-200 px-3 py-2 text-left hover:border-moss-500 dark:border-coconut-800"
                    >
                      <div>
                        <div className="font-semibold">{lnk.label}</div>
                        <div className="text-[10px] text-coconut-500">{lnk.meta}</div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-moss-600" />
                    </button>
                  ))}
                </div>
              )}
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
