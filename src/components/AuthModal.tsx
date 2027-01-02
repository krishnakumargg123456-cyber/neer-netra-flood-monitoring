import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  LogIn,
  UserPlus,
  Eye,
  EyeOff,
  Check,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  KeyRound,
  ArrowLeft,
  ArrowRight,
  LogOut,
  Trash2,
  Bell,
  MapPin,
  Lock,
  Loader2,
  Copy,
  Navigation,
  Shield,
  Sparkles,
  User,
} from 'lucide-react';
import { MODULE_LABELS, usePlatform } from '../context/PlatformContext';
import { NeerNetraLogo } from './ui/NeerNetraLogo';
import { SafeImage } from './ui/Shared';
import { PHOTO_ASSETS } from '../data/neernetraData';
import {
  INDIAN_STATES,
  ROLE_OPTIONS,
  accountEmailExists,
  authenticateAccount,
  changeAccountPassword,
  createPreviewSession,
  deleteLocalAccount,
  evaluatePasswordStrength,
  formatReadableDate,
  formatReadableDateTime,
  generatePrototypeResetCode,
  getCryptoStatusLabel,
  getLoginAttemptStatus,
  getRegisteredAccountsCount,
  isValidEmail,
  isValidIndianPhone,
  registerAccount,
  resetAccountPasswordPrototype,
  updateAccountProfile,
} from '../data/authService';
import { setApiToken } from '../data/apiClient';
import type { ModuleId, UserRole } from '../types';

type ViewMode = 'login' | 'register' | 'forgot' | 'success';
type HubTab = 'profile' | 'security';

const STRENGTH_BAR_COLORS: Record<number, string> = {
  0: 'bg-[#E7E8E1] dark:bg-[#24362D]',
  1: 'bg-[#DC2626]',
  2: 'bg-[#D97706]',
  3: 'bg-[#2F7A53]',
  4: 'bg-[#183D32] dark:bg-[#7BB892]',
};

const STRENGTH_TEXT_COLORS: Record<number, string> = {
  0: 'text-[#525B54] dark:text-[#8EA292]',
  1: 'text-[#B91C1C] dark:text-[#FCA5A5]',
  2: 'text-[#B45309] dark:text-[#FCD34D]',
  3: 'text-[#1E6040] dark:text-[#9FD3B1]',
  4: 'text-[#183D32] dark:text-[#A8D8B9]',
};

const INPUT_CLS =
  'w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAFAF7] dark:bg-[#101915] border border-[#DFDFD6] dark:border-[#2A3E34] text-[#242824] dark:text-[#EEF2EE] placeholder:text-[#7A827B] dark:placeholder:text-[#6B7E71] focus:border-[#183D32] dark:focus:border-[#A8B9A0] focus:outline-none transition-colors';

const LABEL_CLS = 'block text-xs font-medium text-[#3F4841] dark:text-[#C5D1C7] mb-1.5';

export const AuthModal: React.FC = () => {
  const {
    authModalOpen,
    authModalMode,
    setAuthModalOpen,
    currentUser,
    setAuthSession,
    updateCurrentUserProfile,
    logout,
    basins,
    role,
    setRole,
    setActiveModule,
    openBasinOnMap,
    pendingNavigation,
    clearPendingNavigation,
  } = usePlatform();

  const [mode, setMode] = useState<ViewMode>('login');
  const [hubTab, setHubTab] = useState<HubTab>('profile');
  const [regStep, setRegStep] = useState<1 | 2>(1);
  const [forgotStep, setForgotStep] = useState<'email' | 'code' | 'done'>('email');

  // Shared UI states
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [createdUserName, setCreatedUserName] = useState<string>('');
  const [createdBasinId, setCreatedBasinId] = useState<string>('');
  const [redirectedModule, setRedirectedModule] = useState<ModuleId | null>(null);

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginShowPwd, setLoginShowPwd] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [lockSeconds, setLockSeconds] = useState(0);

  // Register form state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [regShowPwd, setRegShowPwd] = useState(false);
  const [regAgree, setRegAgree] = useState(false);
  const [regRole, setRegRole] = useState<UserRole>(role || 'Citizen');
  const [regOrg, setRegOrg] = useState('');
  const [regBadge, setRegBadge] = useState('');
  const [regState, setRegState] = useState('Uttar Pradesh');
  const [regDistrict, setRegDistrict] = useState('');
  const [regBasinId, setRegBasinId] = useState('yamuna-delhi');
  const [regPhone, setRegPhone] = useState('');
  const [regEmergency, setRegEmergency] = useState('');
  const [regAlertsOptIn, setRegAlertsOptIn] = useState(true);

  // Forgot password state
  const [forgotEmail, setForgotEmail] = useState('');
  const [generatedCode, setGeneratedCode] = useState('');
  const [enteredCode, setEnteredCode] = useState('');
  const [resetNewPwd, setResetNewPwd] = useState('');
  const [resetConfirmPwd, setResetConfirmPwd] = useState('');
  const [resetShowPwd, setResetShowPwd] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);

  // Account Hub profile edit state
  const [profName, setProfName] = useState('');
  const [profPhone, setProfPhone] = useState('');
  const [profState, setProfState] = useState('');
  const [profDistrict, setProfDistrict] = useState('');
  const [profBasinId, setProfBasinId] = useState('');
  const [profOrg, setProfOrg] = useState('');
  const [profBadge, setProfBadge] = useState('');
  const [profEmergency, setProfEmergency] = useState('');
  const [profAlertsOptIn, setProfAlertsOptIn] = useState(true);

  // Account Hub security state
  const [currPwd, setCurrPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [newPwdConfirm, setNewPwdConfirm] = useState('');
  const [showChangePwd, setShowChangePwd] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePwd, setDeletePwd] = useState('');

  const wasOpenRef = useRef(false);
  const autoRedirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (autoRedirectTimerRef.current) {
        window.clearTimeout(autoRedirectTimerRef.current);
      }
    };
  }, []);

  // Sync mode only when modal transitions from closed -> open
  useEffect(() => {
    const justOpened = authModalOpen && !wasOpenRef.current;
    wasOpenRef.current = authModalOpen;
    if (!justOpened) return;

    setError(null);
    setNotice(null);
    setBusy(false);
    setCodeCopied(false);
    setDeleteOpen(false);
    setDeletePwd('');
    setRedirectedModule(null);

    if (!currentUser) {
      setMode(authModalMode || 'login');
      setRegStep(1);
      setForgotStep('email');
      const status = getLoginAttemptStatus();
      setLockSeconds(status.locked ? status.secondsRemaining : 0);
    } else {
      setMode('login');
      setHubTab('profile');
      setProfName(currentUser.name);
      setProfPhone(currentUser.phone || '');
      setProfState(currentUser.state || '');
      setProfDistrict(currentUser.district || '');
      setProfBasinId(currentUser.primaryBasinId || basins[0]?.id || '');
      setProfOrg(currentUser.organization || '');
      setProfBadge(currentUser.badgeId || '');
      setProfEmergency(currentUser.emergencyContact || '');
      setProfAlertsOptIn(currentUser.notificationsOptIn ?? true);
    }
  }, [authModalOpen, authModalMode, currentUser, basins]);

  // Escape key closes modal
  useEffect(() => {
    if (!authModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAuthModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authModalOpen, setAuthModalOpen]);

  // Lockout countdown ticker
  useEffect(() => {
    if (!authModalOpen || lockSeconds <= 0) return;
    const timer = window.setInterval(() => {
      const s = getLoginAttemptStatus();
      setLockSeconds(s.locked ? s.secondsRemaining : 0);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [authModalOpen, lockSeconds]);

  const regStrength = useMemo(() => evaluatePasswordStrength(regPassword), [regPassword]);
  const resetStrength = useMemo(() => evaluatePasswordStrength(resetNewPwd), [resetNewPwd]);
  const changeStrength = useMemo(() => evaluatePasswordStrength(newPwd), [newPwd]);
  const regEmailTaken = useMemo(
    () => (regEmail.trim() && isValidEmail(regEmail) ? accountEmailExists(regEmail) : false),
    [regEmail]
  );
  const localAccountCount = authModalOpen ? getRegisteredAccountsCount() : 0;

  if (!authModalOpen) return null;

  const selectedRegRoleMeta = ROLE_OPTIONS.find((r) => r.role === regRole) || ROLE_OPTIONS[0];
  const currentBasinName = (basinId?: string) =>
    basins.find((b) => b.id === basinId)?.name || 'Not selected';

  const switchMode = (next: ViewMode) => {
    setMode(next);
    setError(null);
    setNotice(null);
    setRegStep(1);
    setForgotStep('email');
    if (next === 'forgot' && loginEmail.trim()) {
      setForgotEmail(loginEmail.trim());
    }
  };

  const handleClose = () => {
    if (autoRedirectTimerRef.current) {
      window.clearTimeout(autoRedirectTimerRef.current);
      autoRedirectTimerRef.current = null;
    }
    setLoginPassword('');
    setRegPassword('');
    setRegConfirm('');
    setResetNewPwd('');
    setResetConfirmPwd('');
    setCurrPwd('');
    setNewPwd('');
    setNewPwdConfirm('');
    setDeletePwd('');
    setRedirectedModule(null);
    clearPendingNavigation();
    setAuthModalOpen(false);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const result = await authenticateAccount(loginEmail, loginPassword, rememberMe);
      if (!result.ok) {
        const status = getLoginAttemptStatus();
        if (status.locked) setLockSeconds(status.secondsRemaining);
        setError(result.error);
        return;
      }
      setAuthSession(result.data, rememberMe);
      setLoginPassword('');
      setCreatedUserName(result.data.name);
      setCreatedBasinId(result.data.primaryBasinId || '');
      setAuthModalOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handlePreviewLogin = (chosenRole: UserRole) => {
    setError(null);
    setNotice(null);
    setApiToken(null);
    const previewUser = createPreviewSession(chosenRole);
    setAuthSession(previewUser, true);
    setAuthModalOpen(false);
  };

  const handleRegStep1Next = () => {
    setError(null);
    if (regName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!isValidEmail(regEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (accountEmailExists(regEmail)) {
      setError('This email already has a local account on this browser. Switch to Sign In instead.');
      return;
    }
    if (regPassword.length < 8) {
      setError('Choose a password with at least 8 characters.');
      return;
    }
    if (regPassword !== regConfirm) {
      setError('Passwords do not match.');
      return;
    }
    if (!regAgree) {
      setError('Please confirm the account storage notice before continuing.');
      return;
    }
    setRegStep(2);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regStep === 1) {
      handleRegStep1Next();
      return;
    }
    setError(null);
    if (regPhone && !isValidIndianPhone(regPhone)) {
      setError('Enter a valid 10-digit Indian mobile number or leave it blank.');
      return;
    }
    if (regEmergency && !isValidIndianPhone(regEmergency)) {
      setError('Enter a valid 10-digit emergency contact number or leave it blank.');
      return;
    }
    setBusy(true);
    try {
      const result = await registerAccount({
        name: regName,
        email: regEmail,
        password: regPassword,
        role: regRole,
        phone: regPhone,
        state: regState,
        district: regDistrict,
        primaryBasinId: regBasinId,
        organization: regOrg,
        badgeId: regBadge,
        emergencyContact: regEmergency,
        notificationsOptIn: regAlertsOptIn,
        rememberMe,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setCreatedUserName(result.data.name);
      setCreatedBasinId(result.data.primaryBasinId || '');
      const target = setAuthSession(result.data, rememberMe, `Created account (${result.data.role})`);
      setRedirectedModule(target);
      setRegPassword('');
      setRegConfirm('');
      setMode('success');
      if (target) {
        if (autoRedirectTimerRef.current) window.clearTimeout(autoRedirectTimerRef.current);
        autoRedirectTimerRef.current = window.setTimeout(() => {
          autoRedirectTimerRef.current = null;
          setRedirectedModule(null);
          setAuthModalOpen(false);
        }, 1200);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleForgotEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isValidEmail(forgotEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!accountEmailExists(forgotEmail)) {
      setError('No local account matches that email on this browser.');
      return;
    }
    setGeneratedCode(generatePrototypeResetCode());
    setEnteredCode('');
    setCodeCopied(false);
    setForgotStep('code');
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (enteredCode.trim() !== generatedCode) {
      setError('The 6-digit verification code does not match.');
      return;
    }
    if (resetNewPwd.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (resetNewPwd !== resetConfirmPwd) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const result = await resetAccountPasswordPrototype(forgotEmail, resetNewPwd);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setLoginEmail(forgotEmail.trim());
      setResetNewPwd('');
      setResetConfirmPwd('');
      setForgotStep('done');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setError(null);
    setNotice(null);
    const result = updateAccountProfile(currentUser, {
      name: profName,
      phone: profPhone,
      state: profState,
      district: profDistrict,
      primaryBasinId: profBasinId,
      organization: profOrg,
      badgeId: profBadge,
      emergencyContact: profEmergency,
      notificationsOptIn: profAlertsOptIn,
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    updateCurrentUserProfile(result.data);
    setNotice('Profile saved on this browser.');
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setError(null);
    setNotice(null);
    if (newPwd.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPwd !== newPwdConfirm) {
      setError('New passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const result = await changeAccountPassword(currentUser, currPwd, newPwd);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setCurrPwd('');
      setNewPwd('');
      setNewPwdConfirm('');
      setNotice('Password updated with a fresh salted hash.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!currentUser) return;
    setError(null);
    setBusy(true);
    try {
      const result = await deleteLocalAccount(currentUser, deletePwd);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      logout();
      setDeleteOpen(false);
      setDeletePwd('');
      setMode('login');
      setNotice('Account removed from this browser.');
    } finally {
      setBusy(false);
    }
  };

  const handleSwitchHubRole = (nextRole: UserRole) => {
    if (!currentUser) return;
    setRole(nextRole);
    const updated = updateAccountProfile(currentUser, { role: nextRole });
    if (updated.ok) {
      updateCurrentUserProfile(updated.data);
      setNotice(`Active role updated to ${nextRole}.`);
    }
  };

  const navigateFromHub = (moduleId: ModuleId) => {
    setActiveModule(moduleId);
    handleClose();
  };

  const copyDemoCode = async () => {
    try {
      await navigator.clipboard.writeText(generatedCode);
      setCodeCopied(true);
      window.setTimeout(() => setCodeCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  // Dynamic editorial headline for left split panel
  const panelHeadline = currentUser && mode !== 'success'
    ? 'Your preparedness profile is active.'
    : mode === 'register'
    ? 'One account for calmer monsoon decisions.'
    : mode === 'forgot'
    ? 'Recover access to your local profile.'
    : mode === 'success'
    ? 'Welcome to the NeerNetra network.'
    : 'Welcome back to flood-aware clarity.';

  const panelSubcopy = currentUser && mode !== 'success'
    ? 'Manage your home river basin, emergency contact details, and role-specific access for this browser session.'
    : mode === 'register'
    ? 'Save your district, primary river basin, and emergency details so alerts and SOS forms are ready when you need them.'
    : mode === 'forgot'
    ? 'Reset your local browser password using a temporary verification code generated inside this prototype.'
    : mode === 'success'
    ? 'Your browser-encrypted profile is ready. You can adjust preferences or switch modules anytime.'
    : 'Sign in to access your saved basin preferences, alert controls, and role-specific disaster response workspace.';

  const showAccountHub = Boolean(currentUser && mode !== 'success');

  return (
    <div
      className="fixed inset-0 z-[2200] bg-black/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={handleClose}
    >
      <div
        className="relative w-full max-w-[940px] max-h-[96vh] sm:max-h-[90vh] bg-white dark:bg-[#141F19] border border-[#E7E8E1] dark:border-[#24362D] rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left Editorial Visual Column (Desktop) */}
        <aside className="hidden md:flex md:col-span-5 relative flex-col justify-between p-8 text-[#FAFAF7] overflow-hidden bg-[#183D32]">
          <SafeImage
            src={PHOTO_ASSETS.heroRiver}
            alt="Morning river basin in India"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#0D241C]/88 via-[#15352B]/84 to-[#0B1E18]/94"
          />

          <div className="relative z-10 flex items-center gap-3">
            <div className="bg-white/95 rounded-xl p-1.5 shadow-sm">
              <NeerNetraLogo size={32} />
            </div>
            <div>
              <div className="font-display text-xl font-semibold leading-none tracking-tight text-white">
                NeerNetra
              </div>
              <div className="text-[11px] text-[#C8DACF] mt-1 tracking-wide">
                Predict. Protect. Prepare.
              </div>
            </div>
          </div>

          <div className="relative z-10 space-y-5 my-8">
            <h3 className="font-display text-[28px] leading-[1.18] font-semibold text-white text-balance">
              {panelHeadline}
            </h3>
            <p className="text-[13px] leading-relaxed text-[#D8E5DD]">
              {panelSubcopy}
            </p>

            <div className="pt-3 border-t border-white/15 space-y-3 text-[12.5px] text-[#E6EFE9]">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#A8D1B5] shrink-0 mt-0.5" />
                <span>Home river basin auto-selected across maps, alerts, and safe routing</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-[#A8D1B5] shrink-0 mt-0.5" />
                <span>Passwords hashed in-browser with salted PBKDF2-SHA256 before saving</span>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#A8D1B5] shrink-0 mt-0.5" />
                <span>Transparent prototype roles with clear production verification boundaries</span>
              </div>
            </div>
          </div>

          <div className="relative z-10 pt-4 border-t border-white/15 flex items-center justify-between text-[11px] text-[#B8CEC0]">
            <span>SQLite + offline auth</span>
            <span>Team CipherNova</span>
          </div>
        </aside>

        {/* Right Interactive Column */}
        <section className="md:col-span-7 flex flex-col max-h-[96vh] sm:max-h-[90vh] bg-white dark:bg-[#141F19]">
          {/* Sticky top bar inside modal */}
          <div className="px-5 sm:px-8 pt-5 pb-4 border-b border-[#ECEEE8] dark:border-[#24362D] flex items-start justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="md:hidden shrink-0">
                <NeerNetraLogo size={34} />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0] tracking-wide">
                  {showAccountHub
                    ? `Account Hub · ${currentUser?.authType === 'local' ? 'Local Encrypted Account' : 'Preview Session'}`
                    : mode === 'register'
                    ? `Create Account · Step ${regStep} of 2`
                    : mode === 'forgot'
                    ? 'Account Recovery · Local Prototype'
                    : mode === 'success'
                    ? 'Account Created'
                    : 'NeerNetra Account Access'}
                </div>
                <h2
                  id="auth-modal-title"
                  className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE] leading-tight truncate"
                >
                  {showAccountHub
                    ? currentUser?.name
                    : mode === 'register'
                    ? regStep === 1
                      ? 'Create your account'
                      : 'Region & access role'
                    : mode === 'forgot'
                    ? forgotStep === 'done'
                      ? 'Password updated'
                      : 'Reset your password'
                    : mode === 'success'
                    ? `Welcome, ${createdUserName.split(' ')[0]}`
                    : 'Sign in'}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close account dialog"
              className="p-2 rounded-lg text-[#525B54] dark:text-[#A8B9A0] hover:bg-[#F0EDE5] dark:hover:bg-[#24362D] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Scrollable Form Body */}
          <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-5 sm:py-6">
            {/* Contextual redirect notice when triggered from homepage */}
            {!showAccountHub && mode !== 'success' && pendingNavigation && (
              <div className="mb-4 flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#E8F0E7] dark:bg-[#1E3328] border border-[#CFE0CE] dark:border-[#30503E] text-xs text-[#183D32] dark:text-[#C8E6D2] leading-relaxed">
                <Lock className="w-4 h-4 shrink-0 mt-0.5 text-[#183D32] dark:text-[#A8D1B5]" />
                <span>
                  Sign in or create an account to open <strong>{MODULE_LABELS[pendingNavigation.module]}</strong>. You will continue automatically after signing in.
                </span>
              </div>
            )}

            {/* Inline Error / Success Feedback */}
            {error && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#FEF2F2] dark:bg-[#2B1919] border border-[#FECACA] dark:border-[#5C2B2B] text-xs text-[#991B1B] dark:text-[#FCA5A5] leading-relaxed"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {notice && !error && (
              <div
                role="status"
                className="mb-4 flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#E8F0E7] dark:bg-[#1E3328] border border-[#CFE0CE] dark:border-[#30503E] text-xs text-[#183D32] dark:text-[#B9DEC8] leading-relaxed"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{notice}</span>
              </div>
            )}

            {/* ================= SUCCESS VIEW ================= */}
            {mode === 'success' && (
              <div className="py-4 space-y-6">
                <div className="flex flex-col items-center text-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-[#E8F0E7] dark:bg-[#1F352A] border border-[#CFE0CE] dark:border-[#30503E] flex items-center justify-center text-[#183D32] dark:text-[#A8D1B5]">
                    <CheckCircle2 className="w-7 h-7" />
                  </div>
                  <div className="space-y-1 max-w-sm">
                    <p className="text-sm font-medium text-[#242824] dark:text-[#EEF2EE]">
                      {redirectedModule
                        ? `Account created — opening ${MODULE_LABELS[redirectedModule]}...`
                        : 'Your NeerNetra profile is saved and signed in.'}
                    </p>
                    <p className="text-xs text-[#525B54] dark:text-[#A8B9A0] leading-relaxed">
                      Synced with the local NeerNetra database with salted password hashing (or browser storage when offline).
                      {createdBasinId ? ` Home basin set to ${currentBasinName(createdBasinId)}.` : ''}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                  {createdBasinId && !redirectedModule && (
                    <button
                      type="button"
                      onClick={() => {
                        openBasinOnMap(createdBasinId);
                        handleClose();
                      }}
                      className="py-2.5 px-4 rounded-xl border border-[#DFDFD6] dark:border-[#2A3E34] bg-[#FAFAF7] dark:bg-[#101915] hover:bg-[#F0EDE5] dark:hover:bg-[#1E2E26] text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>Open My Basin on Map</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleClose}
                    className={`py-2.5 px-4 rounded-xl bg-[#183D32] hover:bg-[#112D24] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      createdBasinId && !redirectedModule ? '' : 'sm:col-span-2'
                    }`}
                  >
                    <span>
                      {redirectedModule ? `Continue to ${MODULE_LABELS[redirectedModule]}` : 'Continue to NeerNetra'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* ================= SIGNED-IN ACCOUNT HUB ================= */}
            {showAccountHub && currentUser && (
              <div className="space-y-5">
                {/* Compact Identity Row */}
                <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#ECEEE8] dark:border-[#24362D]">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-[#183D32] text-white font-display text-lg font-semibold flex items-center justify-center shrink-0">
                      {currentUser.avatarInitials}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#242824] dark:text-[#EEF2EE] truncate">
                        {currentUser.email}
                      </div>
                      <div className="text-xs text-[#525B54] dark:text-[#A8B9A0] mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span className="font-medium text-[#183D32] dark:text-[#A8D1B5]">{currentUser.role}</span>
                        <span aria-hidden="true">·</span>
                        <span>Joined {formatReadableDate(currentUser.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setMode('login');
                      setNotice('Signed out cleanly.');
                    }}
                    className="px-3.5 py-2 rounded-xl border border-[#E7E8E1] dark:border-[#2A3E34] text-xs font-semibold text-[#991B1B] dark:text-[#FCA5A5] hover:bg-[#FEF2F2] dark:hover:bg-[#2B1919] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>

                {/* Hub Tabs */}
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#F0EDE5] dark:bg-[#101915] rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setHubTab('profile');
                      setError(null);
                      setNotice(null);
                    }}
                    className={`py-2 px-3 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      hubTab === 'profile'
                        ? 'bg-white dark:bg-[#1A2921] text-[#183D32] dark:text-[#EEF2EE] shadow-xs'
                        : 'text-[#525B54] dark:text-[#A8B9A0] hover:text-[#242824] dark:hover:text-white'
                    }`}
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>Profile & Basin</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHubTab('security');
                      setError(null);
                      setNotice(null);
                    }}
                    className={`py-2 px-3 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      hubTab === 'security'
                        ? 'bg-white dark:bg-[#1A2921] text-[#183D32] dark:text-[#EEF2EE] shadow-xs'
                        : 'text-[#525B54] dark:text-[#A8B9A0] hover:text-[#242824] dark:hover:text-white'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>Security & Role</span>
                  </button>
                </div>

                {hubTab === 'profile' ? (
                  <form onSubmit={handleSaveProfile} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label htmlFor="prof-name" className={LABEL_CLS}>
                          Full Name
                        </label>
                        <input
                          id="prof-name"
                          type="text"
                          value={profName}
                          onChange={(e) => setProfName(e.target.value)}
                          className={INPUT_CLS}
                        />
                      </div>
                      <div>
                        <label htmlFor="prof-phone" className={LABEL_CLS}>
                          Mobile Number (optional)
                        </label>
                        <input
                          id="prof-phone"
                          type="tel"
                          inputMode="tel"
                          value={profPhone}
                          onChange={(e) => setProfPhone(e.target.value)}
                          placeholder="9876543210"
                          className={INPUT_CLS}
                        />
                      </div>
                      <div>
                        <label htmlFor="prof-state" className={LABEL_CLS}>
                          State / UT
                        </label>
                        <select
                          id="prof-state"
                          value={profState}
                          onChange={(e) => setProfState(e.target.value)}
                          className={INPUT_CLS}
                        >
                          <option value="">Select state</option>
                          {INDIAN_STATES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="prof-district" className={LABEL_CLS}>
                          District / City
                        </label>
                        <input
                          id="prof-district"
                          type="text"
                          value={profDistrict}
                          onChange={(e) => setProfDistrict(e.target.value)}
                          placeholder="e.g. Supaul"
                          className={INPUT_CLS}
                        />
                      </div>
                      <div>
                        <label htmlFor="prof-basin" className={LABEL_CLS}>
                          Primary River Basin
                        </label>
                        <select
                          id="prof-basin"
                          value={profBasinId}
                          onChange={(e) => setProfBasinId(e.target.value)}
                          className={INPUT_CLS}
                        >
                          <option value="">Select river basin</option>
                          {basins.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name} ({b.state})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="prof-emergency" className={LABEL_CLS}>
                          Emergency Contact (optional)
                        </label>
                        <input
                          id="prof-emergency"
                          type="tel"
                          inputMode="tel"
                          value={profEmergency}
                          onChange={(e) => setProfEmergency(e.target.value)}
                          placeholder="Family contact number"
                          className={INPUT_CLS}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label htmlFor="prof-org" className={LABEL_CLS}>
                          Organization / Unit (optional)
                        </label>
                        <input
                          id="prof-org"
                          type="text"
                          value={profOrg}
                          onChange={(e) => setProfOrg(e.target.value)}
                          placeholder="e.g. SDRF Unit / Volunteer"
                          className={INPUT_CLS}
                        />
                      </div>
                      <div>
                        <label htmlFor="prof-badge" className={LABEL_CLS}>
                          Badge / Reference ID (optional)
                        </label>
                        <input
                          id="prof-badge"
                          type="text"
                          value={profBadge}
                          onChange={(e) => setProfBadge(e.target.value)}
                          placeholder="e.g. NDRF-09-214"
                          className={INPUT_CLS}
                        />
                      </div>
                    </div>

                    <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[#ECEEE8] dark:border-[#24362D] bg-[#FAFAF7] dark:bg-[#101915] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={profAlertsOptIn}
                        onChange={(e) => setProfAlertsOptIn(e.target.checked)}
                        className="mt-0.5 accent-[#183D32]"
                      />
                      <span className="text-xs text-[#3F4841] dark:text-[#C5D1C7] leading-snug">
                        <span className="font-medium text-[#242824] dark:text-[#EEF2EE]">Prioritize advisories for my home basin</span>
                        <span className="block text-[#525B54] dark:text-[#8EA292] mt-0.5">
                          Updates your default basin across Live Flood Map and Smart Alerts in this session.
                        </span>
                      </span>
                    </label>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => navigateFromHub('alerts')}
                          className="px-3 py-2 rounded-lg border border-[#E7E8E1] dark:border-[#2A3E34] text-xs font-medium text-[#242824] dark:text-[#C5D1C7] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Bell className="w-3.5 h-3.5" />
                          <span>Alerts</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => navigateFromHub('routing')}
                          className="px-3 py-2 rounded-lg border border-[#E7E8E1] dark:border-[#2A3E34] text-xs font-medium text-[#242824] dark:text-[#C5D1C7] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                          <span>Safe Routes</span>
                        </button>
                      </div>
                      <button
                        type="submit"
                        className="px-5 py-2.5 rounded-xl bg-[#183D32] hover:bg-[#112D24] text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Save Profile
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-5">
                    {/* Role Switcher */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#242824] dark:text-[#EEF2EE]">
                          Active Prototype Role
                        </span>
                        <span className="text-[11px] text-[#525B54] dark:text-[#8EA292]">
                          Test role-specific modules
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {ROLE_OPTIONS.map((opt) => (
                          <button
                            key={opt.role}
                            type="button"
                            onClick={() => handleSwitchHubRole(opt.role)}
                            className={`py-2 px-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                              currentUser.role === opt.role
                                ? 'bg-[#183D32] text-white border-[#183D32]'
                                : 'bg-[#FAFAF7] dark:bg-[#101915] text-[#242824] dark:text-[#C5D1C7] border-[#E7E8E1] dark:border-[#2A3E34] hover:bg-[#F0EDE5] dark:hover:bg-[#1E2E26]'
                            }`}
                          >
                            {opt.role}
                          </button>
                        ))}
                      </div>
                      <p className="text-[11px] text-[#525B54] dark:text-[#8EA292]">
                        In production, Responder, Authority, and Admin access require server-verified agency credentials.
                      </p>
                    </div>

                    {/* Session Details */}
                    <div className="p-4 rounded-xl bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEEE8] dark:border-[#24362D] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <span className="text-[#525B54] dark:text-[#8EA292] block">Storage persistence</span>
                        <span className="font-medium text-[#242824] dark:text-[#EEF2EE]">
                          {currentUser.rememberMe ? 'Remembered in this browser' : 'This browser tab only'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#525B54] dark:text-[#8EA292] block">Last sign-in</span>
                        <span className="font-medium text-[#242824] dark:text-[#EEF2EE] tabular-nums">
                          {formatReadableDateTime(currentUser.lastLoginAt)}
                        </span>
                      </div>
                      <div className="sm:col-span-2">
                        <span className="text-[#525B54] dark:text-[#8EA292] block">Credential protection</span>
                        <span className="font-medium text-[#242824] dark:text-[#EEF2EE]">
                          {currentUser.authType === 'local'
                            ? getCryptoStatusLabel()
                            : 'No password stored (ephemeral preview session)'}
                        </span>
                      </div>
                    </div>

                    {/* Change Password (only for real local accounts) */}
                    {currentUser.authType === 'local' ? (
                      <form onSubmit={handleChangePassword} className="space-y-3 pt-1 border-t border-[#ECEEE8] dark:border-[#24362D]">
                        <div className="flex items-center justify-between pt-2">
                          <span className="text-xs font-semibold text-[#242824] dark:text-[#EEF2EE]">
                            Change Password
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowChangePwd((v) => !v)}
                            className="text-[11px] font-medium text-[#183D32] dark:text-[#A8D1B5] hover:underline cursor-pointer"
                          >
                            {showChangePwd ? 'Hide' : 'Show'}
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <input
                            type={showChangePwd ? 'text' : 'password'}
                            value={currPwd}
                            onChange={(e) => setCurrPwd(e.target.value)}
                            placeholder="Current password"
                            autoComplete="current-password"
                            className={INPUT_CLS}
                          />
                          <input
                            type={showChangePwd ? 'text' : 'password'}
                            value={newPwd}
                            onChange={(e) => setNewPwd(e.target.value)}
                            placeholder="New password (8+)"
                            autoComplete="new-password"
                            className={INPUT_CLS}
                          />
                          <input
                            type={showChangePwd ? 'text' : 'password'}
                            value={newPwdConfirm}
                            onChange={(e) => setNewPwdConfirm(e.target.value)}
                            placeholder="Confirm new"
                            autoComplete="new-password"
                            className={INPUT_CLS}
                          />
                        </div>
                        {newPwd && (
                          <div className="flex items-center gap-2 text-[11px]">
                            <div className="flex-1 grid grid-cols-4 gap-1">
                              {[1, 2, 3, 4].map((seg) => (
                                <span
                                  key={seg}
                                  className={`h-1 rounded-full ${
                                    seg <= changeStrength.score
                                      ? STRENGTH_BAR_COLORS[changeStrength.score]
                                      : 'bg-[#E7E8E1] dark:bg-[#24362D]'
                                  }`}
                                />
                              ))}
                            </div>
                            <span className={STRENGTH_TEXT_COLORS[changeStrength.score]}>{changeStrength.label}</span>
                          </div>
                        )}
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={busy}
                            className="px-4 py-2 rounded-xl bg-[#183D32] hover:bg-[#112D24] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                          >
                            Update Password
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="p-3.5 rounded-xl bg-[#F0EDE5]/70 dark:bg-[#1B2922] border border-[#E2DDD0] dark:border-[#2A3E34] flex items-center justify-between gap-3">
                        <p className="text-xs text-[#3F4841] dark:text-[#C5D1C7]">
                          You are in a quick preview session. Create a local account to save your own password-protected profile.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            logout();
                            setMode('register');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#183D32] text-white text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Create Account
                        </button>
                      </div>
                    )}

                    {/* Delete Account */}
                    <div className="pt-3 border-t border-[#ECEEE8] dark:border-[#24362D]">
                      {!deleteOpen ? (
                        <button
                          type="button"
                          onClick={() => setDeleteOpen(true)}
                          className="text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>
                            {currentUser.authType === 'local'
                              ? 'Delete this local account from browser'
                              : 'End preview session'}
                          </span>
                        </button>
                      ) : (
                        <div className="p-3.5 rounded-xl bg-[#FEF2F2] dark:bg-[#2B1919] border border-[#FECACA] dark:border-[#5C2B2B] space-y-2.5">
                          <p className="text-xs text-[#991B1B] dark:text-[#FCA5A5] font-medium">
                            {currentUser.authType === 'local'
                              ? 'Enter your password to permanently remove this account from this browser.'
                              : 'Confirm ending this preview session.'}
                          </p>
                          {currentUser.authType === 'local' && (
                            <input
                              type="password"
                              value={deletePwd}
                              onChange={(e) => setDeletePwd(e.target.value)}
                              placeholder="Current password"
                              className={INPUT_CLS}
                            />
                          )}
                          <div className="flex items-center gap-2 justify-end">
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteOpen(false);
                                setDeletePwd('');
                              }}
                              className="px-3 py-1.5 rounded-lg border border-[#E7E8E1] dark:border-[#4A3030] text-xs font-medium text-[#242824] dark:text-[#EEF2EE] cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={handleDeleteAccount}
                              disabled={busy}
                              className="px-3 py-1.5 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ================= LOGGED-OUT AUTH FLOWS ================= */}
            {!showAccountHub && mode !== 'success' && (
              <div className="space-y-5">
                {/* Mode Segmented Switcher (Login / Create Account) */}
                {mode !== 'forgot' && (
                  <div className="grid grid-cols-2 gap-1 p-1 bg-[#F0EDE5] dark:bg-[#101915] rounded-xl">
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className={`py-2.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                        mode === 'login'
                          ? 'bg-white dark:bg-[#1A2921] text-[#183D32] dark:text-[#EEF2EE] shadow-xs'
                          : 'text-[#525B54] dark:text-[#A8B9A0] hover:text-[#242824] dark:hover:text-white'
                      }`}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      className={`py-2.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                        mode === 'register'
                          ? 'bg-white dark:bg-[#1A2921] text-[#183D32] dark:text-[#EEF2EE] shadow-xs'
                          : 'text-[#525B54] dark:text-[#A8B9A0] hover:text-[#242824] dark:hover:text-white'
                      }`}
                    >
                      Create Account
                    </button>
                  </div>
                )}

                {/* ---------------- SIGN IN FORM ---------------- */}
                {mode === 'login' && (
                  <form onSubmit={handleLoginSubmit} className="space-y-4">
                    <div>
                      <label htmlFor="login-email" className={LABEL_CLS}>
                        Email Address
                      </label>
                      <input
                        id="login-email"
                        type="email"
                        autoComplete="email"
                        autoFocus
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        placeholder="you@example.com"
                        className={INPUT_CLS}
                        required
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label htmlFor="login-password" className="text-xs font-medium text-[#3F4841] dark:text-[#C5D1C7]">
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={() => switchMode('forgot')}
                          className="text-xs font-medium text-[#183D32] dark:text-[#A8D1B5] hover:underline cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="relative">
                        <input
                          id="login-password"
                          type={loginShowPwd ? 'text' : 'password'}
                          autoComplete="current-password"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="Enter your password"
                          className={`${INPUT_CLS} pr-11`}
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setLoginShowPwd((v) => !v)}
                          aria-label={loginShowPwd ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#525B54] dark:text-[#A8B9A0] hover:text-[#183D32] dark:hover:text-white cursor-pointer"
                        >
                          {loginShowPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <label className="inline-flex items-center gap-2 text-xs text-[#3F4841] dark:text-[#C5D1C7] cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="rounded accent-[#183D32]"
                        />
                        <span>Remember me on this browser</span>
                      </label>
                      {localAccountCount > 0 && (
                        <span className="text-[11px] text-[#525B54] dark:text-[#8EA292] tabular-nums">
                          {localAccountCount} saved local {localAccountCount === 1 ? 'account' : 'accounts'}
                        </span>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={busy || lockSeconds > 0}
                      className="w-full py-3 px-5 rounded-xl bg-[#183D32] hover:bg-[#112D24] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      {busy ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Verifying...</span>
                        </>
                      ) : lockSeconds > 0 ? (
                        <span>Try again in {lockSeconds}s</span>
                      ) : (
                        <>
                          <LogIn className="w-4 h-4" />
                          <span>Sign In</span>
                        </>
                      )}
                    </button>

                    {/* Divider */}
                    <div className="relative py-2 flex items-center">
                      <div className="flex-1 border-t border-[#ECEEE8] dark:border-[#24362D]" />
                      <span className="px-3 text-[11px] font-medium text-[#525B54] dark:text-[#8EA292]">
                        Quick Preview Access · No password
                      </span>
                      <div className="flex-1 border-t border-[#ECEEE8] dark:border-[#24362D]" />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {ROLE_OPTIONS.map((opt) => (
                        <button
                          key={opt.role}
                          type="button"
                          onClick={() => handlePreviewLogin(opt.role)}
                          className="py-2 px-2.5 rounded-xl border border-[#E7E8E1] dark:border-[#2A3E34] bg-[#FAFAF7] dark:bg-[#101915] hover:bg-[#E8F0E7] dark:hover:bg-[#1F352A] hover:border-[#C5D8C4] dark:hover:border-[#365445] text-xs font-medium text-[#183D32] dark:text-[#DCE8DF] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Sparkles className="w-3 h-3 opacity-70 shrink-0" />
                          <span>{opt.role}</span>
                        </button>
                      ))}
                    </div>

                    <p className="text-center text-xs text-[#525B54] dark:text-[#A8B9A0] pt-1">
                      New to NeerNetra?{' '}
                      <button
                        type="button"
                        onClick={() => switchMode('register')}
                        className="font-semibold text-[#183D32] dark:text-[#A8D1B5] hover:underline cursor-pointer"
                      >
                        Create an account
                      </button>
                    </p>
                  </form>
                )}

                {/* ---------------- CREATE ACCOUNT 2-STEP WIZARD ---------------- */}
                {mode === 'register' && (
                  <form onSubmit={handleRegisterSubmit} className="space-y-4">
                    {/* 2-Step Progress Strip */}
                    <div className="grid grid-cols-2 gap-2.5 pb-1">
                      <button
                        type="button"
                        onClick={() => setRegStep(1)}
                        className="text-left group cursor-pointer"
                      >
                        <div className="h-1.5 rounded-full bg-[#183D32] dark:bg-[#7BB892] mb-1.5" />
                        <span className="text-[11px] font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                          1. Credentials
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (regStep === 1) handleRegStep1Next();
                        }}
                        className="text-left cursor-pointer"
                      >
                        <div
                          className={`h-1.5 rounded-full mb-1.5 transition-colors ${
                            regStep === 2
                              ? 'bg-[#183D32] dark:bg-[#7BB892]'
                              : 'bg-[#E7E8E1] dark:bg-[#24362D]'
                          }`}
                        />
                        <span
                          className={`text-[11px] font-semibold ${
                            regStep === 2
                              ? 'text-[#183D32] dark:text-[#EEF2EE]'
                              : 'text-[#525B54] dark:text-[#8EA292]'
                          }`}
                        >
                          2. Role & Basin
                        </span>
                      </button>
                    </div>

                    {regStep === 1 ? (
                      <>
                        <div>
                          <label htmlFor="reg-name" className={LABEL_CLS}>
                            Full Name
                          </label>
                          <input
                            id="reg-name"
                            type="text"
                            autoComplete="name"
                            autoFocus
                            value={regName}
                            onChange={(e) => setRegName(e.target.value)}
                            placeholder="Your full name"
                            className={INPUT_CLS}
                            required
                          />
                        </div>

                        <div>
                          <label htmlFor="reg-email" className={LABEL_CLS}>
                            Email Address
                          </label>
                          <input
                            id="reg-email"
                            type="email"
                            autoComplete="email"
                            value={regEmail}
                            onChange={(e) => setRegEmail(e.target.value)}
                            placeholder="name@example.com"
                            aria-invalid={regEmailTaken}
                            className={`${INPUT_CLS} ${
                              regEmailTaken ? 'border-[#DC2626] dark:border-[#991B1B]' : ''
                            }`}
                            required
                          />
                          {regEmailTaken && (
                            <p className="text-[11px] text-[#B91C1C] dark:text-[#FCA5A5] mt-1">
                              An account with this email already exists on this browser.{' '}
                              <button
                                type="button"
                                onClick={() => {
                                  setLoginEmail(regEmail.trim());
                                  switchMode('login');
                                }}
                                className="underline font-semibold cursor-pointer"
                              >
                                Sign in instead
                              </button>
                            </p>
                          )}
                        </div>

                        <div>
                          <label htmlFor="reg-password" className={LABEL_CLS}>
                            Password
                          </label>
                          <div className="relative">
                            <input
                              id="reg-password"
                              type={regShowPwd ? 'text' : 'password'}
                              autoComplete="new-password"
                              value={regPassword}
                              onChange={(e) => setRegPassword(e.target.value)}
                              placeholder="Minimum 8 characters"
                              className={`${INPUT_CLS} pr-11`}
                              required
                            />
                            <button
                              type="button"
                              onClick={() => setRegShowPwd((v) => !v)}
                              aria-label={regShowPwd ? 'Hide password' : 'Show password'}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#525B54] dark:text-[#A8B9A0] hover:text-[#183D32] dark:hover:text-white cursor-pointer"
                            >
                              {regShowPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>

                          {/* Live Strength Bar & Checklist */}
                          <div className="mt-2.5 space-y-2">
                            <div className="flex items-center gap-2.5">
                              <div className="flex-1 grid grid-cols-4 gap-1">
                                {[1, 2, 3, 4].map((seg) => (
                                  <span
                                    key={seg}
                                    className={`h-1.5 rounded-full transition-colors ${
                                      seg <= regStrength.score
                                        ? STRENGTH_BAR_COLORS[regStrength.score]
                                        : 'bg-[#E7E8E1] dark:bg-[#24362D]'
                                    }`}
                                  />
                                ))}
                              </div>
                              <span
                                className={`text-[11px] font-semibold w-16 text-right ${STRENGTH_TEXT_COLORS[regStrength.score]}`}
                              >
                                {regPassword ? regStrength.label : 'Strength'}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-x-3.5 gap-y-1 text-[11px]">
                              {[
                                { ok: regStrength.checks.length, label: '8+ chars' },
                                { ok: regStrength.checks.upper && regStrength.checks.lower, label: 'Upper & lower' },
                                { ok: regStrength.checks.number, label: 'Number' },
                                { ok: regStrength.checks.special, label: 'Symbol' },
                              ].map((item) => (
                                <span
                                  key={item.label}
                                  className={`inline-flex items-center gap-1 ${
                                    item.ok
                                      ? 'text-[#183D32] dark:text-[#9FD3B1] font-medium'
                                      : 'text-[#6A736C] dark:text-[#7E9183]'
                                  }`}
                                >
                                  <Check className={`w-3 h-3 ${item.ok ? 'opacity-100' : 'opacity-30'}`} />
                                  <span>{item.label}</span>
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div>
                          <label htmlFor="reg-confirm" className={LABEL_CLS}>
                            Confirm Password
                          </label>
                          <input
                            id="reg-confirm"
                            type={regShowPwd ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={regConfirm}
                            onChange={(e) => setRegConfirm(e.target.value)}
                            placeholder="Re-enter your password"
                            className={INPUT_CLS}
                            required
                          />
                          {regConfirm && regPassword !== regConfirm && (
                            <p className="text-[11px] text-[#B91C1C] dark:text-[#FCA5A5] mt-1">
                              Passwords do not match yet.
                            </p>
                          )}
                          {regConfirm && regPassword === regConfirm && regPassword.length >= 8 && (
                            <p className="text-[11px] text-[#183D32] dark:text-[#9FD3B1] mt-1 inline-flex items-center gap-1">
                              <Check className="w-3 h-3" />
                              <span>Passwords match</span>
                            </p>
                          )}
                        </div>

                        <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={regAgree}
                            onChange={(e) => setRegAgree(e.target.checked)}
                            className="mt-0.5 accent-[#183D32]"
                          />
                          <span className="text-[11.5px] text-[#525B54] dark:text-[#A8B9A0] leading-relaxed">
                            I understand my password is salted and hashed via scrypt on the local NeerNetra SQLite API when online, or via browser storage ({getCryptoStatusLabel().toLowerCase()}) in offline mode.
                          </span>
                        </label>

                        <button
                          type="button"
                          onClick={handleRegStep1Next}
                          className="w-full py-3 px-5 rounded-xl bg-[#183D32] hover:bg-[#112D24] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <span>Continue to Role & Basin</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <>
                        {/* Role Selector Cards */}
                        <div className="space-y-2">
                          <span className="block text-xs font-medium text-[#3F4841] dark:text-[#C5D1C7]">
                            Select Access Role
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {ROLE_OPTIONS.map((opt) => {
                              const active = regRole === opt.role;
                              return (
                                <button
                                  key={opt.role}
                                  type="button"
                                  onClick={() => setRegRole(opt.role)}
                                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                                    active
                                      ? 'bg-[#E8F0E7] dark:bg-[#1F352A] border-[#183D32] dark:border-[#7BB892]'
                                      : 'bg-[#FAFAF7] dark:bg-[#101915] border-[#E7E8E1] dark:border-[#2A3E34] hover:bg-[#F0EDE5] dark:hover:bg-[#1B2A22]'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE]">
                                      {opt.label}
                                    </span>
                                    {active && (
                                      <CheckCircle2 className="w-3.5 h-3.5 text-[#183D32] dark:text-[#9FD3B1] shrink-0" />
                                    )}
                                  </div>
                                  <p className="text-[11px] text-[#525B54] dark:text-[#A8B9A0] mt-0.5 leading-snug">
                                    {opt.summary}
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                          <p className="text-[11px] text-[#525B54] dark:text-[#8EA292]">
                            {selectedRegRoleMeta.verificationNote} · {selectedRegRoleMeta.modulesHint}
                          </p>
                        </div>

                        {selectedRegRoleMeta.requiresAgencyInProd && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#FAFAF7] dark:bg-[#101915] border border-[#ECEEE8] dark:border-[#24362D]">
                            <div>
                              <label htmlFor="reg-org" className={LABEL_CLS}>
                                Agency / Unit (optional)
                              </label>
                              <input
                                id="reg-org"
                                type="text"
                                value={regOrg}
                                onChange={(e) => setRegOrg(e.target.value)}
                                placeholder="e.g. NDRF 9th Bn / DDMA"
                                className={INPUT_CLS}
                              />
                            </div>
                            <div>
                              <label htmlFor="reg-badge" className={LABEL_CLS}>
                                Official ID Ref (optional)
                              </label>
                              <input
                                id="reg-badge"
                                type="text"
                                value={regBadge}
                                onChange={(e) => setRegBadge(e.target.value)}
                                placeholder="Verified in production"
                                className={INPUT_CLS}
                              />
                            </div>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label htmlFor="reg-state" className={LABEL_CLS}>
                              State / UT
                            </label>
                            <select
                              id="reg-state"
                              value={regState}
                              onChange={(e) => setRegState(e.target.value)}
                              className={INPUT_CLS}
                            >
                              {INDIAN_STATES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label htmlFor="reg-district" className={LABEL_CLS}>
                              District / City (optional)
                            </label>
                            <input
                              id="reg-district"
                              type="text"
                              value={regDistrict}
                              onChange={(e) => setRegDistrict(e.target.value)}
                              placeholder="e.g. Supaul, Patna"
                              className={INPUT_CLS}
                            />
                          </div>
                        </div>

                        <div>
                          <label htmlFor="reg-basin" className={LABEL_CLS}>
                            Primary River Basin
                          </label>
                          <select
                            id="reg-basin"
                            value={regBasinId}
                            onChange={(e) => setRegBasinId(e.target.value)}
                            className={INPUT_CLS}
                          >
                            {basins.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.name} — {b.state}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label htmlFor="reg-phone" className={LABEL_CLS}>
                              Mobile Number (optional)
                            </label>
                            <input
                              id="reg-phone"
                              type="tel"
                              inputMode="tel"
                              value={regPhone}
                              onChange={(e) => setRegPhone(e.target.value)}
                              placeholder="10-digit Indian mobile"
                              className={INPUT_CLS}
                            />
                          </div>
                          <div>
                            <label htmlFor="reg-emergency" className={LABEL_CLS}>
                              Emergency Contact (optional)
                            </label>
                            <input
                              id="reg-emergency"
                              type="tel"
                              inputMode="tel"
                              value={regEmergency}
                              onChange={(e) => setRegEmergency(e.target.value)}
                              placeholder="Family contact number"
                              className={INPUT_CLS}
                            />
                          </div>
                        </div>

                        <label className="flex items-center gap-2.5 text-xs text-[#3F4841] dark:text-[#C5D1C7] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={regAlertsOptIn}
                            onChange={(e) => setRegAlertsOptIn(e.target.checked)}
                            className="accent-[#183D32]"
                          />
                          <span>Focus map & alert preferences on my chosen river basin</span>
                        </label>

                        <div className="flex items-center gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setError(null);
                              setRegStep(1);
                            }}
                            className="px-4 py-3 rounded-xl border border-[#DFDFD6] dark:border-[#2A3E34] text-xs font-semibold text-[#242824] dark:text-[#EEF2EE] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>Back</span>
                          </button>
                          <button
                            type="submit"
                            disabled={busy}
                            className="flex-1 py-3 px-5 rounded-xl bg-[#183D32] hover:bg-[#112D24] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                          >
                            {busy ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>Creating Account...</span>
                              </>
                            ) : (
                              <>
                                <UserPlus className="w-4 h-4" />
                                <span>Create Account</span>
                              </>
                            )}
                          </button>
                        </div>
                      </>
                    )}

                    <p className="text-center text-xs text-[#525B54] dark:text-[#A8B9A0] pt-1">
                      Already have an account?{' '}
                      <button
                        type="button"
                        onClick={() => switchMode('login')}
                        className="font-semibold text-[#183D32] dark:text-[#A8D1B5] hover:underline cursor-pointer"
                      >
                        Sign in
                      </button>
                    </p>
                  </form>
                )}

                {/* ---------------- FORGOT / RESET PASSWORD ---------------- */}
                {mode === 'forgot' && (
                  <div className="space-y-4">
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="text-xs font-medium text-[#525B54] dark:text-[#A8B9A0] hover:text-[#183D32] dark:hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back to Sign In</span>
                    </button>

                    {forgotStep === 'email' && (
                      <form onSubmit={handleForgotEmailSubmit} className="space-y-4">
                        <p className="text-xs text-[#525B54] dark:text-[#A8B9A0] leading-relaxed">
                          Enter the email address for your local browser account. Because this prototype does not connect to an email server, a temporary 6-digit recovery code will be displayed on screen.
                        </p>
                        <div>
                          <label htmlFor="forgot-email" className={LABEL_CLS}>
                            Registered Email Address
                          </label>
                          <input
                            id="forgot-email"
                            type="email"
                            autoComplete="email"
                            autoFocus
                            value={forgotEmail}
                            onChange={(e) => setForgotEmail(e.target.value)}
                            placeholder="name@example.com"
                            className={INPUT_CLS}
                            required
                          />
                        </div>
                        <button
                          type="submit"
                          className="w-full py-3 px-5 rounded-xl bg-[#183D32] hover:bg-[#112D24] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <KeyRound className="w-4 h-4" />
                          <span>Generate Recovery Code</span>
                        </button>
                      </form>
                    )}

                    {forgotStep === 'code' && (
                      <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                        <div className="p-3.5 rounded-xl bg-[#F0EDE5] dark:bg-[#1C2A22] border border-[#E2DDD0] dark:border-[#2E4237] flex items-center justify-between gap-3">
                          <div>
                            <div className="text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0]">
                              Simulated verification code (no email sent)
                            </div>
                            <div className="font-mono text-xl font-semibold tracking-[0.22em] text-[#183D32] dark:text-[#EEF2EE] tabular-nums mt-0.5">
                              {generatedCode}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={copyDemoCode}
                            className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#141F19] border border-[#DFDFD6] dark:border-[#2A3E34] text-xs font-medium text-[#183D32] dark:text-[#DCE8DF] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                          >
                            {codeCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{codeCopied ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>

                        <div>
                          <label htmlFor="reset-code" className={LABEL_CLS}>
                            Enter 6-Digit Code
                          </label>
                          <input
                            id="reset-code"
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            value={enteredCode}
                            onChange={(e) => setEnteredCode(e.target.value.replace(/\D/g, ''))}
                            placeholder="123456"
                            className={`${INPUT_CLS} font-mono tracking-[0.2em] tabular-nums`}
                            required
                          />
                        </div>

                        <div>
                          <label htmlFor="reset-new-pwd" className={LABEL_CLS}>
                            New Password
                          </label>
                          <div className="relative">
                            <input
                              id="reset-new-pwd"
                              type={resetShowPwd ? 'text' : 'password'}
                              autoComplete="new-password"
                              value={resetNewPwd}
                              onChange={(e) => setResetNewPwd(e.target.value)}
                              placeholder="Minimum 8 characters"
                              className={`${INPUT_CLS} pr-11`}
                              required
                            />
                            <button
                              type="button"
                              onClick={() => setResetShowPwd((v) => !v)}
                              aria-label={resetShowPwd ? 'Hide password' : 'Show password'}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#525B54] dark:text-[#A8B9A0] cursor-pointer"
                            >
                              {resetShowPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>
                          {resetNewPwd && (
                            <div className="flex items-center gap-2 mt-2 text-[11px]">
                              <div className="flex-1 grid grid-cols-4 gap-1">
                                {[1, 2, 3, 4].map((seg) => (
                                  <span
                                    key={seg}
                                    className={`h-1 rounded-full ${
                                      seg <= resetStrength.score
                                        ? STRENGTH_BAR_COLORS[resetStrength.score]
                                        : 'bg-[#E7E8E1] dark:bg-[#24362D]'
                                    }`}
                                  />
                                ))}
                              </div>
                              <span className={STRENGTH_TEXT_COLORS[resetStrength.score]}>{resetStrength.label}</span>
                            </div>
                          )}
                        </div>

                        <div>
                          <label htmlFor="reset-confirm-pwd" className={LABEL_CLS}>
                            Confirm New Password
                          </label>
                          <input
                            id="reset-confirm-pwd"
                            type={resetShowPwd ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={resetConfirmPwd}
                            onChange={(e) => setResetConfirmPwd(e.target.value)}
                            placeholder="Re-enter new password"
                            className={INPUT_CLS}
                            required
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={busy}
                          className="w-full py-3 px-5 rounded-xl bg-[#183D32] hover:bg-[#112D24] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                          <span>Reset Password</span>
                        </button>
                      </form>
                    )}

                    {forgotStep === 'done' && (
                      <div className="py-4 text-center space-y-4">
                        <div className="w-12 h-12 rounded-2xl bg-[#E8F0E7] dark:bg-[#1F352A] mx-auto flex items-center justify-center text-[#183D32] dark:text-[#A8D1B5]">
                          <CheckCircle2 className="w-6 h-6" />
                        </div>
                        <p className="text-sm text-[#242824] dark:text-[#EEF2EE]">
                          Your password for <span className="font-semibold">{forgotEmail}</span> has been updated locally.
                        </p>
                        <button
                          type="button"
                          onClick={() => switchMode('login')}
                          className="px-6 py-2.5 rounded-xl bg-[#183D32] hover:bg-[#112D24] text-white text-xs font-semibold cursor-pointer"
                        >
                          Return to Sign In
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Honest Storage & Auth Note */}
                <p className="pt-3 border-t border-[#ECEEE8] dark:border-[#24362D] text-[11px] text-[#525B54] dark:text-[#8EA292] leading-relaxed">
                  Uses salted scrypt + HMAC bearer sessions on the NeerNetra Express/SQLite backend when reachable, with automatic offline fallback using {getCryptoStatusLabel().toLowerCase()}. No SMS OTP or external email server is required.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
