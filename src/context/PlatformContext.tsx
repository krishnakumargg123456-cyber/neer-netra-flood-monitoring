import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import type {
  ModuleId,
  UserRole,
  RiverBasin,
  FloodAlert,
  SOSRequest,
  RescueTeam,
  MeshNode,
  MeshMessage,
  CommunityReport,
  PlatformUser,
  ActivityLog,
  SafetyChecklistItem,
  NotificationPreference,
  RescueStatus,
  AlertCategory,
  DispatchStage,
  TeamOperationalStatus,
} from '../types';
import {
  INITIAL_BASINS,
  INITIAL_ALERTS,
  INITIAL_SOS_REQUESTS,
  INITIAL_RESCUE_TEAMS,
  INITIAL_MESH_NODES,
  INITIAL_MESH_MESSAGES,
  INITIAL_COMMUNITY_REPORTS,
  INITIAL_USERS,
  INITIAL_LOGS,
  INITIAL_CHECKLIST,
} from '../data/neernetraData';
import { type AppLanguage } from '../data/i18n';
import {
  type AuthUser,
  loadActiveAuthSession,
  persistActiveAuthSession,
  clearActiveAuthSession,
  computeInitials,
} from '../data/authService';
import {
  apiRequest,
  setApiToken,
  subscribeLiveStream,
  type DbStatsInfo,
} from '../data/apiClient';

export type AuthModalMode = 'login' | 'register' | 'forgot';

export interface PendingNavigation {
  module: ModuleId;
  basinId?: string;
  focusMap?: boolean;
}

export const MODULE_LABELS: Record<ModuleId, string> = {
  home: 'Home',
  map: 'Live Flood Map',
  prediction: 'AI Flood Prediction',
  alerts: 'Smart Alert Centre',
  mesh: 'Offline SOS Mesh',
  sos: 'Emergency SOS',
  rescue: 'Rescue Coordination',
  ndrf: 'NDRF Command Dashboard',
  routing: 'Safe Routing & Shelters',
  sensors: 'Sensor Detection Engine',
  monitoring: 'Background Monitoring',
  community: 'Community Updates',
  resources: 'Resources & Safety',
  analytics: 'Analytics & Reports',
  admin: 'Admin Panel',
  about: 'About NeerNetra',
};

const STORAGE_KEY = 'neernetra_platform_state_v2';

interface PersistedState {
  role: UserRole;
  alerts: FloodAlert[];
  sosRequests: SOSRequest[];
  rescueTeams: RescueTeam[];
  meshMessages: MeshMessage[];
  communityReports: CommunityReport[];
  users: PlatformUser[];
  logs: ActivityLog[];
  checklist: SafetyChecklistItem[];
  preferences: NotificationPreference[];
  basins: RiverBasin[];
  helpfulVotedIds?: string[];
  followedLocations?: string[];
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return {
        role: parsed.role || 'Citizen',
        alerts: parsed.alerts || INITIAL_ALERTS,
        sosRequests: parsed.sosRequests || INITIAL_SOS_REQUESTS,
        rescueTeams: parsed.rescueTeams || INITIAL_RESCUE_TEAMS,
        meshMessages: parsed.meshMessages || INITIAL_MESH_MESSAGES,
        communityReports: parsed.communityReports || INITIAL_COMMUNITY_REPORTS,
        users: parsed.users || INITIAL_USERS,
        logs: parsed.logs || INITIAL_LOGS,
        checklist: parsed.checklist || INITIAL_CHECKLIST,
        preferences: parsed.preferences || [
          {
            locationId: 'brahmaputra',
            smsAlerts: true,
            sirenOverride: true,
            heavyRainWarning: true,
            waterLevelRise: true,
            evacuationOrders: true,
          },
          {
            locationId: 'kosi',
            smsAlerts: true,
            sirenOverride: true,
            heavyRainWarning: true,
            waterLevelRise: true,
            evacuationOrders: true,
          },
        ],
        basins: parsed.basins || INITIAL_BASINS,
        helpfulVotedIds: parsed.helpfulVotedIds || [],
        followedLocations: parsed.followedLocations || ['Guwahati & Kaziranga', 'Supaul, Bihar'],
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    role: 'Citizen',
    alerts: INITIAL_ALERTS,
    sosRequests: INITIAL_SOS_REQUESTS,
    rescueTeams: INITIAL_RESCUE_TEAMS,
    meshMessages: INITIAL_MESH_MESSAGES,
    communityReports: INITIAL_COMMUNITY_REPORTS,
    users: INITIAL_USERS,
    logs: INITIAL_LOGS,
    checklist: INITIAL_CHECKLIST,
    preferences: [
      {
        locationId: 'brahmaputra',
        smsAlerts: true,
        sirenOverride: true,
        heavyRainWarning: true,
        waterLevelRise: true,
        evacuationOrders: true,
      },
      {
        locationId: 'kosi',
        smsAlerts: true,
        sirenOverride: true,
        heavyRainWarning: true,
        waterLevelRise: true,
        evacuationOrders: true,
      },
    ],
    basins: INITIAL_BASINS,
    helpfulVotedIds: [],
    followedLocations: ['Guwahati & Kaziranga', 'Supaul, Bihar'],
  };
}

interface PlatformContextValue {
  activeModule: ModuleId;
  setActiveModule: (m: ModuleId) => void;
  selectedBasinId: string;
  setSelectedBasinId: (id: string) => void;
  pendingMapFocusBasinId: string | null;
  pendingNavigation: PendingNavigation | null;
  clearPendingNavigation: () => void;
  openBasinOnMap: (id: string) => void;
  clearPendingMapFocus: () => void;
  role: UserRole;
  setRole: (role: UserRole) => void;
  sirenActive: boolean;
  setSirenActive: (active: boolean) => void;
  sirenAlertTitle: string;
  triggerSiren: (title?: string) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  language: AppLanguage;
  toggleLanguage: () => void;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  pitchModeOpen: boolean;
  setPitchModeOpen: (open: boolean) => void;
  currentUser: AuthUser | null;
  authModalOpen: boolean;
  authModalMode: AuthModalMode;
  setAuthModalOpen: (open: boolean) => void;
  openAuthModal: (mode?: AuthModalMode) => void;
  setAuthSession: (user: AuthUser, rememberMe?: boolean, logLabel?: string) => ModuleId | null;
  updateCurrentUserProfile: (user: AuthUser) => void;
  login: (email: string, role: UserRole, displayName?: string) => void;
  register: (name: string, email: string, role: UserRole) => void;
  logout: () => void;
  basins: RiverBasin[];
  alerts: FloodAlert[];
  sosRequests: SOSRequest[];
  rescueTeams: RescueTeam[];
  meshNodes: MeshNode[];
  meshMessages: MeshMessage[];
  communityReports: CommunityReport[];
  users: PlatformUser[];
  logs: ActivityLog[];
  checklist: SafetyChecklistItem[];
  preferences: NotificationPreference[];
  addSOSRequest: (req: Omit<SOSRequest, 'id' | 'submittedAt' | 'status' | 'gpsBreadcrumbs'>) => SOSRequest;
  updateSOSStatus: (id: string, status: RescueStatus, teamId?: string) => void;
  updateSOSPriority: (id: string, priority: SOSRequest['priority']) => void;
  advanceSOSDispatch: (id: string, stage: DispatchStage, note?: string, teamId?: string) => void;
  updateRescueTeamStatus: (teamId: string, opStatus: TeamOperationalStatus) => void;
  appendGPSBreadcrumb: (sosId: string) => void;
  addAlert: (alert: Omit<FloodAlert, 'id' | 'issuedAt'>) => void;
  updateAlertStatus: (id: string, status: FloodAlert['status']) => void;
  addMeshMessage: (msg: Omit<MeshMessage, 'id' | 'timestamp'>) => void;
  syncMeshMessages: () => number;
  helpfulVotedIds: string[];
  followedLocations: string[];
  addCommunityReport: (
    report: Omit<CommunityReport, 'id' | 'timestamp' | 'verification' | 'upvotes'>
  ) => CommunityReport;
  verifyCommunityReport: (id: string, status: CommunityReport['verification'], note?: string) => void;
  upvoteCommunityReport: (id: string) => void;
  flagCommunityReport: (id: string, reason: string) => void;
  toggleFollowLocation: (locationName: string) => void;
  toggleChecklistItem: (id: string) => void;
  togglePreference: (locationId: string, field: keyof Omit<NotificationPreference, 'locationId'>) => void;
  toggleLocationSubscribed: (locationId: string) => void;
  updateUserRole: (userId: string, role: UserRole) => void;
  toggleUserStatus: (userId: string) => void;
  addActivityLog: (action: string, module: string) => void;
  updateBasinRisk: (basinId: string, riskLevel: RiverBasin['riskLevel']) => void;
  resetDemoData: () => void;
  backendStatus: 'checking' | 'online' | 'offline';
  sseConnected: boolean;
  dbInfo: DbStatsInfo | null;
  geminiConfigured: boolean;
  mlModelVersion: string;
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

function nowTimeIST(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} IST`;
}

function nowHMS(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(
    d.getSeconds()
  ).padStart(2, '0')}`;
}

export const PlatformProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  const [activeModule, setActiveModuleState] = useState<ModuleId>('home');
  const [selectedBasinId, setSelectedBasinId] = useState<string>('brahmaputra');
  const [pendingMapFocusBasinId, setPendingMapFocusBasinId] = useState<string | null>(null);
  const [pendingNavigation, setPendingNavigationState] = useState<PendingNavigation | null>(null);
  const pendingNavigationRef = useRef<PendingNavigation | null>(null);
  const setPendingNavigation = useCallback((next: PendingNavigation | null) => {
    pendingNavigationRef.current = next;
    setPendingNavigationState(next);
  }, []);
  const clearPendingNavigation = useCallback(() => {
    pendingNavigationRef.current = null;
    setPendingNavigationState(null);
  }, []);

  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => loadActiveAuthSession());
  const currentUserRef = useRef<AuthUser | null>(currentUser);
  currentUserRef.current = currentUser;

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login');

  const openAuthModal = useCallback((mode: AuthModalMode = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const setActiveModule = useCallback(
    (m: ModuleId) => {
      if (m !== 'home' && !currentUserRef.current) {
        setPendingNavigation({ module: m });
        openAuthModal('login');
        return;
      }
      setActiveModuleState(m);
    },
    [openAuthModal, setPendingNavigation]
  );

  const openBasinOnMap = useCallback(
    (id: string) => {
      if (!currentUserRef.current) {
        setPendingNavigation({ module: 'map', basinId: id, focusMap: true });
        openAuthModal('login');
        return;
      }
      setSelectedBasinId(id);
      setPendingMapFocusBasinId(id);
      setActiveModuleState('map');
    },
    [openAuthModal, setPendingNavigation]
  );
  const clearPendingMapFocus = useCallback(() => setPendingMapFocusBasinId(null), []);
  const [sirenActive, setSirenActive] = useState(false);
  const [sirenAlertTitle, setSirenAlertTitle] = useState(
    'Flash Flood Emergency — Kaziranga Corridor'
  );
  const [meshNodes] = useState<MeshNode[]>(INITIAL_MESH_NODES);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('neernetra_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('neernetra_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const [language, setLanguage] = useState<AppLanguage>(() => {
    try {
      return localStorage.getItem('neernetra_lang') === 'hi' ? 'hi' : 'en';
    } catch {
      return 'en';
    }
  });
  const toggleLanguage = useCallback(() => {
    setLanguage((prev) => {
      const next: AppLanguage = prev === 'en' ? 'hi' : 'en';
      try {
        localStorage.setItem('neernetra_lang', next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [pitchModeOpen, setPitchModeOpen] = useState(false);
  const [backendStatus, setBackendStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const backendStatusRef = useRef<'checking' | 'online' | 'offline'>('checking');
  backendStatusRef.current = backendStatus;
  const [sseConnected, setSseConnected] = useState(false);
  const [dbInfo, setDbInfo] = useState<DbStatsInfo | null>(null);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [mlModelVersion, setMlModelVersion] = useState('NeerNetra-HydroRF-v2.1');

  // Bootstrap real state from Express + SQLite backend & connect real-time SSE stream only when API is reachable
  useEffect(() => {
    let cancelled = false;
    let unsub: (() => void) | null = null;
    interface BootstrapResp {
      basins?: RiverBasin[];
      alerts?: FloodAlert[];
      sosRequests?: SOSRequest[];
      rescueTeams?: RescueTeam[];
      meshMessages?: MeshMessage[];
      communityReports?: CommunityReport[];
      users?: PlatformUser[];
      logs?: ActivityLog[];
      database?: DbStatsInfo;
      geminiConfigured?: boolean;
      modelVersion?: string;
    }
    apiRequest<BootstrapResp>('/api/v1/bootstrap', { timeoutMs: 3500 }).then((res) => {
      if (cancelled) return;
      if (res.ok && res.data && Array.isArray(res.data.basins)) {
        setBackendStatus('online');
        if (res.data.database) setDbInfo(res.data.database);
        setGeminiConfigured(Boolean(res.data.geminiConfigured));
        if (res.data.modelVersion) setMlModelVersion(res.data.modelVersion);
        setState((prev) => ({
          ...prev,
          basins: res.data!.basins?.length ? res.data!.basins : prev.basins,
          alerts: res.data!.alerts?.length ? res.data!.alerts : prev.alerts,
          sosRequests: res.data!.sosRequests?.length ? res.data!.sosRequests : prev.sosRequests,
          rescueTeams: res.data!.rescueTeams?.length ? res.data!.rescueTeams : prev.rescueTeams,
          meshMessages: res.data!.meshMessages?.length ? res.data!.meshMessages : prev.meshMessages,
          communityReports: res.data!.communityReports?.length ? res.data!.communityReports : prev.communityReports,
          users: res.data!.users?.length ? res.data!.users : prev.users,
          logs: res.data!.logs?.length ? res.data!.logs : prev.logs,
        }));

        unsub = subscribeLiveStream(
          (eventType, payload) => {
            if (cancelled) return;
            setBackendStatus('online');
            if (eventType === 'alert_created') {
              const al = payload as FloodAlert;
              setState((prev) => ({
                ...prev,
                alerts: prev.alerts.some((x) => x.id === al.id) ? prev.alerts : [al, ...prev.alerts],
              }));
            } else if (eventType === 'alert_updated') {
              const al = payload as FloodAlert;
              setState((prev) => ({
                ...prev,
                alerts: prev.alerts.map((x) => (x.id === al.id ? al : x)),
              }));
            } else if (eventType === 'sos_created') {
              const sos = payload as SOSRequest;
              setState((prev) => ({
                ...prev,
                sosRequests: prev.sosRequests.some((x) => x.id === sos.id)
                  ? prev.sosRequests
                  : [sos, ...prev.sosRequests],
              }));
            } else if (eventType === 'sos_updated') {
              const sos = payload as SOSRequest;
              setState((prev) => ({
                ...prev,
                sosRequests: prev.sosRequests.map((x) => (x.id === sos.id ? sos : x)),
              }));
            } else if (eventType === 'community_created') {
              const rpt = payload as CommunityReport;
              setState((prev) => ({
                ...prev,
                communityReports: prev.communityReports.some((x) => x.id === rpt.id)
                  ? prev.communityReports
                  : [rpt, ...prev.communityReports],
              }));
            } else if (eventType === 'community_updated') {
              const rpt = payload as CommunityReport;
              setState((prev) => ({
                ...prev,
                communityReports: prev.communityReports.map((x) => (x.id === rpt.id ? rpt : x)),
              }));
            } else if (eventType === 'mesh_packet') {
              const pkt = payload as MeshMessage;
              setState((prev) => ({
                ...prev,
                meshMessages: prev.meshMessages.some((x) => x.id === pkt.id)
                  ? prev.meshMessages
                  : [pkt, ...prev.meshMessages],
              }));
            } else if (eventType === 'basin_updated') {
              const b = payload as RiverBasin;
              setState((prev) => ({
                ...prev,
                basins: prev.basins.map((x) => (x.id === b.id ? b : x)),
              }));
            } else if (eventType === 'team_updated') {
              const tm = payload as RescueTeam;
              setState((prev) => ({
                ...prev,
                rescueTeams: prev.rescueTeams.map((x) => (x.id === tm.id ? tm : x)),
              }));
            } else if (eventType === 'log_added') {
              const lg = payload as ActivityLog;
              setState((prev) => ({
                ...prev,
                logs: prev.logs.some((x) => x.id === lg.id) ? prev.logs : [lg, ...prev.logs.slice(0, 60)],
              }));
            }
          },
          (connected) => {
            if (!cancelled) setSseConnected(connected);
          }
        );
      } else {
        setBackendStatus('offline');
        setSseConnected(false);
      }
    });

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, []);

  const setAuthSession = useCallback(
    (user: AuthUser, rememberMe = true, logLabel?: string): ModuleId | null => {
      const normalized: AuthUser = {
        ...user,
        avatarInitials: user.avatarInitials || computeInitials(user.name),
        rememberMe,
      };
      currentUserRef.current = normalized;
      setCurrentUser(normalized);
      persistActiveAuthSession(normalized, rememberMe);
      if (normalized.primaryBasinId) {
        setSelectedBasinId(normalized.primaryBasinId);
      }

      // Consume pending navigation captured when a logged-out user clicked on the homepage
      const pending = pendingNavigationRef.current;
      let redirectedTo: ModuleId | null = null;
      if (pending) {
        redirectedTo = pending.module;
        if (pending.basinId) {
          setSelectedBasinId(pending.basinId);
          if (pending.focusMap) {
            setPendingMapFocusBasinId(pending.basinId);
          }
        }
        setActiveModuleState(pending.module);
        clearPendingNavigation();
      }

      setState((prev) => ({
        ...prev,
        role: normalized.role,
        logs: [
          {
            id: `LOG-${Math.floor(100 + Math.random() * 900)}`,
            actor: normalized.name,
            role: normalized.role,
            action:
              logLabel ||
              (normalized.authType === 'preview'
                ? `Started ${normalized.role} preview session`
                : `Signed in to local account (${normalized.role})`),
            module: 'Authentication',
            timestamp: nowTimeIST(),
          },
          ...prev.logs.slice(0, 30),
        ],
      }));
      return redirectedTo;
    },
    [clearPendingNavigation]
  );

  const updateCurrentUserProfile = useCallback((user: AuthUser) => {
    setCurrentUser(user);
    if (user.primaryBasinId) {
      setSelectedBasinId(user.primaryBasinId);
    }
    setState((prev) => ({
      ...prev,
      role: user.role,
      logs: [
        {
          id: `LOG-${Math.floor(100 + Math.random() * 900)}`,
          actor: user.name,
          role: user.role,
          action: `Updated account profile preferences`,
          module: 'Authentication',
          timestamp: nowTimeIST(),
        },
        ...prev.logs.slice(0, 30),
      ],
    }));
  }, []);

  const login = useCallback((email: string, chosenRole: UserRole, displayName?: string) => {
    const derivedName =
      displayName ||
      email
        .split('@')[0]
        .replace(/[._-]/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
    const ts = new Date().toISOString();
    const userObj: AuthUser = {
      id: `PREVIEW-${chosenRole.toUpperCase()}`,
      name: derivedName,
      email,
      role: chosenRole,
      authType: 'preview',
      avatarInitials: computeInitials(derivedName),
      createdAt: ts,
      lastLoginAt: ts,
      rememberMe: true,
    };
    setAuthSession(userObj, true);
  }, [setAuthSession]);

  const register = useCallback((name: string, email: string, chosenRole: UserRole) => {
    const ts = new Date().toISOString();
    const userObj: AuthUser = {
      id: `USR-${Date.now().toString(36).toUpperCase()}`,
      name,
      email,
      role: chosenRole,
      authType: 'local',
      avatarInitials: computeInitials(name),
      createdAt: ts,
      lastLoginAt: ts,
      rememberMe: true,
    };
    setAuthSession(userObj, true, `Created local account (${chosenRole})`);
  }, [setAuthSession]);

  const logout = useCallback(() => {
    currentUserRef.current = null;
    clearPendingNavigation();
    setActiveModuleState('home');
    setCurrentUser((prev) => {
      if (prev) {
        setState((s) => ({
          ...s,
          logs: [
            {
              id: `LOG-${Math.floor(100 + Math.random() * 900)}`,
              actor: prev.name,
              role: prev.role,
              action: 'Signed out of active session',
              module: 'Authentication',
              timestamp: nowTimeIST(),
            },
            ...s.logs.slice(0, 30),
          ],
        }));
      }
      return null;
    });
    setApiToken(null);
    clearActiveAuthSession();
  }, [clearPendingNavigation]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  const addActivityLog = useCallback((action: string, module: string) => {
    setState((prev) => ({
      ...prev,
      logs: [
        {
          id: `LOG-${Math.floor(100 + Math.random() * 900)}`,
          actor: prev.role === 'Admin' || prev.role === 'Authority' ? 'Team CipherNova' : `${prev.role} Session`,
          role: prev.role,
          action,
          module,
          timestamp: nowTimeIST(),
        },
        ...prev.logs.slice(0, 30),
      ],
    }));
  }, []);

  const setRole = useCallback(
    (role: UserRole) => {
      if (!currentUserRef.current) {
        openAuthModal('login');
        return;
      }
      setState((prev) => ({
        ...prev,
        role,
        logs: [
          {
            id: `LOG-${Math.floor(100 + Math.random() * 900)}`,
            actor: 'Session Switcher',
            role,
            action: `Switched active prototype role to ${role}`,
            module: 'Access Control',
            timestamp: nowTimeIST(),
          },
          ...prev.logs.slice(0, 30),
        ],
      }));
    },
    [openAuthModal]
  );

  const triggerSiren = useCallback(
    (title?: string) => {
      if (!currentUserRef.current) {
        setPendingNavigation({ module: 'alerts' });
        openAuthModal('login');
        return;
      }
      if (title) setSirenAlertTitle(title);
      setSirenActive(true);
    },
    [openAuthModal, setPendingNavigation]
  );

  const addSOSRequest = useCallback(
    (req: Omit<SOSRequest, 'id' | 'submittedAt' | 'status' | 'gpsBreadcrumbs'>): SOSRequest => {
      const id = `SOS-${Math.floor(9020 + Math.random() * 950)}`;
      const created: SOSRequest = {
        ...req,
        id,
        status: 'New Request',
        submittedAt: nowTimeIST(),
        gpsBreadcrumbs: [{ lat: req.lat, lng: req.lng, timestamp: nowHMS() }],
      };
      setState((prev) => ({
        ...prev,
        sosRequests: [created, ...prev.sosRequests],
        logs: [
          {
            id: `LOG-${Math.floor(100 + Math.random() * 900)}`,
            actor: req.citizenName,
            role: 'Citizen',
            action: `Submitted ${req.category} request ${id}`,
            module: 'Emergency SOS',
            timestamp: nowTimeIST(),
          },
          ...prev.logs.slice(0, 30),
        ],
      }));
      if (backendStatusRef.current === 'online') {
        void apiRequest('/api/v1/sos/beacon', {
          method: 'POST',
          body: JSON.stringify({ ...req, id }),
        });
      }
      return created;
    },
    []
  );

  const updateSOSStatus = useCallback((id: string, status: RescueStatus, teamId?: string) => {
    const stageFromStatus: DispatchStage =
      status === 'New Request'
        ? 'SOS Received'
        : status === 'Pending'
        ? 'Incident Verified'
        : status === 'Assigned'
        ? 'Rescue Team Dispatched'
        : status === 'Rescue in Progress'
        ? 'Team En Route'
        : status === 'Rescued'
        ? 'Rescue Completed'
        : 'Incident Closed';

    setState((prev) => {
      const actor = `${prev.role} Operator`;
      const ts = nowTimeIST();
      return {
        ...prev,
        sosRequests: prev.sosRequests.map((s) => {
          if (s.id !== id) return s;
          const prevTimeline = s.dispatchTimeline || [
            { stage: 'SOS Received' as DispatchStage, timestamp: s.submittedAt, actor: 'SOS Intake' },
          ];
          return {
            ...s,
            status,
            assignedTeamId: teamId !== undefined ? teamId : s.assignedTeamId,
            dispatchStage: stageFromStatus,
            dispatchedAt: status === 'Assigned' && !s.dispatchedAt ? ts : s.dispatchedAt,
            resolvedAt: (status === 'Rescued' || status === 'Closed') && !s.resolvedAt ? ts : s.resolvedAt,
            dispatchTimeline: [
              ...prevTimeline,
              {
                stage: stageFromStatus,
                timestamp: ts,
                actor,
                note: teamId ? `Assigned team ${teamId}` : `Status changed to ${status}`,
              },
            ],
          };
        }),
        rescueTeams: teamId
          ? prev.rescueTeams.map((t) =>
              t.id === teamId
                ? {
                    ...t,
                    status: status === 'Rescued' || status === 'Closed' ? 'Available' : 'Deployed',
                    operationalStatus: status === 'Rescued' || status === 'Closed' ? 'Available' : 'Assigned',
                    activeIncidentId: status === 'Rescued' || status === 'Closed' ? undefined : id,
                  }
                : t
            )
          : prev.rescueTeams,
        logs: [
          {
            id: `LOG-${Math.floor(100 + Math.random() * 900)}`,
            actor,
            role: prev.role,
            action: `Updated ${id} to "${status}"${teamId ? ` (Team ${teamId})` : ''}`,
            module: 'Rescue Coordination',
            timestamp: ts,
          },
          ...prev.logs.slice(0, 30),
        ],
      };
    });
    if (backendStatusRef.current === 'online') {
      void apiRequest(`/api/v1/sos/${encodeURIComponent(id)}/dispatch`, {
        method: 'PATCH',
        body: JSON.stringify({
          stage: stageFromStatus,
          status,
          teamId,
          note: teamId ? `Assigned team ${teamId}` : `Status changed to ${status}`,
          actor: currentUserRef.current?.name || 'Command Desk',
        }),
      });
    }
  }, []);

  const updateSOSPriority = useCallback((id: string, priority: SOSRequest['priority']) => {
    setState((prev) => {
      const actor = `${prev.role} Operator`;
      const ts = nowTimeIST();
      return {
        ...prev,
        sosRequests: prev.sosRequests.map((s) => {
          if (s.id !== id) return s;
          const prevTimeline = s.dispatchTimeline || [
            { stage: 'SOS Received' as DispatchStage, timestamp: s.submittedAt, actor: 'SOS Intake' },
          ];
          return {
            ...s,
            priority,
            dispatchStage: s.dispatchStage || 'Priority Assigned',
            dispatchTimeline: [
              ...prevTimeline,
              { stage: 'Priority Assigned', timestamp: ts, actor, note: `Priority updated to ${priority}` },
            ],
          };
        }),
        logs: [
          {
            id: `LOG-${Math.floor(100 + Math.random() * 900)}`,
            actor,
            role: prev.role,
            action: `Updated ${id} priority to ${priority}`,
            module: 'Rescue Coordination',
            timestamp: ts,
          },
          ...prev.logs.slice(0, 30),
        ],
      };
    });
    if (backendStatusRef.current === 'online') {
      void apiRequest(`/api/v1/sos/${encodeURIComponent(id)}/dispatch`, {
        method: 'PATCH',
        body: JSON.stringify({
          priority,
          note: `Priority updated to ${priority}`,
          actor: currentUserRef.current?.name || 'Command Desk',
        }),
      });
    }
  }, []);

  const advanceSOSDispatch = useCallback(
    (id: string, stage: DispatchStage, note?: string, teamId?: string) => {
      const statusMap: Record<DispatchStage, RescueStatus> = {
        'SOS Received': 'New Request',
        'Incident Verified': 'Pending',
        'Priority Assigned': 'Pending',
        'Rescue Team Dispatched': 'Assigned',
        'Team En Route': 'Rescue in Progress',
        'Team Reached Location': 'Rescue in Progress',
        'Rescue Completed': 'Rescued',
        'Incident Closed': 'Closed',
      };
      const teamOpMap: Partial<Record<DispatchStage, TeamOperationalStatus>> = {
        'Rescue Team Dispatched': 'Assigned',
        'Team En Route': 'En Route',
        'Team Reached Location': 'On Site',
        'Rescue Completed': 'Available',
        'Incident Closed': 'Available',
      };

      setState((prev) => {
        const actor = `${prev.role} Operator`;
        const ts = nowTimeIST();
        const mappedStatus = statusMap[stage];
        const targetSos = prev.sosRequests.find((s) => s.id === id);
        const effTeamId = teamId !== undefined ? teamId : targetSos?.assignedTeamId;
        const teamOp = teamOpMap[stage];

        return {
          ...prev,
          sosRequests: prev.sosRequests.map((s) => {
            if (s.id !== id) return s;
            const prevTimeline = s.dispatchTimeline || [
              { stage: 'SOS Received' as DispatchStage, timestamp: s.submittedAt, actor: 'SOS Intake' },
            ];
            return {
              ...s,
              status: mappedStatus,
              assignedTeamId: effTeamId,
              dispatchStage: stage,
              dispatchedAt: stage === 'Rescue Team Dispatched' ? ts : s.dispatchedAt,
              resolvedAt:
                stage === 'Rescue Completed' || stage === 'Incident Closed' ? ts : s.resolvedAt,
              dispatchTimeline: [
                ...prevTimeline,
                { stage, timestamp: ts, actor, note: note || `Stage set to ${stage}` },
              ],
            };
          }),
          rescueTeams:
            effTeamId && teamOp
              ? prev.rescueTeams.map((t) =>
                  t.id === effTeamId
                    ? {
                        ...t,
                        operationalStatus: teamOp,
                        status:
                          teamOp === 'Available'
                            ? 'Available'
                            : teamOp === 'En Route'
                            ? 'En Route'
                            : teamOp === 'Unavailable'
                            ? 'Standby'
                            : 'Deployed',
                        activeIncidentId: teamOp === 'Available' ? undefined : id,
                      }
                    : t
                )
              : prev.rescueTeams,
          logs: [
            {
              id: `LOG-${Math.floor(100 + Math.random() * 900)}`,
              actor,
              role: prev.role,
              action: `Workflow ${id}: ${stage}${note ? ` — ${note}` : ''}`,
              module: 'Rescue Coordination',
              timestamp: ts,
            },
            ...prev.logs.slice(0, 30),
          ],
        };
      });
      if (backendStatusRef.current === 'online') {
        void apiRequest(`/api/v1/sos/${encodeURIComponent(id)}/dispatch`, {
          method: 'PATCH',
          body: JSON.stringify({
            stage,
            teamId,
            note,
            actor: currentUserRef.current?.name || 'Command Desk',
          }),
        });
      }
    },
    []
  );

  const updateRescueTeamStatus = useCallback((teamId: string, opStatus: TeamOperationalStatus) => {
    setState((prev) => {
      const legacyStatus: RescueTeam['status'] =
        opStatus === 'Available'
          ? 'Available'
          : opStatus === 'En Route'
          ? 'En Route'
          : opStatus === 'Unavailable'
          ? 'Standby'
          : 'Deployed';
      return {
        ...prev,
        rescueTeams: prev.rescueTeams.map((t) =>
          t.id === teamId
            ? {
                ...t,
                status: legacyStatus,
                operationalStatus: opStatus,
                activeIncidentId: opStatus === 'Available' || opStatus === 'Unavailable' ? undefined : t.activeIncidentId,
              }
            : t
        ),
        logs: [
          {
            id: `LOG-${Math.floor(100 + Math.random() * 900)}`,
            actor: `${prev.role} Operator`,
            role: prev.role,
            action: `Set team ${teamId} operational status to ${opStatus}`,
            module: 'Rescue Coordination',
            timestamp: nowTimeIST(),
          },
          ...prev.logs.slice(0, 30),
        ],
      };
    });
    if (backendStatusRef.current === 'online') {
      void apiRequest(`/api/v1/teams/${encodeURIComponent(teamId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ operationalStatus: opStatus }),
      });
    }
  }, []);

  const appendGPSBreadcrumb = useCallback((sosId: string) => {
    setState((prev) => ({
      ...prev,
      sosRequests: prev.sosRequests.map((s) => {
        if (s.id !== sosId) return s;
        const last = s.gpsBreadcrumbs[s.gpsBreadcrumbs.length - 1] || { lat: s.lat, lng: s.lng };
        const nextLat = Number((last.lat + (Math.random() - 0.42) * 0.0008).toFixed(5));
        const nextLng = Number((last.lng + (Math.random() - 0.42) * 0.0008).toFixed(5));
        return {
          ...s,
          lat: nextLat,
          lng: nextLng,
          gpsBreadcrumbs: [...s.gpsBreadcrumbs.slice(-11), { lat: nextLat, lng: nextLng, timestamp: nowHMS() }],
        };
      }),
    }));
    if (backendStatusRef.current === 'online') {
      void apiRequest(`/api/v1/sos/${encodeURIComponent(sosId)}/gps-breadcrumb`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
    }
  }, []);

  const addAlert = useCallback((alert: Omit<FloodAlert, 'id' | 'issuedAt'>) => {
    const id = `ALT-${Math.floor(2410 + Math.random() * 500)}`;
    setState((prev) => ({
      ...prev,
      alerts: [
        { ...alert, id, issuedAt: `2026-12-20 ${nowTimeIST()}` },
        ...prev.alerts,
      ],
      logs: [
        {
          id: `LOG-${Math.floor(100 + Math.random() * 900)}`,
          actor: `${prev.role} Officer`,
          role: prev.role,
          action: `Published ${alert.category} alert: ${alert.title}`,
          module: 'Smart Alert System',
          timestamp: nowTimeIST(),
        },
        ...prev.logs.slice(0, 30),
      ],
    }));
    if (backendStatusRef.current === 'online') {
      void apiRequest('/api/v1/alerts', {
        method: 'POST',
        body: JSON.stringify({ ...alert, actor: currentUserRef.current?.name || 'Team CipherNova' }),
      });
    }
  }, []);

  const updateAlertStatus = useCallback((id: string, status: FloodAlert['status']) => {
    setState((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) => (a.id === id ? { ...a, status } : a)),
      logs: [
        {
          id: `LOG-${Math.floor(100 + Math.random() * 900)}`,
          actor: `${prev.role} Officer`,
          role: prev.role,
          action: `Updated alert ${id} status to "${status}"`,
          module: 'Smart Alert System',
          timestamp: nowTimeIST(),
        },
        ...prev.logs.slice(0, 30),
      ],
    }));
    if (backendStatusRef.current === 'online') {
      void apiRequest(`/api/v1/alerts/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
    }
  }, []);

  const addMeshMessage = useCallback((msg: Omit<MeshMessage, 'id' | 'timestamp'>) => {
    const id = `MSH-${Math.floor(110 + Math.random() * 880)}`;
    setState((prev) => ({
      ...prev,
      meshMessages: [{ ...msg, id, timestamp: nowTimeIST() }, ...prev.meshMessages],
    }));
    if (backendStatusRef.current === 'online') {
      void apiRequest('/api/v1/mesh/relay-sync', {
        method: 'POST',
        body: JSON.stringify({ packets: [{ ...msg, id, timestamp: nowTimeIST() }] }),
      });
    }
  }, []);

  const syncMeshMessages = useCallback((): number => {
    let count = 0;
    setState((prev) => {
      const updated = prev.meshMessages.map((m) => {
        if (!m.syncedToServer) {
          count += 1;
          return { ...m, syncedToServer: true, deliveryStatus: 'Delivered to Gateway' as const };
        }
        return m;
      });
      return {
        ...prev,
        meshMessages: updated,
      };
    });
    return count;
  }, []);

  const addCommunityReport = useCallback(
    (
      report: Omit<CommunityReport, 'id' | 'timestamp' | 'verification' | 'upvotes'>
    ): CommunityReport => {
      const id = `RPT-${Math.floor(510 + Math.random() * 480)}`;
      const ts = nowTimeIST();
      const isAuthorizedAnnouncement =
        report.category === 'Official Announcement' && report.role === 'Authority';
      const initialVerification: CommunityReport['verification'] = isAuthorizedAnnouncement
        ? 'Verified Authority'
        : 'Pending Review';

      const created: CommunityReport = {
        ...report,
        id,
        timestamp: ts,
        lastUpdated: ts,
        verification: initialVerification,
        upvotes: 0,
        submittedBySession: true,
        sourceLabel: isAuthorizedAnnouncement ? 'VERIFIED AUTHORITY' : 'COMMUNITY REPORT',
        verificationHistory: [
          {
            status: 'Report Submitted',
            actor: report.author,
            role: report.role,
            timestamp: ts,
            note: isAuthorizedAnnouncement
              ? 'Published directly via authorized Authority account.'
              : 'Queued for moderator review before verification.',
          },
        ],
      };

      setState((prev) => ({
        ...prev,
        communityReports: [created, ...prev.communityReports],
        logs: [
          {
            id: `LOG-${Math.floor(100 + Math.random() * 900)}`,
            actor: report.author,
            role: prev.role,
            action: `Submitted ${report.category} ${id} (${initialVerification})`,
            module: 'Community Updates',
            timestamp: ts,
          },
          ...prev.logs.slice(0, 30),
        ],
      }));
      if (backendStatusRef.current === 'online') {
        void apiRequest('/api/v1/community', {
          method: 'POST',
          body: JSON.stringify({ ...report, id, timestamp: ts }),
        });
      }
      return created;
    },
    []
  );

  const verifyCommunityReport = useCallback(
    (id: string, status: CommunityReport['verification'], note?: string) => {
      setState((prev) => {
        const ts = nowTimeIST();
        const actor = `${prev.role} Moderator`;
        return {
          ...prev,
          communityReports: prev.communityReports.map((r) => {
            if (r.id !== id) return r;
            const prevHist = r.verificationHistory || [
              {
                status: 'Report Submitted',
                actor: r.author,
                role: r.role,
                timestamp: r.timestamp,
              },
            ];
            return {
              ...r,
              verification: status,
              reviewerRole: prev.role,
              verifiedAt: ts,
              lastUpdated: ts,
              sourceLabel:
                status === 'Verified Authority'
                  ? 'VERIFIED AUTHORITY'
                  : status === 'Community Verified'
                  ? 'COMMUNITY VERIFIED'
                  : 'COMMUNITY REPORT',
              verificationHistory: [
                ...prevHist,
                {
                  status,
                  actor,
                  role: prev.role,
                  timestamp: ts,
                  note: note || `Decision recorded as ${status}`,
                },
              ],
            };
          }),
          logs: [
            {
              id: `LOG-${Math.floor(100 + Math.random() * 900)}`,
              actor,
              role: prev.role,
              action: `Marked community report ${id} as "${status}"`,
              module: 'Community Updates',
              timestamp: ts,
            },
            ...prev.logs.slice(0, 30),
          ],
        };
      });
      if (backendStatusRef.current === 'online') {
        void apiRequest(`/api/v1/community/${encodeURIComponent(id)}/verify`, {
          method: 'PATCH',
          body: JSON.stringify({ verification: status }),
        });
      }
    },
    []
  );

  const upvoteCommunityReport = useCallback((id: string) => {
    setState((prev) => {
      const voted = prev.helpfulVotedIds || [];
      const already = voted.includes(id);
      return {
        ...prev,
        helpfulVotedIds: already ? voted.filter((v) => v !== id) : [...voted, id],
        communityReports: prev.communityReports.map((r) =>
          r.id === id ? { ...r, upvotes: Math.max(0, r.upvotes + (already ? -1 : 1)) } : r
        ),
      };
    });
    if (backendStatusRef.current === 'online') {
      void apiRequest(`/api/v1/community/${encodeURIComponent(id)}/upvote`, { method: 'POST' });
    }
  }, []);

  const flagCommunityReport = useCallback((id: string, reason: string) => {
    setState((prev) => {
      const ts = nowTimeIST();
      return {
        ...prev,
        communityReports: prev.communityReports.map((r) =>
          r.id === id
            ? {
                ...r,
                flaggedCount: (r.flaggedCount || 0) + 1,
                flaggedReasons: [...(r.flaggedReasons || []), reason],
              }
            : r
        ),
        logs: [
          {
            id: `LOG-${Math.floor(100 + Math.random() * 900)}`,
            actor: `${prev.role} Session`,
            role: prev.role,
            action: `Flagged ${id} for review: ${reason}`,
            module: 'Community Moderation',
            timestamp: ts,
          },
          ...prev.logs.slice(0, 30),
        ],
      };
    });
    if (backendStatusRef.current === 'online') {
      void apiRequest(`/api/v1/community/${encodeURIComponent(id)}/flag`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
    }
  }, []);

  const toggleFollowLocation = useCallback((locationName: string) => {
    setState((prev) => {
      const cur = prev.followedLocations || [];
      const exists = cur.includes(locationName);
      return {
        ...prev,
        followedLocations: exists ? cur.filter((l) => l !== locationName) : [...cur, locationName],
      };
    });
  }, []);

  const toggleChecklistItem = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      checklist: prev.checklist.map((item) => (item.id === id ? { ...item, completed: !item.completed } : item)),
    }));
  }, []);

  const togglePreference = useCallback(
    (locationId: string, field: keyof Omit<NotificationPreference, 'locationId'>) => {
      setState((prev) => ({
        ...prev,
        preferences: prev.preferences.map((p) =>
          p.locationId === locationId ? { ...p, [field]: !p[field] } : p
        ),
      }));
    },
    []
  );

  const toggleLocationSubscribed = useCallback((locationId: string) => {
    setState((prev) => {
      const exists = prev.preferences.some((p) => p.locationId === locationId);
      if (exists) {
        return { ...prev, preferences: prev.preferences.filter((p) => p.locationId !== locationId) };
      }
      return {
        ...prev,
        preferences: [
          ...prev.preferences,
          {
            locationId,
            smsAlerts: true,
            sirenOverride: false,
            heavyRainWarning: true,
            waterLevelRise: true,
            evacuationOrders: true,
          },
        ],
      };
    });
  }, []);

  const updateUserRole = useCallback((userId: string, role: UserRole) => {
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === userId ? { ...u, role } : u)),
    }));
    if (backendStatusRef.current === 'online') {
      void apiRequest(`/api/v1/users/${encodeURIComponent(userId)}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
    }
  }, []);

  const toggleUserStatus = useCallback((userId: string) => {
    const existing = state.users.find((u) => u.id === userId);
    const nextStatus: PlatformUser['status'] = existing?.status === 'Active' ? 'Suspended' : 'Active';
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === userId ? { ...u, status: nextStatus } : u)),
    }));
    if (backendStatusRef.current === 'online') {
      void apiRequest(`/api/v1/users/${encodeURIComponent(userId)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
    }
  }, [state.users]);

  const updateBasinRisk = useCallback((basinId: string, riskLevel: RiverBasin['riskLevel']) => {
    setState((prev) => ({
      ...prev,
      basins: prev.basins.map((b) => (b.id === basinId ? { ...b, riskLevel } : b)),
    }));
    if (backendStatusRef.current === 'online') {
      void apiRequest(`/api/v1/basins/${encodeURIComponent(basinId)}/risk`, {
        method: 'PATCH',
        body: JSON.stringify({ riskLevel }),
      });
    }
  }, []);

  const resetDemoData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setState({
      role: 'Citizen',
      alerts: INITIAL_ALERTS,
      sosRequests: INITIAL_SOS_REQUESTS,
      rescueTeams: INITIAL_RESCUE_TEAMS,
      meshMessages: INITIAL_MESH_MESSAGES,
      communityReports: INITIAL_COMMUNITY_REPORTS,
      users: INITIAL_USERS,
      logs: INITIAL_LOGS,
      checklist: INITIAL_CHECKLIST,
      preferences: [
        {
          locationId: 'brahmaputra',
          smsAlerts: true,
          sirenOverride: true,
          heavyRainWarning: true,
          waterLevelRise: true,
          evacuationOrders: true,
        },
        {
          locationId: 'kosi',
          smsAlerts: true,
          sirenOverride: true,
          heavyRainWarning: true,
          waterLevelRise: true,
          evacuationOrders: true,
        },
      ],
      basins: INITIAL_BASINS,
    });
  }, []);

  // Expose helper for typing alert categories seamlessly
  void (null as unknown as AlertCategory);

  return (
    <PlatformContext.Provider
      value={{
        activeModule,
        setActiveModule,
        selectedBasinId,
        setSelectedBasinId,
        pendingMapFocusBasinId,
        pendingNavigation,
        clearPendingNavigation,
        openBasinOnMap,
        clearPendingMapFocus,
        role: state.role,
        setRole,
        sirenActive,
        setSirenActive,
        sirenAlertTitle,
        triggerSiren,
        theme,
        toggleTheme,
        language,
        toggleLanguage,
        commandPaletteOpen,
        setCommandPaletteOpen,
        pitchModeOpen,
        setPitchModeOpen,
        currentUser,
        authModalOpen,
        authModalMode,
        setAuthModalOpen,
        openAuthModal,
        setAuthSession,
        updateCurrentUserProfile,
        login,
        register,
        logout,
        basins: state.basins,
        alerts: state.alerts,
        sosRequests: state.sosRequests,
        rescueTeams: state.rescueTeams,
        meshNodes,
        meshMessages: state.meshMessages,
        communityReports: state.communityReports,
        users: state.users,
        logs: state.logs,
        checklist: state.checklist,
        preferences: state.preferences,
        addSOSRequest,
        updateSOSStatus,
        updateSOSPriority,
        advanceSOSDispatch,
        updateRescueTeamStatus,
        appendGPSBreadcrumb,
        addAlert,
        updateAlertStatus,
        addMeshMessage,
        syncMeshMessages,
        helpfulVotedIds: state.helpfulVotedIds || [],
        followedLocations: state.followedLocations || [],
        addCommunityReport,
        verifyCommunityReport,
        upvoteCommunityReport,
        flagCommunityReport,
        toggleFollowLocation,
        toggleChecklistItem,
        togglePreference,
        toggleLocationSubscribed,
        updateUserRole,
        toggleUserStatus,
        addActivityLog,
        updateBasinRisk,
        resetDemoData,
        backendStatus,
        sseConnected,
        dbInfo,
        geminiConfigured,
        mlModelVersion,
      }}
    >
      {children}
    </PlatformContext.Provider>
  );
};

export function usePlatform(): PlatformContextValue {
  const ctx = useContext(PlatformContext);
  if (!ctx) throw new Error('usePlatform must be used within PlatformProvider');
  return ctx;
}
