/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { PlatformProvider, usePlatform } from './context/PlatformContext';
import { WorkspaceShell } from './components/AppShell';
import { EmergencySirenOverlay } from './components/EmergencySirenOverlay';
import { AuthModal } from './components/AuthModal';
import { CommandPalette } from './components/CommandPalette';
import { JuryPitchModal } from './components/JuryPitchModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomePage } from './pages/HomePage';

// Route-level code splitting keeps the initial Home bundle lightweight & fast
const LiveFloodMapPage = lazy(() =>
  import('./pages/LiveFloodMapPage').then((m) => ({ default: m.LiveFloodMapPage }))
);
const AIPredictionPage = lazy(() =>
  import('./pages/AIPredictionPage').then((m) => ({ default: m.AIPredictionPage }))
);
const SmartAlertsPage = lazy(() =>
  import('./pages/SmartAlertsPage').then((m) => ({ default: m.SmartAlertsPage }))
);
const OfflineMeshPage = lazy(() =>
  import('./pages/OfflineMeshPage').then((m) => ({ default: m.OfflineMeshPage }))
);
const EmergencySOSPage = lazy(() =>
  import('./pages/EmergencySOSPage').then((m) => ({ default: m.EmergencySOSPage }))
);
const RescueCoordinationPage = lazy(() =>
  import('./pages/RescueCoordinationPage').then((m) => ({ default: m.RescueCoordinationPage }))
);
const NDRFDashboardPage = lazy(() =>
  import('./pages/NDRFDashboardPage').then((m) => ({ default: m.NDRFDashboardPage }))
);
const SafeRoutingPage = lazy(() =>
  import('./pages/SafeRoutingPage').then((m) => ({ default: m.SafeRoutingPage }))
);
const SensorDetectionPage = lazy(() =>
  import('./pages/SensorDetectionPage').then((m) => ({ default: m.SensorDetectionPage }))
);
const BackgroundMonitoringPage = lazy(() =>
  import('./pages/BackgroundMonitoringPage').then((m) => ({ default: m.BackgroundMonitoringPage }))
);
const CommunityPage = lazy(() =>
  import('./pages/CommunityPage').then((m) => ({ default: m.CommunityPage }))
);
const ResourcesSafetyPage = lazy(() =>
  import('./pages/ResourcesSafetyPage').then((m) => ({ default: m.ResourcesSafetyPage }))
);
const AnalyticsReportsPage = lazy(() =>
  import('./pages/AnalyticsReportsPage').then((m) => ({ default: m.AnalyticsReportsPage }))
);
const AdminPanelPage = lazy(() =>
  import('./pages/AdminPanelPage').then((m) => ({ default: m.AdminPanelPage }))
);
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage }))
);

const ModuleLoadingFallback: React.FC = () => (
  <div className="min-h-[420px] flex flex-col items-center justify-center gap-3 text-[#525B54] dark:text-[#A8B9A0]">
    <Loader2 className="w-6 h-6 animate-spin text-[#183D32] dark:text-[#A8D1B5]" />
    <span className="text-xs font-medium">Loading NeerNetra module…</span>
  </div>
);

const ModuleRouter: React.FC = () => {
  const { activeModule, currentUser, setActiveModule } = usePlatform();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeModule]);

  if (!currentUser || activeModule === 'home') {
    return <HomePage />;
  }

  let view: React.ReactNode;
  switch (activeModule) {
    case 'map':
      view = <LiveFloodMapPage />;
      break;
    case 'prediction':
      view = <AIPredictionPage />;
      break;
    case 'alerts':
      view = <SmartAlertsPage />;
      break;
    case 'mesh':
      view = <OfflineMeshPage />;
      break;
    case 'sos':
      view = <EmergencySOSPage />;
      break;
    case 'rescue':
      view = <RescueCoordinationPage />;
      break;
    case 'ndrf':
      view = <NDRFDashboardPage />;
      break;
    case 'routing':
      view = <SafeRoutingPage />;
      break;
    case 'sensors':
      view = <SensorDetectionPage />;
      break;
    case 'monitoring':
      view = <BackgroundMonitoringPage />;
      break;
    case 'community':
      view = <CommunityPage />;
      break;
    case 'resources':
      view = <ResourcesSafetyPage />;
      break;
    case 'analytics':
      view = <AnalyticsReportsPage />;
      break;
    case 'admin':
      view = <AdminPanelPage />;
      break;
    case 'about':
      view = <AboutPage />;
      break;
    default:
      view = <LiveFloodMapPage />;
  }

  return (
    <WorkspaceShell>
      <ErrorBoundary onResetHome={() => setActiveModule('home')}>
        <Suspense fallback={<ModuleLoadingFallback />}>{view}</Suspense>
      </ErrorBoundary>
    </WorkspaceShell>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <PlatformProvider>
        <ModuleRouter />
        <CommandPalette />
        <JuryPitchModal />
        <AuthModal />
        <EmergencySirenOverlay />
      </PlatformProvider>
    </ErrorBoundary>
  );
}
