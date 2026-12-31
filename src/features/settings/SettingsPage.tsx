import React, { useRef, useState } from 'react';
import { Download, Upload, RotateCcw, ShieldCheck, Save } from 'lucide-react';
import { useCoirStore } from '../../store/useCoirStore';
import { BRANDING, ROLE_META } from '../../domain/constants';
import { PERMISSIONS_MATRIX } from '../../domain/permissions';
import { exportJSON } from '../../domain/exporters';
import { DemoRoleId, ModuleKey } from '../../types/domain';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { BrandLogo } from '../../components/ui/Logo';
import { Button, Card, Field, Input, PageHeader, Select, Tabs, Textarea } from '../../components/ui/Primitives';
import { formatDateTime } from '../../lib/utils';

const MODULES_LIST: ModuleKey[] = [
  'dashboard', 'raw_materials', 'catalogue', 'production', 'quality', 'orders', 'sales', 'reports', 'assistant', 'communications', 'settings',
];

export function SettingsPage() {
  const { db, pushToast, updateSettings, restoreFromBackupJson, resetDemoData } = useCoirStore();
  const [tab, setTab] = useState<'general' | 'branches' | 'roles' | 'data' | 'audit'>('general');
  const [resetOpen, setResetOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [companyForm, setCompanyForm] = useState({
    companyName: db.settings.companyName,
    gstinDemo: db.settings.gstinDemo,
    defaultGstLabel: db.settings.defaultGstLabel,
    defaultGstRate: String(db.settings.defaultGstRate),
    workingHours: db.settings.workingHours,
    printFooterNote: db.settings.printFooterNote,
    receiptPrefix: db.settings.receiptPrefix,
    batchPrefix: db.settings.batchPrefix,
    qaPrefix: db.settings.qaPrefix,
    orderPrefix: db.settings.orderPrefix,
    invoicePrefix: db.settings.invoicePrefix,
    theme: db.settings.theme,
  });

  const handleSaveCompany = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      ...companyForm,
      defaultGstRate: Number(companyForm.defaultGstRate) || 5,
    });
    pushToast('Settings saved', 'success', 'Changes apply immediately to invoices, numbering & theme.');
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = restoreFromBackupJson(text);
    if (!res.ok) {
      pushToast('Restore rejected — data unchanged', 'error', res.error);
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Settings & Administration"
        subtitle="Local configuration, branch units, demo role matrix, backup/restore and audit history."
      />

      <Tabs
        tabs={[
          { id: 'general', label: 'Company & Preferences' },
          { id: 'branches', label: 'Branches / Units', count: db.branches.length },
          { id: 'roles', label: 'Demo Roles Matrix' },
          { id: 'data', label: 'Backup, Restore & Reset' },
          { id: 'audit', label: 'Audit History', count: db.auditLogs.length },
        ]}
        active={tab}
        onChange={(id) => setTab(id as typeof tab)}
      />

      {tab === 'general' && (
        <Card className="p-5">
          <div className="mb-4 flex items-center gap-3 border-b border-coconut-100 pb-4 dark:border-coconut-800">
            <BrandLogo />
            <div>
              <div className="font-bold text-coconut-950 dark:text-cream-50">{BRANDING.productName}</div>
              <div className="text-xs text-coconut-500">{BRANDING.poweredBy} · {BRANDING.tagline}</div>
            </div>
          </div>
          <form onSubmit={handleSaveCompany} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Company / Unit Display Name"><Input value={companyForm.companyName} onChange={(e) => setCompanyForm({ ...companyForm, companyName: e.target.value })} /></Field>
            <Field label="GSTIN (Demo Placeholder)"><Input value={companyForm.gstinDemo} onChange={(e) => setCompanyForm({ ...companyForm, gstinDemo: e.target.value })} /></Field>
            <Field label="Default Tax Label"><Input value={companyForm.defaultGstLabel} onChange={(e) => setCompanyForm({ ...companyForm, defaultGstLabel: e.target.value })} /></Field>
            <Field label="Default Tax Rate (%)"><Input type="number" step="0.5" value={companyForm.defaultGstRate} onChange={(e) => setCompanyForm({ ...companyForm, defaultGstRate: e.target.value })} /></Field>
            <Field label="Working Hours"><Input value={companyForm.workingHours} onChange={(e) => setCompanyForm({ ...companyForm, workingHours: e.target.value })} /></Field>
            <Field label="Appearance Theme">
              <Select value={companyForm.theme} onChange={(e) => setCompanyForm({ ...companyForm, theme: e.target.value as 'light' | 'dark' })}>
                <option value="light">Light (Cream & Coconut)</option>
                <option value="dark">Dark (Espresso & Moss)</option>
              </Select>
            </Field>
            <Field label="Receipt Prefix"><Input value={companyForm.receiptPrefix} onChange={(e) => setCompanyForm({ ...companyForm, receiptPrefix: e.target.value })} /></Field>
            <Field label="Batch Prefix"><Input value={companyForm.batchPrefix} onChange={(e) => setCompanyForm({ ...companyForm, batchPrefix: e.target.value })} /></Field>
            <Field label="QA Prefix"><Input value={companyForm.qaPrefix} onChange={(e) => setCompanyForm({ ...companyForm, qaPrefix: e.target.value })} /></Field>
            <Field label="Invoice Prefix"><Input value={companyForm.invoicePrefix} onChange={(e) => setCompanyForm({ ...companyForm, invoicePrefix: e.target.value })} /></Field>
            <Field label="Printable Footer Note" className="sm:col-span-2">
              <Textarea value={companyForm.printFooterNote} onChange={(e) => setCompanyForm({ ...companyForm, printFooterNote: e.target.value })} />
            </Field>
            <div className="sm:col-span-2 flex justify-end pt-2">
              <Button variant="moss" type="submit"><Save className="h-3.5 w-3.5" /> Save Settings</Button>
            </div>
          </form>
        </Card>
      )}

      {tab === 'branches' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {db.branches.map((b) => (
            <Card key={b.id} className="p-4 space-y-1.5 text-xs">
              <div className="font-bold text-sm text-coconut-950 dark:text-cream-50">{b.name}</div>
              <div className="font-mono text-[11px] text-moss-700 dark:text-moss-300">Code: {b.code} · {b.location}</div>
              <div className="text-coconut-600 dark:text-coconut-300">Manager: {b.managerName}</div>
              <div className="text-coconut-500">GSTIN (Demo): {b.gstinDemo}</div>
              <div className="text-coconut-500">{b.address}</div>
            </Card>
          ))}
        </div>
      )}

      {tab === 'roles' && (
        <Card className="p-4 overflow-x-auto space-y-3">
          <div className="flex items-center gap-2 text-xs text-coconut-600 dark:text-coconut-300">
            <ShieldCheck className="h-4 w-4 text-moss-600" />
            <strong>Demo roles — not secure authentication.</strong> Permissions restrict visible navigation & actions in this frontend-only demonstration.
          </div>
          <table className="w-full min-w-[780px] text-left text-[11px]">
            <thead className="bg-cream-100 dark:bg-[#251d17]">
              <tr>
                <th className="px-2.5 py-2">Demo Role</th>
                {MODULES_LIST.map((m) => (
                  <th key={m} className="px-2 py-2 capitalize">{m.replace('_', ' ')}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-coconut-100 dark:divide-coconut-800">
              {(Object.keys(ROLE_META) as DemoRoleId[]).map((roleId) => (
                <tr key={roleId}>
                  <td className="px-2.5 py-2 font-semibold whitespace-nowrap">{ROLE_META[roleId].shortLabel}</td>
                  {MODULES_LIST.map((m) => {
                    const perms = PERMISSIONS_MATRIX[roleId]?.[m] || [];
                    return (
                      <td key={m} className="px-2 py-2">
                        {perms.length === 0 ? '—' : perms.length >= 7 ? 'Full' : perms.join(', ')}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === 'data' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-semibold">JSON Backup & Validated Restore</h3>
            <p className="text-xs text-coconut-600 dark:text-coconut-300">
              Export all records, settings and audit logs to JSON. Restoring validates schema & relationship integrity before replacing current data.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="moss" size="sm" onClick={() => {
                exportJSON(db, `leo-coirworks-backup-${new Date().toISOString().slice(0, 10)}.json`);
                pushToast('JSON backup downloaded', 'success');
              }}>
                <Download className="h-3.5 w-3.5" /> Export Backup JSON
              </Button>
              <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                <Upload className="h-3.5 w-3.5" /> Restore from JSON
              </Button>
              <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={handleRestoreFile} />
            </div>
          </Card>

          <Card className="p-5 space-y-3 border-rose-200 dark:border-rose-900/60">
            <h3 className="text-sm font-semibold text-rose-800 dark:text-rose-200">Reset Demo Data</h3>
            <p className="text-xs text-coconut-600 dark:text-coconut-300">
              Restores the original synthetic Tamil Nadu coir unit fixtures and clears any records you created in this browser.
            </p>
            <Button variant="danger" size="sm" onClick={() => setResetOpen(true)}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
            </Button>
          </Card>

          <Card className="p-4 md:col-span-2 bg-cream-100/60 dark:bg-[#17120e] text-xs text-coconut-600 dark:text-coconut-300">
            <strong>Local-data & Privacy Notice:</strong> LEO CoirWorks stores all data solely inside your browser’s <code>localStorage</code>. It does not implement production-grade encryption, multi-tenant access control, or a remote backend. Do not enter real sensitive personal or financial information.
          </Card>
        </div>
      )}

      {tab === 'audit' && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="bg-cream-100 dark:bg-[#251d17]">
              <tr>
                <th className="px-3 py-2">Timestamp</th>
                <th className="px-3 py-2">Actor</th>
                <th className="px-3 py-2">Module / Action</th>
                <th className="px-3 py-2">Ref</th>
                <th className="px-3 py-2">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-coconut-100 dark:divide-coconut-800">
              {db.auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-3 py-2 whitespace-nowrap text-coconut-500">{formatDateTime(log.timestamp)}</td>
                  <td className="px-3 py-2">{log.actorName}</td>
                  <td className="px-3 py-2 font-mono text-[11px]">{log.module}:{log.action}</td>
                  <td className="px-3 py-2 font-mono">{log.entityRef}</td>
                  <td className="px-3 py-2">{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset all demo data?"
        description="This will overwrite all local edits in this browser and restore the initial synthetic dataset."
        confirmLabel="Yes, Reset Demo Data"
        danger
        onConfirm={() => resetDemoData()}
      />
    </div>
  );
}
