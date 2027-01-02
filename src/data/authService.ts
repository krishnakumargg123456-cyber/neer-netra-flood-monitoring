import type { UserRole } from '../types';
import { apiRequest, setApiToken } from './apiClient';

export type AuthType = 'local' | 'preview';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  authType: AuthType;
  phone?: string;
  state?: string;
  district?: string;
  primaryBasinId?: string;
  organization?: string;
  badgeId?: string;
  emergencyContact?: string;
  avatarInitials: string;
  createdAt: string;
  lastLoginAt: string;
  rememberMe?: boolean;
  notificationsOptIn?: boolean;
}

interface StoredAccountRecord {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  state?: string;
  district?: string;
  primaryBasinId?: string;
  organization?: string;
  badgeId?: string;
  emergencyContact?: string;
  createdAt: string;
  lastLoginAt: string;
  notificationsOptIn?: boolean;
  passwordSalt: string;
  passwordHash: string;
  hashAlgo: 'pbkdf2-sha256' | 'sha256-fallback';
}

interface LoginAttemptState {
  count: number;
  lockedUntil: number | null;
}

const ACCOUNTS_KEY = 'neernetra_accounts_v2';
const ACTIVE_SESSION_LOCAL_KEY = 'neernetra_auth_user';
const ACTIVE_SESSION_TEMP_KEY = 'neernetra_auth_session';
const ATTEMPTS_KEY = 'neernetra_auth_attempts_v1';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 30_000;
const PBKDF2_ITERATIONS = 100_000;

export const INDIAN_STATES: string[] = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi (NCT)',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu & Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

export interface RoleOptionMeta {
  role: UserRole;
  label: string;
  summary: string;
  verificationNote: string;
  requiresAgencyInProd: boolean;
  modulesHint: string;
}

export const ROLE_OPTIONS: RoleOptionMeta[] = [
  {
    role: 'Citizen',
    label: 'Citizen',
    summary: 'Alerts, shelters, safe routes & SOS',
    verificationNote: 'Open self-registration',
    requiresAgencyInProd: false,
    modulesHint: 'Home · Map · Alerts · Routing · Community',
  },
  {
    role: 'Responder',
    label: 'Responder',
    summary: 'Rescue triage & field verification',
    verificationNote: 'Agency ID required in production',
    requiresAgencyInProd: true,
    modulesHint: 'Rescue · SOS Queue · Shelters · Mesh',
  },
  {
    role: 'Authority',
    label: 'Authority',
    summary: 'Publish advisories & manage basins',
    verificationNote: 'SDMA/DDMA verification in production',
    requiresAgencyInProd: true,
    modulesHint: 'Smart Alerts · NDRF · Analytics · Routing',
  },
  {
    role: 'Admin',
    label: 'Admin',
    summary: 'Platform governance & audit logs',
    verificationNote: 'Restricted approval in production',
    requiresAgencyInProd: true,
    modulesHint: 'Admin Panel · Users · Logs · All Modules',
  },
];

export function computeInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'N';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function isValidIndianPhone(phone: string): boolean {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return true; // optional field
  if (digits.length === 10) return /^[6-9]\d{9}$/.test(digits);
  if (digits.length === 12 && digits.startsWith('91')) return /^[6-9]\d{9}$/.test(digits.slice(2));
  return false;
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Too short' | 'Weak' | 'Fair' | 'Good' | 'Strong';
  checks: {
    length: boolean;
    upper: boolean;
    lower: boolean;
    number: boolean;
    special: boolean;
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  const checks = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /\d/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  };

  if (password.length < 8) {
    return { score: password.length === 0 ? 0 : 1, label: password.length === 0 ? 'Too short' : 'Weak', checks };
  }

  let passed = 0;
  if (checks.upper) passed += 1;
  if (checks.lower) passed += 1;
  if (checks.number) passed += 1;
  if (checks.special) passed += 1;
  if (password.length >= 12) passed += 1;

  if (passed <= 1) return { score: 1, label: 'Weak', checks };
  if (passed === 2) return { score: 2, label: 'Fair', checks };
  if (passed === 3) return { score: 3, label: 'Good', checks };
  return { score: 4, label: 'Strong', checks };
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function generateSaltHex(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToHex(bytes);
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Pure-JS non-cryptographic fallback strictly for environments without Web Crypto
 * (e.g., plain HTTP dev proxies). Never used when `crypto.subtle` is available.
 */
function simpleFallbackDigest(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

async function hashPassword(
  password: string,
  saltHex: string,
  preferredAlgo?: StoredAccountRecord['hashAlgo']
): Promise<{ hash: string; algo: StoredAccountRecord['hashAlgo'] }> {
  const canUseSubtle =
    typeof crypto !== 'undefined' &&
    typeof crypto.subtle !== 'undefined' &&
    typeof TextEncoder !== 'undefined';

  if (canUseSubtle && preferredAlgo !== 'sha256-fallback') {
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      enc.encode(password),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );
    const derived = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: hexToBytes(saltHex) as BufferSource,
        iterations: PBKDF2_ITERATIONS,
        hash: 'SHA-256',
      },
      keyMaterial,
      256
    );
    return {
      hash: bytesToHex(new Uint8Array(derived)),
      algo: 'pbkdf2-sha256',
    };
  }

  // Fallback for non-secure contexts lacking Web Crypto
  return {
    hash: simpleFallbackDigest(`${saltHex}:${password}:nn-v2`),
    algo: 'sha256-fallback',
  };
}

function readAccounts(): StoredAccountRecord[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredAccountRecord[]) : [];
  } catch {
    return [];
  }
}

function writeAccounts(accounts: StoredAccountRecord[]): void {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // ignore quota errors
  }
}

function toPublicUser(record: StoredAccountRecord, rememberMe = true): AuthUser {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    role: record.role,
    authType: 'local',
    phone: record.phone,
    state: record.state,
    district: record.district,
    primaryBasinId: record.primaryBasinId,
    organization: record.organization,
    badgeId: record.badgeId,
    emergencyContact: record.emergencyContact,
    avatarInitials: computeInitials(record.name),
    createdAt: record.createdAt,
    lastLoginAt: record.lastLoginAt,
    rememberMe,
    notificationsOptIn: record.notificationsOptIn,
  };
}

function nowISO(): string {
  return new Date().toISOString();
}

export function formatReadableDate(iso?: string): string {
  if (!iso) return 'Not available';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatReadableDateTime(iso?: string): string {
  if (!iso) return 'Not available';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getRegisteredAccountsCount(): number {
  return readAccounts().length;
}

export function accountEmailExists(email: string): boolean {
  const norm = email.trim().toLowerCase();
  return readAccounts().some((acc) => acc.email.toLowerCase() === norm);
}

export function getLoginAttemptStatus(): { locked: boolean; secondsRemaining: number; failedCount: number } {
  try {
    const raw = sessionStorage.getItem(ATTEMPTS_KEY);
    if (!raw) return { locked: false, secondsRemaining: 0, failedCount: 0 };
    const state = JSON.parse(raw) as LoginAttemptState;
    if (state.lockedUntil && Date.now() < state.lockedUntil) {
      return {
        locked: true,
        secondsRemaining: Math.ceil((state.lockedUntil - Date.now()) / 1000),
        failedCount: state.count,
      };
    }
    if (state.lockedUntil && Date.now() >= state.lockedUntil) {
      sessionStorage.removeItem(ATTEMPTS_KEY);
      return { locked: false, secondsRemaining: 0, failedCount: 0 };
    }
    return { locked: false, secondsRemaining: 0, failedCount: state.count || 0 };
  } catch {
    return { locked: false, secondsRemaining: 0, failedCount: 0 };
  }
}

function recordFailedAttempt(): { locked: boolean; secondsRemaining: number; failedCount: number } {
  const current = getLoginAttemptStatus();
  const nextCount = current.failedCount + 1;
  const lockedUntil = nextCount >= MAX_FAILED_ATTEMPTS ? Date.now() + LOCKOUT_DURATION_MS : null;
  try {
    sessionStorage.setItem(
      ATTEMPTS_KEY,
      JSON.stringify({ count: nextCount, lockedUntil } satisfies LoginAttemptState)
    );
  } catch {
    // ignore
  }
  return {
    locked: Boolean(lockedUntil),
    secondsRemaining: lockedUntil ? Math.ceil(LOCKOUT_DURATION_MS / 1000) : 0,
    failedCount: nextCount,
  };
}

function clearFailedAttempts(): void {
  try {
    sessionStorage.removeItem(ATTEMPTS_KEY);
  } catch {
    // ignore
  }
}

export function loadActiveAuthSession(): AuthUser | null {
  try {
    const fromSession = sessionStorage.getItem(ACTIVE_SESSION_TEMP_KEY);
    const raw = fromSession || localStorage.getItem(ACTIVE_SESSION_LOCAL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthUser>;
    if (!parsed.name || !parsed.email || !parsed.role) return null;
    return {
      id: parsed.id || `legacy-${parsed.email}`,
      name: parsed.name,
      email: parsed.email,
      role: parsed.role,
      authType: parsed.authType || 'preview',
      phone: parsed.phone,
      state: parsed.state,
      district: parsed.district,
      primaryBasinId: parsed.primaryBasinId,
      organization: parsed.organization,
      badgeId: parsed.badgeId,
      emergencyContact: parsed.emergencyContact,
      avatarInitials: parsed.avatarInitials || computeInitials(parsed.name),
      createdAt: parsed.createdAt || nowISO(),
      lastLoginAt: parsed.lastLoginAt || nowISO(),
      rememberMe: fromSession ? false : Boolean(parsed.rememberMe ?? true),
      notificationsOptIn: parsed.notificationsOptIn,
    };
  } catch {
    return null;
  }
}

export function persistActiveAuthSession(user: AuthUser, rememberMe: boolean): void {
  const payload = JSON.stringify({ ...user, rememberMe });
  try {
    if (rememberMe) {
      localStorage.setItem(ACTIVE_SESSION_LOCAL_KEY, payload);
      sessionStorage.removeItem(ACTIVE_SESSION_TEMP_KEY);
    } else {
      sessionStorage.setItem(ACTIVE_SESSION_TEMP_KEY, payload);
      localStorage.removeItem(ACTIVE_SESSION_LOCAL_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function clearActiveAuthSession(): void {
  try {
    localStorage.removeItem(ACTIVE_SESSION_LOCAL_KEY);
    sessionStorage.removeItem(ACTIVE_SESSION_TEMP_KEY);
  } catch {
    // ignore
  }
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  phone?: string;
  state?: string;
  district?: string;
  primaryBasinId?: string;
  organization?: string;
  badgeId?: string;
  emergencyContact?: string;
  notificationsOptIn?: boolean;
  rememberMe?: boolean;
}

export type AuthResult<T> = { ok: true; data: T } | { ok: false; error: string };

export async function registerAccount(input: RegisterInput): Promise<AuthResult<AuthUser>> {
  const cleanName = input.name.trim();
  const cleanEmail = input.email.trim().toLowerCase();

  if (cleanName.length < 2) {
    return { ok: false, error: 'Please enter your full name (at least 2 characters).' };
  }
  if (!isValidEmail(cleanEmail)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (input.password.length < 8) {
    return { ok: false, error: 'Password must be at least 8 characters long.' };
  }
  if (input.phone && !isValidIndianPhone(input.phone)) {
    return { ok: false, error: 'Enter a valid 10-digit Indian mobile number or leave it blank.' };
  }
  if (input.emergencyContact && !isValidIndianPhone(input.emergencyContact)) {
    return { ok: false, error: 'Enter a valid 10-digit emergency contact number or leave it blank.' };
  }

  // Try real Express + SQLite backend first so SQLite is the source of truth when online
  const apiRes = await apiRequest<{ token: string; user: { id: string; name: string; email: string; role: UserRole; phone?: string; state?: string; district?: string; organization?: string; badgeId?: string; createdAt?: string } }>(
    '/api/v1/auth/register',
    {
      method: 'POST',
      timeoutMs: 4500,
      body: JSON.stringify({
        name: cleanName,
        email: cleanEmail,
        password: input.password,
        role: input.role,
        state: input.state?.trim() || '',
        district: input.district?.trim() || '',
        organization: input.organization?.trim() || '',
        badgeId: input.badgeId?.trim() || '',
        phone: input.phone?.trim() || '',
      }),
    }
  );
  if (apiRes.ok && apiRes.data?.user) {
    const u = apiRes.data.user;
    setApiToken(apiRes.data.token, input.rememberMe ?? true);
    const ts = u.createdAt || nowISO();
    const authUser: AuthUser = {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      authType: 'local',
      phone: u.phone,
      state: u.state,
      district: u.district,
      primaryBasinId: input.primaryBasinId,
      organization: u.organization,
      badgeId: u.badgeId,
      emergencyContact: input.emergencyContact?.trim() || undefined,
      avatarInitials: computeInitials(u.name),
      createdAt: ts,
      lastLoginAt: nowISO(),
      rememberMe: input.rememberMe ?? true,
      notificationsOptIn: input.notificationsOptIn ?? true,
    };
    clearFailedAttempts();
    persistActiveAuthSession(authUser, input.rememberMe ?? true);
    return { ok: true, data: authUser };
  }
  if (apiRes.status > 0) {
    return {
      ok: false,
      error: apiRes.error || 'Could not create account. Please review your details and try again.',
    };
  }

  // Offline fallback (backend unreachable: status === 0)
  const accounts = readAccounts();
  if (accounts.some((acc) => acc.email.toLowerCase() === cleanEmail)) {
    return {
      ok: false,
      error: 'An account with this email already exists on this browser. Please sign in instead.',
    };
  }

  const salt = generateSaltHex();
  const { hash, algo } = await hashPassword(input.password, salt);
  const timestamp = nowISO();
  const id = `USR-${Date.now().toString(36).toUpperCase()}`;

  const record: StoredAccountRecord = {
    id,
    name: cleanName,
    email: cleanEmail,
    role: input.role,
    phone: input.phone?.trim() || undefined,
    state: input.state?.trim() || undefined,
    district: input.district?.trim() || undefined,
    primaryBasinId: input.primaryBasinId || undefined,
    organization: input.organization?.trim() || undefined,
    badgeId: input.badgeId?.trim() || undefined,
    emergencyContact: input.emergencyContact?.trim() || undefined,
    createdAt: timestamp,
    lastLoginAt: timestamp,
    notificationsOptIn: input.notificationsOptIn ?? true,
    passwordSalt: salt,
    passwordHash: hash,
    hashAlgo: algo,
  };

  writeAccounts([record, ...accounts]);
  clearFailedAttempts();

  const user = toPublicUser(record, input.rememberMe ?? true);
  persistActiveAuthSession(user, input.rememberMe ?? true);
  return { ok: true, data: user };
}

export async function authenticateAccount(
  email: string,
  password: string,
  rememberMe = true
): Promise<AuthResult<AuthUser>> {
  const status = getLoginAttemptStatus();
  if (status.locked) {
    return {
      ok: false,
      error: `Too many unsuccessful attempts. Please wait ${status.secondsRemaining}s before trying again.`,
    };
  }

  const cleanEmail = email.trim().toLowerCase();
  if (!isValidEmail(cleanEmail)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (!password) {
    return { ok: false, error: 'Please enter your password.' };
  }

  // Try real Express + SQLite backend login first
  const apiRes = await apiRequest<{ token: string; user: { id: string; name: string; email: string; role: UserRole; phone?: string; state?: string; district?: string; organization?: string; badgeId?: string; createdAt?: string } }>(
    '/api/v1/auth/login',
    {
      method: 'POST',
      timeoutMs: 4500,
      body: JSON.stringify({ email: cleanEmail, password }),
    }
  );
  if (apiRes.ok && apiRes.data?.user) {
    const u = apiRes.data.user;
    setApiToken(apiRes.data.token, rememberMe);
    clearFailedAttempts();
    const authUser: AuthUser = {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      authType: 'local',
      phone: u.phone,
      state: u.state,
      district: u.district,
      organization: u.organization,
      badgeId: u.badgeId,
      avatarInitials: computeInitials(u.name),
      createdAt: u.createdAt || nowISO(),
      lastLoginAt: nowISO(),
      rememberMe,
    };
    persistActiveAuthSession(authUser, rememberMe);
    return { ok: true, data: authUser };
  }
  if (apiRes.status === 401) {
    const attempt = recordFailedAttempt();
    const remaining = Math.max(0, MAX_FAILED_ATTEMPTS - attempt.failedCount);
    return {
      ok: false,
      error: attempt.locked
        ? `Invalid credentials. Sign-in paused for ${attempt.secondsRemaining}s.`
        : `${apiRes.error || 'Invalid email or password.'} ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
    };
  }
  if (apiRes.status > 0) {
    return {
      ok: false,
      error: apiRes.error || 'Sign-in failed. Please try again.',
    };
  }

  // Offline fallback (backend unreachable: status === 0)

  const accounts = readAccounts();
  const idx = accounts.findIndex((acc) => acc.email.toLowerCase() === cleanEmail);
  if (idx === -1) {
    const attempt = recordFailedAttempt();
    return {
      ok: false,
      error: attempt.locked
        ? `Account not found and limit reached. Try again in ${attempt.secondsRemaining}s.`
        : 'No local account matches that email. Create an account or use Quick Preview Access below.',
    };
  }

  const record = accounts[idx];
  const { hash } = await hashPassword(password, record.passwordSalt, record.hashAlgo);
  if (!timingSafeEqualHex(hash, record.passwordHash)) {
    const attempt = recordFailedAttempt();
    const remaining = Math.max(0, MAX_FAILED_ATTEMPTS - attempt.failedCount);
    return {
      ok: false,
      error: attempt.locked
        ? `Incorrect password. Sign-in paused for ${attempt.secondsRemaining}s.`
        : `Incorrect password. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining before a brief pause.`,
    };
  }

  clearFailedAttempts();
  const updatedRecord: StoredAccountRecord = {
    ...record,
    lastLoginAt: nowISO(),
  };
  const nextAccounts = [...accounts];
  nextAccounts[idx] = updatedRecord;
  writeAccounts(nextAccounts);

  const user = toPublicUser(updatedRecord, rememberMe);
  persistActiveAuthSession(user, rememberMe);
  return { ok: true, data: user };
}

export function createPreviewSession(role: UserRole): AuthUser {
  const presets: Record<UserRole, { name: string; email: string; org: string; state: string; district: string; basin: string }> = {
    Citizen: {
      name: 'Citizen Resident',
      email: 'citizen.preview@neernetra.local',
      org: 'Community Resident',
      state: 'Uttar Pradesh',
      district: 'Mathura',
      basin: 'yamuna-delhi',
    },
    Responder: {
      name: 'Arjun Verma',
      email: 'responder.preview@neernetra.local',
      org: 'NDRF / SDRF Response Team (Preview)',
      state: 'Assam',
      district: 'Guwahati',
      basin: 'brahmaputra',
    },
    Authority: {
      name: 'Team CipherNova',
      email: 'authority@ciphernova.local',
      org: 'Team CipherNova — Authority Preview',
      state: 'Uttarakhand',
      district: 'Haridwar',
      basin: 'ganga-haridwar',
    },
    Admin: {
      name: 'Team CipherNova',
      email: 'admin@ciphernova.local',
      org: 'Team CipherNova — Admin Preview',
      state: 'Uttarakhand',
      district: 'Haridwar',
      basin: 'ganga-haridwar',
    },
  };

  const p = presets[role];
  const ts = nowISO();
  const user: AuthUser = {
    id: `PREVIEW-${role.toUpperCase()}`,
    name: p.name,
    email: p.email,
    role,
    authType: 'preview',
    state: p.state,
    district: p.district,
    primaryBasinId: p.basin,
    organization: p.org,
    avatarInitials: computeInitials(p.name),
    createdAt: ts,
    lastLoginAt: ts,
    rememberMe: true,
    notificationsOptIn: true,
  };
  persistActiveAuthSession(user, true);
  return user;
}

export interface ProfileUpdatePatch {
  name?: string;
  role?: UserRole;
  phone?: string;
  state?: string;
  district?: string;
  primaryBasinId?: string;
  organization?: string;
  badgeId?: string;
  emergencyContact?: string;
  notificationsOptIn?: boolean;
}

export function updateAccountProfile(user: AuthUser, patch: ProfileUpdatePatch): AuthResult<AuthUser> {
  if (patch.name !== undefined && patch.name.trim().length < 2) {
    return { ok: false, error: 'Name must be at least 2 characters long.' };
  }
  if (patch.phone && !isValidIndianPhone(patch.phone)) {
    return { ok: false, error: 'Please enter a valid 10-digit Indian mobile number.' };
  }
  if (patch.emergencyContact && !isValidIndianPhone(patch.emergencyContact)) {
    return { ok: false, error: 'Please enter a valid 10-digit emergency contact number.' };
  }

  const nextName = (patch.name ?? user.name).trim();
  const updated: AuthUser = {
    ...user,
    ...patch,
    name: nextName,
    phone: patch.phone !== undefined ? patch.phone.trim() || undefined : user.phone,
    state: patch.state !== undefined ? patch.state.trim() || undefined : user.state,
    district: patch.district !== undefined ? patch.district.trim() || undefined : user.district,
    organization: patch.organization !== undefined ? patch.organization.trim() || undefined : user.organization,
    badgeId: patch.badgeId !== undefined ? patch.badgeId.trim() || undefined : user.badgeId,
    emergencyContact:
      patch.emergencyContact !== undefined ? patch.emergencyContact.trim() || undefined : user.emergencyContact,
    avatarInitials: computeInitials(nextName),
  };

  if (user.authType === 'local') {
    const accounts = readAccounts();
    const idx = accounts.findIndex((acc) => acc.id === user.id || acc.email.toLowerCase() === user.email.toLowerCase());
    if (idx !== -1) {
      const nextAccounts = [...accounts];
      nextAccounts[idx] = {
        ...nextAccounts[idx],
        name: updated.name,
        role: updated.role,
        phone: updated.phone,
        state: updated.state,
        district: updated.district,
        primaryBasinId: updated.primaryBasinId,
        organization: updated.organization,
        badgeId: updated.badgeId,
        emergencyContact: updated.emergencyContact,
        notificationsOptIn: updated.notificationsOptIn,
      };
      writeAccounts(nextAccounts);
    }
  }

  persistActiveAuthSession(updated, updated.rememberMe ?? true);
  return { ok: true, data: updated };
}

export async function changeAccountPassword(
  user: AuthUser,
  currentPassword: string,
  newPassword: string
): Promise<AuthResult<true>> {
  if (user.authType !== 'local') {
    return { ok: false, error: 'Preview sessions do not have a stored password.' };
  }
  if (newPassword.length < 8) {
    return { ok: false, error: 'New password must be at least 8 characters long.' };
  }
  const accounts = readAccounts();
  const idx = accounts.findIndex((acc) => acc.id === user.id || acc.email.toLowerCase() === user.email.toLowerCase());
  if (idx === -1) {
    return { ok: false, error: 'Local account record not found on this browser.' };
  }
  const record = accounts[idx];
  const { hash } = await hashPassword(currentPassword, record.passwordSalt, record.hashAlgo);
  if (!timingSafeEqualHex(hash, record.passwordHash)) {
    return { ok: false, error: 'Current password is incorrect.' };
  }

  const nextSalt = generateSaltHex();
  const nextDerived = await hashPassword(newPassword, nextSalt);
  const nextAccounts = [...accounts];
  nextAccounts[idx] = {
    ...record,
    passwordSalt: nextSalt,
    passwordHash: nextDerived.hash,
    hashAlgo: nextDerived.algo,
  };
  writeAccounts(nextAccounts);
  return { ok: true, data: true };
}

export function generatePrototypeResetCode(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return String(100000 + (arr[0] % 900000));
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

export async function resetAccountPasswordPrototype(
  email: string,
  newPassword: string
): Promise<AuthResult<true>> {
  const cleanEmail = email.trim().toLowerCase();
  if (newPassword.length < 8) {
    return { ok: false, error: 'New password must be at least 8 characters long.' };
  }
  const accounts = readAccounts();
  const idx = accounts.findIndex((acc) => acc.email.toLowerCase() === cleanEmail);
  if (idx === -1) {
    return { ok: false, error: 'No local account found for that email address.' };
  }
  const nextSalt = generateSaltHex();
  const nextDerived = await hashPassword(newPassword, nextSalt);
  const nextAccounts = [...accounts];
  nextAccounts[idx] = {
    ...accounts[idx],
    passwordSalt: nextSalt,
    passwordHash: nextDerived.hash,
    hashAlgo: nextDerived.algo,
  };
  writeAccounts(nextAccounts);
  clearFailedAttempts();
  return { ok: true, data: true };
}

export async function deleteLocalAccount(user: AuthUser, password?: string): Promise<AuthResult<true>> {
  if (user.authType === 'preview') {
    clearActiveAuthSession();
    return { ok: true, data: true };
  }
  const accounts = readAccounts();
  const target = accounts.find((acc) => acc.id === user.id || acc.email.toLowerCase() === user.email.toLowerCase());
  if (!target) {
    clearActiveAuthSession();
    return { ok: true, data: true };
  }
  if (!password) {
    return { ok: false, error: 'Enter your current password to confirm account deletion.' };
  }
  const { hash } = await hashPassword(password, target.passwordSalt, target.hashAlgo);
  if (!timingSafeEqualHex(hash, target.passwordHash)) {
    return { ok: false, error: 'Password did not match. Account was not deleted.' };
  }
  writeAccounts(accounts.filter((acc) => acc.id !== target.id));
  clearActiveAuthSession();
  return { ok: true, data: true };
}

export function getCryptoStatusLabel(): string {
  const canUseSubtle = typeof crypto !== 'undefined' && typeof crypto.subtle !== 'undefined';
  return canUseSubtle
    ? 'PBKDF2-SHA256 salted hash (Web Crypto)'
    : 'Salted browser digest (fallback mode)';
}
