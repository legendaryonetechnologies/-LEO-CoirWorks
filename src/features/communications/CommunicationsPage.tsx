import React, { useState } from 'react';
import { MessageSquare, Copy, CheckCircle2, Plus, Info } from 'lucide-react';
import { useCoirStore } from '../../store/useCoirStore';
import { simulateWhatsAppDraftSend, interpolateTemplate } from '../../services/integrationAdapters';
import { CommunicationDraft } from '../../types/domain';
import { Button, Card, Field, Input, Modal, PageHeader, Select, StatusBadge, Textarea } from '../../components/ui/Primitives';
import { formatDateTime } from '../../lib/utils';

export function CommunicationsPage() {
  const { db, pushToast, addCommunicationDraft, updateCommunicationDraft } = useCoirStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    eventType: 'Order Confirmed' as CommunicationDraft['eventType'],
    recipientAlias: 'Kaveri Horticulture Exports (Anitha K.)',
    relatedRef: db.orders[0]?.orderNo || 'ORD-2401',
    message: interpolateTemplate(db.settings.whatsappTemplateOrder, {
      buyer: 'Anitha K.',
      orderNo: db.orders[0]?.orderNo || 'ORD-2401',
      total: '₹23,250',
      company: db.settings.companyName,
      dueDate: db.orders[0]?.dueDate || '2026-12-31',
    }),
  });

  const handleSaveDraft = (e: React.FormEvent) => {
    e.preventDefault();
    addCommunicationDraft({
      channel: 'WhatsApp Demo',
      eventType: form.eventType,
      recipientAlias: form.recipientAlias,
      relatedRef: form.relatedRef,
      branchId: db.activeBranchId === 'ALL' ? db.branches[0]?.id || 'BR-POL' : db.activeBranchId,
      message: form.message,
      status: 'draft',
    });
    pushToast('Draft saved locally', 'success', 'No external message sent.');
    setModalOpen(false);
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      pushToast('Copied draft message to clipboard', 'info');
    } catch {
      pushToast('Clipboard unavailable in this browser', 'warning');
    }
  };

  const drafts = db.communications.filter((c) => db.activeBranchId === 'ALL' || c.branchId === db.activeBranchId);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Communications (Local Demo)"
        subtitle="WhatsApp notification demo draft previews for local events. Messages are never transmitted externally."
        actions={
          <Button variant="moss" size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> New Draft Preview
          </Button>
        }
      />

      <Card className="p-4 bg-amber-50/70 border-amber-200 dark:bg-amber-950/25 dark:border-amber-800">
        <div className="flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <strong>WhatsApp notification demo only:</strong> Copy drafts manually if desired. Marking a draft “Simulated Sent” updates only local browser records — zero external messages are dispatched.
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {drafts.map((d) => (
          <Card key={d.id} className="p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold">
                  <MessageSquare className="h-3.5 w-3.5 text-moss-600" />
                  {d.eventType} · {d.relatedRef}
                </div>
                <div className="text-[11px] text-coconut-500">To: {d.recipientAlias}</div>
              </div>
              <StatusBadge status={d.status} />
            </div>
            <div className="rounded-lg bg-cream-50 p-3 text-xs text-coconut-900 dark:bg-[#17120e] dark:text-cream-100">
              {d.message}
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="text-[10px] text-coconut-400">{formatDateTime(d.updatedAt)}</span>
              <div className="flex gap-1.5">
                <Button variant="outline" size="sm" onClick={() => handleCopy(d.message)}>
                  <Copy className="h-3.5 w-3.5" /> Copy
                </Button>
                {d.status === 'draft' && (
                  <Button
                    variant="moss"
                    size="sm"
                    onClick={() => {
                      const sim = simulateWhatsAppDraftSend(d.recipientAlias, d.relatedRef);
                      updateCommunicationDraft(d.id, { status: 'simulated_sent' });
                      pushToast('Marked simulated sent', 'success', sim.summary);
                    }}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Mark Simulated Sent
                  </Button>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="New WhatsApp Notification Demo Draft"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="moss" onClick={handleSaveDraft}>Save Local Draft</Button>
          </>
        }
      >
        <form onSubmit={handleSaveDraft} className="space-y-3">
          <Field label="Event Type">
            <Select value={form.eventType} onChange={(e) => setForm({ ...form, eventType: e.target.value as CommunicationDraft['eventType'] })}>
              <option>Order Confirmed</option>
              <option>Dispatch Update</option>
              <option>Invoice Issued</option>
              <option>Payment Follow-up</option>
              <option>Quality Hold</option>
            </Select>
          </Field>
          <Field label="Recipient Alias (No real credentials needed)">
            <Input value={form.recipientAlias} onChange={(e) => setForm({ ...form, recipientAlias: e.target.value })} />
          </Field>
          <Field label="Related Reference">
            <Input value={form.relatedRef} onChange={(e) => setForm({ ...form, relatedRef: e.target.value })} />
          </Field>
          <Field label="Message Draft">
            <Textarea rows={4} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
