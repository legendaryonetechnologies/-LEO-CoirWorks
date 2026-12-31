import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell, ModuleGuard } from './components/layout/AppShell';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { RawMaterialsPage } from './features/raw-materials/RawMaterialsPage';
import { CataloguePage } from './features/catalogue/CataloguePage';
import { ProductionPage } from './features/production/ProductionPage';
import { QualityPage } from './features/quality/QualityPage';
import { OrdersPage } from './features/orders/OrdersPage';
import { SalesPage } from './features/sales/SalesPage';
import { ReportsPage } from './features/reports/ReportsPage';
import { AssistantPage } from './features/assistant/AssistantPage';
import { CommunicationsPage } from './features/communications/CommunicationsPage';
import { SettingsPage } from './features/settings/SettingsPage';

export function App() {
  return (
    <BrowserRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<ModuleGuard moduleKey="dashboard"><DashboardPage /></ModuleGuard>} />
          <Route path="/raw-materials" element={<ModuleGuard moduleKey="raw_materials"><RawMaterialsPage /></ModuleGuard>} />
          <Route path="/catalogue" element={<ModuleGuard moduleKey="catalogue"><CataloguePage /></ModuleGuard>} />
          <Route path="/production" element={<ModuleGuard moduleKey="production"><ProductionPage /></ModuleGuard>} />
          <Route path="/quality" element={<ModuleGuard moduleKey="quality"><QualityPage /></ModuleGuard>} />
          <Route path="/orders" element={<ModuleGuard moduleKey="orders"><OrdersPage /></ModuleGuard>} />
          <Route path="/sales" element={<ModuleGuard moduleKey="sales"><SalesPage /></ModuleGuard>} />
          <Route path="/reports" element={<ModuleGuard moduleKey="reports"><ReportsPage /></ModuleGuard>} />
          <Route path="/assistant" element={<ModuleGuard moduleKey="assistant"><AssistantPage /></ModuleGuard>} />
          <Route path="/communications" element={<ModuleGuard moduleKey="communications"><CommunicationsPage /></ModuleGuard>} />
          <Route path="/settings" element={<ModuleGuard moduleKey="settings"><SettingsPage /></ModuleGuard>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}

export default App;
