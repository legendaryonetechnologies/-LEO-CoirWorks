import React, { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Scale,
  Package,
  Factory,
  ClipboardCheck,
  Boxes,
  ReceiptIndianRupee,
  BarChart3,
  Bot,
  MessageSquare,
  Settings,
  Menu,
  X,
  Search,
  Bell,
  Sun,
  Moon,
  Building2,
  ShieldCheck,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  CheckCircle2,
  AlertTriangle,
  Info,
  XCircle,
} from 'lucide-react';
import { useCoirStore } from '../../store/useCoirStore';
import { BRANDING, ROLE_META } from '../../domain/constants';
import { canAccessModule } from '../../domain/permissions';
import { DemoRoleId, ModuleKey } from '../../types/domain';
import { BrandLogo } from '../ui/Logo';
import { Button, Drawer } from '../ui/Primitives';
import { cn, formatDateTime } from '../../lib/utils';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  module: ModuleKey;
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" />, module: 'dashboard' },
    ],
  },
  {
    title: 'Operations',
    items: [
      { to: '/raw-materials', label: '01 Raw Materials', icon: <Scale className="h-4 w-4" />, module: 'raw_materials' },
      { to: '/catalogue', label: '02 Product Catalogue', icon: <Package className="h-4 w-4" />, module: 'catalogue' },
      { to: '/production', label: '03 Production Batches', icon: <Factory className="h-4 w-4" />, module: 'production' },
      { to: '/quality', label: '04 Quality & Packing', icon: <ClipboardCheck className="h-4 w-4" />, module: 'quality' },
      { to: '/orders', label: '05 Stock & Orders', icon: <Boxes className="h-4 w-4" />, module: 'orders' },
      { to: '/sales', label: '06 Sales & Costs', icon: <ReceiptIndianRupee className="h-4 w-4" />, module: 'sales' },
    ],
  },
  {
    title: 'Insights & Tools',
    items: [
      { to: '/reports', label: 'Report Centre', icon: <BarChart3 className="h-4 w-4" />, module: 'reports' },
      { to: '/assistant', label: 'Local AI Assistant', icon: <Bot className="h-4 w-4" />, module: 'assistant' },
      { to: '/communications', label: 'Communications', icon: <MessageSquare className="h-4 w-4" />, module: 'communications' },
      { to: '/settings', label: 'Settings', icon: <Settings className="h-4 w-4" />, module: 'settings' },
    ],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/raw-materials': 'Raw Material & Supplier Register',
  '/catalogue': 'Product Catalogue',
  '/production': 'Production Batches',
  '/quality': 'Quality & Packing',
  '/orders': 'Stock & Orders',
  '/sales': 'Sales, Costs & Invoices',
  '/reports': 'Report Centre',
  '/assistant': 'Local AI Assistant (Demo)',
  '/communications': 'Communications (Local Demo)',
  '/settings': 'Settings & Administration',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    db,
    toasts,
    dismissToast,
    setActiveBranch,
    setActiveRole,
    updateSettings,
    markNotificationRead,
    markAllNotificationsRead,
  } = useCoirStore();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);

  // Sync dark mode class
  useEffect(() => {
    const root = document.documentElement;
    if (db.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [db.settings.theme]);

  // Global Cmd/Ctrl+K search shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const unreadCount = useMemo(
    () => db.notifications.filter((n) => !n.isRead).length,
    [db.notifications]
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ type: string; title: string; subtitle: string; to: string }> = [];
    db.rawReceipts.forEach((r) => {
      if (r.refNo.toLowerCase().includes(q) || r.lotCode.toLowerCase().includes(q) || r.materialLabel.toLowerCase().includes(q) || r.slipNo.toLowerCase().includes(q)) {
        results.push({ type: 'Receipt', title: `${r.refNo} — ${r.lotCode}`, subtitle: `${r.materialLabel} (${r.netWeightKg} kg)`, to: '/raw-materials' });
      }
    });
    db.catalogue.forEach((c) => {
      if (c.sku.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)) {
        results.push({ type: 'SKU', title: `${c.sku} — ${c.name}`, subtitle: `${c.productType} · ${c.grade}`, to: '/catalogue' });
      }
    });
    db.batches.forEach((b) => {
      if (b.batchCode.toLowerCase().includes(q) || b.inputLotCode.toLowerCase().includes(q) || b.refNo.toLowerCase().includes(q)) {
        results.push({ type: 'Batch', title: `${b.batchCode} (${b.refNo})`, subtitle: `Lot ${b.inputLotCode} · Yield ${b.yieldPercent}%`, to: '/production' });
      }
    });
    db.qualityRecords.forEach((qa) => {
      if (qa.balePackId.toLowerCase().includes(q) || qa.refNo.toLowerCase().includes(q)) {
        results.push({ type: 'QA Pack', title: `${qa.balePackId} (${qa.refNo})`, subtitle: `${qa.quantityUnits} ${qa.unit} · ${qa.status}`, to: '/quality' });
      }
    });
    db.orders.forEach((o) => {
      if (o.orderNo.toLowerCase().includes(q) || o.refNo.toLowerCase().includes(q)) {
        results.push({ type: 'Order', title: `${o.orderNo} (${o.refNo})`, subtitle: `₹${o.grandTotal.toLocaleString('en-IN')} · ${o.status}`, to: '/orders' });
      }
    });
    db.invoices.forEach((inv) => {
      if (inv.invoiceNo.toLowerCase().includes(q) || inv.refNo.toLowerCase().includes(q)) {
        results.push({ type: 'Invoice', title: `${inv.invoiceNo}`, subtitle: `₹${inv.grandTotal.toLocaleString('en-IN')} · ${inv.status}`, to: '/sales' });
      }
    });
    db.suppliers.forEach((s) => {
      if (s.name.toLowerCase().includes(q) || s.village.toLowerCase().includes(q)) {
        results.push({ type: 'Supplier', title: s.name, subtitle: `${s.village} · ${s.materialFocus}`, to: '/raw-materials' });
      }
    });
    db.buyers.forEach((b) => {
      if (b.name.toLowerCase().includes(q) || b.city.toLowerCase().includes(q)) {
        results.push({ type: 'Buyer', title: b.name, subtitle: `${b.city} · ${b.buyerType}`, to: '/orders' });
      }
    });
    return results.slice(0, 14);
  }, [db, searchQuery]);

  const currentTitle = ROUTE_TITLES[location.pathname] || 'LEO CoirWorks';

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#3d281c] text-cream-100 dark:bg-[#1e1510]">
      {/* Brand header */}
      <div className={cn('flex items-center gap-2.5 border-b border-white/10 px-4 py-3.5', collapsed && 'justify-center px-2')}>
        <BrandLogo compact={collapsed} />
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold tracking-tight text-cream-50">
              {BRANDING.productName}
            </div>
            <div className="truncate text-[10px] text-cream-300/80">
              {BRANDING.poweredBy}
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1 text-cream-200 hover:bg-white/10 lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Nav Groups */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {NAV_GROUPS.map((group) => {
          const allowedItems = group.items.filter((it) => canAccessModule(db.activeRoleId, it.module));
          if (allowedItems.length === 0) return null;
          return (
            <div key={group.title}>
              {!collapsed && (
                <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-cream-300/60">
                  {group.title}
                </div>
              )}
              <div className="space-y-0.5">
                {allowedItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileOpen(false)}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors',
                        collapsed && 'justify-center px-2',
                        isActive
                          ? 'bg-moss-600 text-white shadow-sm'
                          : 'text-cream-100/85 hover:bg-white/10 hover:text-white'
                      )
                    }
                  >
                    {item.icon}
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </NavLink>
                ))}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Footer / Collapse */}
      <div className="border-t border-white/10 p-2.5 space-y-2">
        {!collapsed && (
          <div className="rounded-lg bg-white/5 px-2.5 py-2 text-[10px] leading-snug text-cream-200/80">
            <div className="flex items-center gap-1 font-semibold text-cream-100">
              <ShieldCheck className="h-3 w-3 text-moss-300" />
              Frontend Demo Mode
            </div>
            <p className="mt-0.5">Synthetic data stored locally in browser. No backend or real auth.</p>
          </div>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="hidden w-full items-center justify-center gap-2 rounded-lg py-1.5 text-xs text-cream-200/80 hover:bg-white/10 hover:text-white lg:flex"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <><PanelLeftClose className="h-4 w-4" /><span>Collapse</span></>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-cream-50 dark:bg-[#15110d]">
      {/* Desktop Sidebar */}
      <aside className={cn('hidden shrink-0 transition-all duration-200 lg:block no-print', collapsed ? 'w-16' : 'w-60')}>
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div className="w-64 max-w-[82vw]">{sidebarContent}</div>
          <div className="flex-1 bg-black/50" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Header */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-coconut-200/90 bg-white px-3 sm:px-5 dark:border-coconut-800 dark:bg-[#1c1611] no-print">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-coconut-700 hover:bg-cream-200 lg:hidden dark:text-cream-100 dark:hover:bg-coconut-900"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden items-center gap-1.5 text-xs text-coconut-500 sm:flex dark:text-coconut-300">
              <Link to="/" className="hover:text-coconut-900 dark:hover:text-cream-100">
                LEO CoirWorks
              </Link>
              {location.pathname !== '/' && (
                <>
                  <ChevronRight className="h-3.5 w-3.5" />
                  <span className="font-semibold text-coconut-900 dark:text-cream-100 truncate">
                    {currentTitle}
                  </span>
                </>
              )}
            </div>
            <span className="truncate text-sm font-semibold text-coconut-900 sm:hidden dark:text-cream-100">
              {currentTitle}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Search trigger */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-coconut-200 bg-cream-50 px-2.5 py-1.5 text-xs text-coconut-600 hover:border-moss-400 dark:border-coconut-700 dark:bg-[#15110d] dark:text-coconut-300"
              aria-label="Global record search"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Search lots, SKUs, orders...</span>
              <kbd className="hidden rounded bg-white px-1 py-0.5 text-[10px] font-mono text-coconut-500 md:inline dark:bg-coconut-900 dark:text-cream-300">
                Ctrl+K
              </kbd>
            </button>

            {/* Branch selector */}
            <div className="hidden items-center gap-1 rounded-lg border border-coconut-200 bg-cream-50 px-2 py-1 md:flex dark:border-coconut-700 dark:bg-[#15110d]">
              <Building2 className="h-3.5 w-3.5 text-moss-600 dark:text-moss-400" />
              <select
                value={db.activeBranchId}
                onChange={(e) => setActiveBranch(e.target.value)}
                aria-label="Active branch"
                className="bg-transparent text-xs font-medium text-coconut-800 focus:outline-none dark:text-cream-100"
              >
                <option value="ALL">All Units ({db.branches.length})</option>
                {db.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Role switcher */}
            <div className="flex items-center gap-1 rounded-lg border border-coconut-200 bg-cream-50 px-2 py-1 dark:border-coconut-700 dark:bg-[#15110d]">
              <select
                value={db.activeRoleId}
                onChange={(e) => setActiveRole(e.target.value as DemoRoleId)}
                aria-label="Demo role switcher"
                title="Demo roles — not secure authentication"
                className="max-w-[115px] bg-transparent text-xs font-medium text-coconut-800 focus:outline-none sm:max-w-[155px] dark:text-cream-100"
              >
                {(Object.keys(ROLE_META) as DemoRoleId[]).map((roleId) => (
                  <option key={roleId} value={roleId}>
                    {ROLE_META[roleId].shortLabel} (Demo)
                  </option>
                ))}
              </select>
            </div>

            {/* Notifications */}
            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              className="relative rounded-lg p-1.5 text-coconut-700 hover:bg-cream-200 dark:text-cream-200 dark:hover:bg-coconut-900"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute right-0.5 top-0.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={() =>
                updateSettings({ theme: db.settings.theme === 'dark' ? 'light' : 'dark' })
              }
              className="rounded-lg p-1.5 text-coconut-700 hover:bg-cream-200 dark:text-cream-200 dark:hover:bg-coconut-900"
              aria-label="Toggle color theme"
            >
              {db.settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 overflow-y-auto px-3 py-4 sm:px-6 sm:py-5">
          <div className="mx-auto max-w-[1440px]">{children}</div>
          <footer className="mx-auto mt-10 max-w-[1440px] border-t border-coconut-200/70 pt-3 pb-4 text-[11px] text-coconut-500 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 dark:border-coconut-800 dark:text-coconut-400 no-print">
            <span>
              <strong>{BRANDING.productName}</strong> — {BRANDING.poweredBy} · {BRANDING.tagline}
            </span>
            <span>Demo workspace · Local browser storage only · No external backend</span>
          </footer>
        </main>
      </div>

      {/* Global Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-16 backdrop-blur-[1px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSearchOpen(false);
          }}
        >
          <div className="w-full max-w-xl rounded-xl border border-coconut-200 bg-white shadow-elevated dark:border-coconut-700 dark:bg-[#1e1813]">
            <div className="flex items-center gap-2 border-b border-coconut-200 px-3.5 py-2.5 dark:border-coconut-800">
              <Search className="h-4 w-4 text-coconut-500" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search lot codes, SKUs, batches, orders, invoices, suppliers..."
                className="flex-1 bg-transparent text-sm text-coconut-950 focus:outline-none dark:text-cream-100"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="rounded px-1.5 py-0.5 text-[10px] font-mono bg-cream-200 text-coconut-700 dark:bg-coconut-900 dark:text-cream-200"
              >
                ESC
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2">
              {searchQuery.trim() === '' ? (
                <p className="px-3 py-6 text-center text-xs text-coconut-500">
                  Type to search across receipts, SKUs, production batches, QA packs, orders, and invoices.
                </p>
              ) : searchResults.length === 0 ? (
                <p className="px-3 py-6 text-center text-xs text-coconut-500">
                  No matching records found for “{searchQuery}”.
                </p>
              ) : (
                searchResults.map((res, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      navigate(res.to);
                      setSearchOpen(false);
                      setSearchQuery('');
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left hover:bg-cream-100 dark:hover:bg-coconut-900/60"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-coconut-900 dark:text-cream-100">
                        {res.title}
                      </div>
                      <div className="truncate text-[11px] text-coconut-500 dark:text-coconut-300">
                        {res.subtitle}
                      </div>
                    </div>
                    <span className="shrink-0 rounded bg-moss-100 px-1.5 py-0.5 text-[10px] font-medium text-moss-800 dark:bg-moss-900/60 dark:text-moss-200">
                      {res.type}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Notifications Drawer */}
      <Drawer
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="Local Alerts & Notifications"
        subtitle="Derived from stored demo events and due dates — no external push service."
        footer={
          <Button variant="outline" size="sm" onClick={markAllNotificationsRead}>
            Mark all as read
          </Button>
        }
      >
        <div className="space-y-2.5">
          {db.notifications.length === 0 ? (
            <p className="py-8 text-center text-xs text-coconut-500">No notifications.</p>
          ) : (
            db.notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => {
                  markNotificationRead(n.id);
                  navigate(n.linkTo);
                  setNotifOpen(false);
                }}
                className={cn(
                  'cursor-pointer rounded-lg border p-3 transition-colors hover:border-moss-400',
                  n.isRead
                    ? 'border-coconut-200/70 bg-white dark:border-coconut-800 dark:bg-[#18130f]'
                    : 'border-amber-300 bg-amber-50/70 dark:border-amber-700/70 dark:bg-amber-950/30'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-coconut-950 dark:text-cream-50">
                    {n.title}
                  </span>
                  <span className="text-[10px] text-coconut-500">{formatDateTime(n.createdAt)}</span>
                </div>
                <p className="mt-1 text-xs text-coconut-600 dark:text-cream-200">{n.message}</p>
              </div>
            ))
          )}
        </div>
      </Drawer>

      {/* Toast Stack */}
      <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-80 max-w-[90vw] no-print">
        {toasts.map((t) => {
          const icon =
            t.tone === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-moss-600" />
            ) : t.tone === 'error' ? (
              <XCircle className="h-4 w-4 text-rose-600" />
            ) : t.tone === 'warning' ? (
              <AlertTriangle className="h-4 w-4 text-amber-600" />
            ) : (
              <Info className="h-4 w-4 text-sky-600" />
            );
          return (
            <div
              key={t.id}
              className="flex items-start gap-2.5 rounded-xl border border-coconut-200 bg-white p-3 shadow-elevated dark:border-coconut-700 dark:bg-[#1e1813]"
            >
              <div className="mt-0.5 shrink-0">{icon}</div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-coconut-950 dark:text-cream-50">{t.title}</p>
                {t.description && (
                  <p className="mt-0.5 text-[11px] text-coconut-600 dark:text-coconut-300">
                    {t.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-coconut-400 hover:text-coconut-700"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ModuleGuard({
  moduleKey,
  children,
}: {
  moduleKey: ModuleKey;
  children: React.ReactNode;
}) {
  const activeRoleId = useCoirStore((s) => s.db.activeRoleId);
  if (!canAccessModule(activeRoleId, moduleKey)) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-bold text-coconut-950 dark:text-cream-50">
          Restricted for {ROLE_META[activeRoleId].label}
        </h2>
        <p className="mt-2 text-xs text-coconut-600 dark:text-coconut-300">
          Your current demo role does not have view permissions for this module. Use the role switcher in the top header to test another role.
        </p>
        <p className="mt-1 text-[11px] text-coconut-400">(Demo roles — not secure authentication)</p>
      </div>
    );
  }
  return <>{children}</>;
}
