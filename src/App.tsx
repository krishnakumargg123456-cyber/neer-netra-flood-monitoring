/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { PlatformProvider, usePlatform } from './context/PlatformContext';
import { WorkspaceShell } from './components/AppShell';
import { EmergencySirenOverlay } from './components/EmergencySirenOverlay';
import { AuthModal } from './components/AuthModal';
import { HomePage } from './pages/HomePage';
import { LiveFloodMapPage } from './pages/LiveFloodMapPage';
import { AIPredictionPage } from './pages/AIPredictionPage';
import { SmartAlertsPage } from './pages/SmartAlertsPage';
import { OfflineMeshPage } from './pages/OfflineMeshPage';
import { EmergencySOSPage } from './pages/EmergencySOSPage';
import { RescueCoordinationPage } from './pages/RescueCoordinationPage';
import { NDRFDashboardPage } from './pages/NDRFDashboardPage';
import { SafeRoutingPage } from './pages/SafeRoutingPage';
import { SensorDetectionPage } from './pages/SensorDetectionPage';
import { BackgroundMonitoringPage } from './pages/BackgroundMonitoringPage';
import { CommunityPage } from './pages/CommunityPage';
import { ResourcesSafetyPage } from './pages/ResourcesSafetyPage';
import { AnalyticsReportsPage } from './pages/AnalyticsReportsPage';
import { AdminPanelPage } from './pages/AdminPanelPage';
import { AboutPage } from './pages/AboutPage';

const ModuleRouter: React.FC = () => {
  const { activeModule, currentUser } = usePlatform();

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

  return <WorkspaceShell>{view}</WorkspaceShell>;
};

export default function App() {
  return (
    <PlatformProvider>
      <ModuleRouter />
      <AuthModal />
      <EmergencySirenOverlay />
    </PlatformProvider>
  );
}
