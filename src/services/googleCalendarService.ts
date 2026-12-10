import { useState, useEffect, useCallback } from 'react';
import { getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  GoogleAuthProvider,
  getAuth,
  inMemoryPersistence,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { auth, firebaseConfig } from '../firebase';
import { Client, ClientService, CompanySettings, Prospect } from '../types';
import {
  formatCurrency,
  formatDate,
  calculateDaysRemaining,
  getTodayKolkata,
} from '../utils/formatters';
import { updateClientService, updateCompanySettings, updateProspect } from './db';

export const GOOGLE_CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events';
const CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const CALENDAR_OAUTH_APP_NAME = 'webtechnoz-google-calendar-oauth';
const MAX_CALENDAR_LIST_PAGES = 50;
const CRM_CALENDAR_SOURCE = 'webtechnoz_crm';
const TIME_ZONE = 'Asia/Kolkata';

const defaultCalendarDeps = {
  getApps,
  initializeApp,
  getAuth,
  setPersistence,
  signInWithPopup,
  signOut,
  credentialFromResult: GoogleAuthProvider.credentialFromResult,
  updateClientService,
  updateCompanySettings,
  updateProspect,
};

type CalendarDeps = typeof defaultCalendarDeps;
let calendarDeps: CalendarDeps = { ...defaultCalendarDeps };
let calendarOAuthAuth: Auth | null = null;

/**
 * Internal test seam for unit testing OAuth isolation and Firestore write behavior.
 */
export function __setGoogleCalendarTestDeps(overrides: Partial<CalendarDeps>): void {
  calendarDeps = { ...calendarDeps, ...overrides };
  calendarOAuthAuth = null;
}

export function __resetGoogleCalendarTestDeps(): void {
  calendarDeps = { ...defaultCalendarDeps };
  calendarOAuthAuth = null;
}

async function getCalendarOAuthAuth(): Promise<Auth> {
  if (!calendarOAuthAuth) {
    const existingApp = calendarDeps.getApps().find((app) => app.name === CALENDAR_OAUTH_APP_NAME);
    const oauthApp = existingApp || calendarDeps.initializeApp(firebaseConfig, CALENDAR_OAUTH_APP_NAME);
    calendarOAuthAuth = calendarDeps.getAuth(oauthApp);
  }
  await calendarDeps.setPersistence(calendarOAuthAuth, inMemoryPersistence);
  return calendarOAuthAuth;
}

// ============================================================================
// STRICTLY IN-MEMORY OAUTH ACCESS TOKEN STORE
// Per security policy, Google OAuth access tokens are NEVER persisted in
// localStorage or sessionStorage and are automatically cleared on sign-out.
// ============================================================================
let inMemoryAccessToken: string | null = null;
let inMemoryAccountEmail: string | null = null;
let inlineCalendarSyncCount = 0;
const listeners = new Set<() => void>();

export function beginInlineCalendarSync(): void {
  inlineCalendarSyncCount += 1;
}

export function endInlineCalendarSync(): void {
  inlineCalendarSyncCount = Math.max(0, inlineCalendarSyncCount - 1);
}

export function isInlineCalendarSyncActive(): boolean {
  return inlineCalendarSyncCount > 0;
}

function notifyListeners() {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore subscriber errors
    }
  });
}

// Clear cached token automatically whenever Firebase Auth signs out
if (typeof window !== 'undefined') {
  try {
    onAuthStateChanged(auth, (user) => {
      if (!user && inMemoryAccessToken) {
        inMemoryAccessToken = null;
        inMemoryAccountEmail = null;
        notifyListeners();
      }
    });
  } catch {
    // Ignore if auth listener cannot attach in non-browser contexts
  }
}

export function setInMemoryCalendarToken(token: string | null, email?: string | null): void {
  inMemoryAccessToken = token || null;
  if (token) {
    inMemoryAccountEmail = email || auth.currentUser?.email || inMemoryAccountEmail;
  } else {
    inMemoryAccountEmail = null;
  }
  notifyListeners();
}

export function getInMemoryCalendarToken(): string | null {
  return inMemoryAccessToken;
}

export function getInMemoryCalendarEmail(): string | null {
  return inMemoryAccountEmail;
}

export function isGoogleCalendarConnected(): boolean {
  return Boolean(inMemoryAccessToken);
}

export function disconnectGoogleCalendar(): void {
  inMemoryAccessToken = null;
  inMemoryAccountEmail = null;
  notifyListeners();
}

export function subscribeGoogleCalendarAuth(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function connectGoogleCalendar(options?: {
  loginHint?: string;
  forceAccountPicker?: boolean;
}): Promise<{ accessToken: string; email: string | null }> {
  const provider = new GoogleAuthProvider();
  provider.addScope(GOOGLE_CALENDAR_SCOPE);

  const customParams: Record<string, string> = {};
  if (options?.loginHint && !options?.forceAccountPicker) {
    // Returning linked account: hint the email so Google doesn't force the full consent wizard again
    customParams.login_hint = options.loginHint;
  } else {
    customParams.prompt = 'select_account';
  }
  provider.setCustomParameters(customParams);

  const calendarAuth = await getCalendarOAuthAuth();

  try {
    const result = await calendarDeps.signInWithPopup(calendarAuth, provider);
    const credential = calendarDeps.credentialFromResult(result);
    const accessToken = credential?.accessToken;

    if (!accessToken) {
      throw new Error('Google Calendar permission was not granted. Please allow Calendar access and try again.');
    }

    const email = result.user?.email || options?.loginHint || null;
    setInMemoryCalendarToken(accessToken, email);

    // Persist ONLY non-sensitive linked account metadata (never the access token)
    if (email) {
      await calendarDeps.updateCompanySettings({
        googleCalendarLinkedEmail: email,
        googleCalendarLinkedAt: new Date().toISOString(),
      }).catch(() => {});
    }

    return { accessToken, email };
  } finally {
    await calendarDeps.signOut(calendarAuth).catch(() => {});
  }
}

export async function unlinkGoogleCalendar(): Promise<void> {
  disconnectGoogleCalendar();
  await updateCompanySettings({
    googleCalendarLinkedEmail: '',
    googleCalendarLinkedAt: '',
  }).catch(() => {});
}

export function useGoogleCalendarAuth() {
  const [, setVersion] = useState(0);
  const [connecting, setConnecting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    return subscribeGoogleCalendarAuth(() => {
      setVersion((v) => v + 1);
    });
  }, []);

  const connect = useCallback(async (loginHint?: string): Promise<boolean> => {
    setConnecting(true);
    setAuthError(null);
    try {
      await connectGoogleCalendar(loginHint ? { loginHint } : undefined);
      return true;
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('Sign-in popup was closed before completing Google Calendar connection.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Browser blocked the Google sign-in popup. Please allow popups and try again.');
      } else {
        setAuthError(err?.message || 'Unable to connect Google Calendar. Please try again.');
      }
      return false;
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(async () => {
    setAuthError(null);
    await unlinkGoogleCalendar();
  }, []);

  return {
    isConnected: isGoogleCalendarConnected(),
    accountEmail: getInMemoryCalendarEmail(),
    connecting,
    authError,
    clearError: () => setAuthError(null),
    connect,
    disconnect,
  };
}

// ============================================================================
// DATE & SCHEDULE HELPERS (Asia/Kolkata, 10:00 AM default)
// ============================================================================
export interface CalendarSyncConfig {
  reminderTime: string; // HH:mm
  syncMode: 'daily_countdown' | 'milestone_only';
  countdownDays: number;
  popupAlert: boolean;
  emailAlert: boolean;
  milestoneOffsets: number[];
}

export function resolveCalendarConfig(settings?: CompanySettings): CalendarSyncConfig {
  const rawTime = settings?.googleCalendarReminderTime || '10:00';
  const timeMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.test(rawTime) ? rawTime : '10:00';

  const rawOffsets = (settings?.reminderDaysOffsets || '30,7,1,0')
    .split(',')
    .map((s) => parseInt(s.trim(), 10))
    .filter((n) => !Number.isNaN(n) && n >= 0 && n <= 28); // Google Calendar max override is 40320 min (28 days)

  const uniqueOffsets = Array.from(new Set(rawOffsets.length > 0 ? rawOffsets : [7, 3, 1, 0]))
    .sort((a, b) => b - a)
    .slice(0, 5);

  return {
    reminderTime: timeMatch,
    syncMode: settings?.googleCalendarSyncMode || 'daily_countdown',
    countdownDays: Math.min(30, Math.max(1, Number(settings?.googleCalendarCountdownDays ?? 7) || 7)),
    popupAlert: settings?.googleCalendarPopupAlert !== false,
    emailAlert: Boolean(settings?.googleCalendarEmailAlert),
    milestoneOffsets: uniqueOffsets,
  };
}

export function formatReminderTimeLabel(hhmm: string): string {
  const [hStr, mStr] = (hhmm || '10:00').split(':');
  const h = parseInt(hStr || '10', 10);
  const m = parseInt(mStr || '0', 10);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

function addMinutesToHhmm(hhmm: string, minutesToAdd: number): string {
  const [hStr, mStr] = (hhmm || '10:00').split(':');
  const total = Math.min(23 * 60 + 59, parseInt(hStr || '10', 10) * 60 + parseInt(mStr || '0', 10) + minutesToAdd);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function parseYmdUtc(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map((n) => parseInt(n, 10));
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

function formatYmdUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysToYmd(ymd: string, deltaDays: number): string {
  const dt = parseYmdUtc(ymd);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return formatYmdUtc(dt);
}

function diffDaysYmd(fromYmd: string, toYmd: string): number {
  const a = parseYmdUtc(fromYmd).getTime();
  const b = parseYmdUtc(toYmd).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export function isServiceEligibleForCalendar(service: ClientService): boolean {
  if (!service) return false;
  if (service.billingFrequency === 'one-time') return false;
  if (!service.nextRenewalDate) return false;
  if (service.status === 'cancelled') return false;
  if (service.dismissedRenewalDate && service.dismissedRenewalDate === service.nextRenewalDate) return false;
  return true;
}

export function isServiceCalendarSynced(service?: ClientService): boolean {
  if (!service || !service.googleCalendarEventId) return false;
  if (!service.nextRenewalDate) return false;
  return service.googleCalendarSyncedRenewalDate === service.nextRenewalDate;
}

export function computeServiceSyncHash(
  service: ClientService,
  client: Client | undefined,
  settings?: CompanySettings
): string {
  const cfg = resolveCalendarConfig(settings);
  const clientName = (client?.companyName || service.clientName || '').trim();
  const renewalDate = service.nextRenewalDate || '';
  const isMonthly = service.billingFrequency === 'monthly';
  return [
    renewalDate,
    String(service.price ?? 0),
    (service.serviceName || '').trim(),
    clientName,
    service.billingFrequency || '',
    cfg.reminderTime,
    isMonthly ? 'monthly_same_day' : cfg.syncMode,
    isMonthly ? '0' : String(cfg.countdownDays),
    cfg.popupAlert ? '1' : '0',
    cfg.emailAlert ? '1' : '0',
    isMonthly ? '0' : cfg.milestoneOffsets.join(','),
  ].join('|');
}

export function buildRenewalEventPayload(
  service: ClientService,
  client: Client | undefined,
  settings?: CompanySettings
) {
  const cfg = resolveCalendarConfig(settings);
  const today = getTodayKolkata();
  const renewalDate = service.nextRenewalDate || today;
  const daysRemaining = calculateDaysRemaining(renewalDate);
  const isMonthly = service.billingFrequency === 'monthly';
  const clientName = client?.companyName || service.clientName || 'Client';
  const contactPerson = client?.contactPerson || '';
  const phone = client?.whatsapp || client?.phone || '';
  const email = client?.email || '';

  const startTime = `${cfg.reminderTime}:00`;
  const endTime = `${addMinutesToHhmm(cfg.reminderTime, 30)}:00`;

  const isOverdue = daysRemaining < 0;
  const isDueSoon = !isMonthly && daysRemaining >= 0 && daysRemaining <= 7;

  const summaryPrefix = isOverdue ? '[OVERDUE Renewal]' : '[Renewal]';
  const summary = `${summaryPrefix} ${clientName} — ${service.serviceName} (${formatCurrency(service.price)})`;

  const scheduleDescription = isMonthly
    ? `Same-day reminder on renewal date (${formatDate(renewalDate)}) at ${formatReminderTimeLabel(cfg.reminderTime)} IST (Monthly cycle)`
    : cfg.syncMode === 'daily_countdown'
    ? `Daily at ${formatReminderTimeLabel(cfg.reminderTime)} IST (${cfg.countdownDays}-day countdown)`
    : `Renewal date at ${formatReminderTimeLabel(cfg.reminderTime)} IST (Milestone reminders)`;

  const descLines = [
    `WebTechnoz CRM Automated Renewal Reminder`,
    `----------------------------------------`,
    `Client: ${clientName}`,
    contactPerson ? `Contact Person: ${contactPerson}` : null,
    phone ? `Phone / WhatsApp: ${phone}` : null,
    email ? `Email: ${email}` : null,
    `Service: ${service.serviceName}`,
    `Billing Cycle: ${service.billingFrequency.toUpperCase()}`,
    `Renewal Date: ${formatDate(renewalDate)}`,
    `Renewal Amount: ${formatCurrency(service.price)}`,
    service.domainName ? `Domain: ${service.domainName}` : null,
    service.hostingProvider ? `Hosting: ${service.hostingProvider}` : null,
    service.websiteUrl ? `Website: ${service.websiteUrl}` : null,
    service.notes ? `Notes: ${service.notes}` : null,
    ``,
    `Notification Schedule: ${scheduleDescription}`,
    `Offline Ready: Cached locally by Google Calendar app — triggers even when mobile data is off.`,
  ].filter(Boolean);

  let eventStartDate = renewalDate;
  let recurrence: string[] | undefined;
  const overrides: Array<{ method: 'popup' | 'email'; minutes: number }> = [];

  if (isMonthly) {
    // Monthly services (e.g. SEO, SMO, SMM): remind strictly on the exact renewal date (same day),
    // never 7, 3, or 1 day early. If already overdue, surface on today's date.
    eventStartDate = renewalDate < today ? today : renewalDate;
    if (cfg.popupAlert) overrides.push({ method: 'popup', minutes: 0 });
    if (cfg.emailAlert) overrides.push({ method: 'email', minutes: 0 });
    if (overrides.length === 0) overrides.push({ method: 'popup', minutes: 0 });
  } else if (cfg.syncMode === 'daily_countdown') {
    if (renewalDate < today) {
      // Overdue renewal: remind daily at 10:00 AM for the next 7 days until renewed
      eventStartDate = today;
      recurrence = ['RRULE:FREQ=DAILY;COUNT=7'];
    } else {
      const countdownStart = addDaysToYmd(renewalDate, -cfg.countdownDays);
      eventStartDate = countdownStart < today ? today : countdownStart;
      const totalDays = Math.max(1, Math.min(35, diffDaysYmd(eventStartDate, renewalDate) + 1));
      if (totalDays > 1) {
        recurrence = [`RRULE:FREQ=DAILY;COUNT=${totalDays}`];
      }
    }

    if (cfg.popupAlert) overrides.push({ method: 'popup', minutes: 0 });
    if (cfg.emailAlert) overrides.push({ method: 'email', minutes: 0 });
    if (overrides.length === 0) overrides.push({ method: 'popup', minutes: 0 });
  } else {
    // Milestone-only mode: single event on renewalDate (or today if overdue) at 10:00 AM
    eventStartDate = renewalDate < today ? today : renewalDate;
    const offsets = renewalDate < today ? [0] : cfg.milestoneOffsets;

    for (const daysBefore of offsets) {
      const mins = Math.min(40320, Math.max(0, daysBefore * 1440));
      if (cfg.popupAlert && overrides.length < 5) {
        overrides.push({ method: 'popup', minutes: mins });
      }
      if (cfg.emailAlert && overrides.length < 5) {
        overrides.push({ method: 'email', minutes: mins });
      }
    }
    if (overrides.length === 0) {
      overrides.push({ method: 'popup', minutes: 0 });
    }
  }

  // Google Calendar standard color IDs: 11 = Tomato (Red), 5 = Banana (Yellow), 9 = Blueberry (Blue)
  const colorId = isOverdue || daysRemaining === 0 ? '11' : isDueSoon ? '5' : '9';

  const payload: Record<string, any> = {
    summary,
    description: descLines.join('\n'),
    colorId,
    start: {
      dateTime: `${eventStartDate}T${startTime}+05:30`,
      timeZone: TIME_ZONE,
    },
    end: {
      dateTime: `${eventStartDate}T${endTime}+05:30`,
      timeZone: TIME_ZONE,
    },
    reminders: {
      useDefault: false,
      overrides: overrides.slice(0, 5),
    },
    extendedProperties: {
      private: {
        crmSource: CRM_CALENDAR_SOURCE,
        crmServiceId: service.id,
        crmClientId: service.clientId,
        crmRenewalDate: renewalDate,
        crmSyncMode: cfg.syncMode,
        crmSyncHash: computeServiceSyncHash(service, client, settings),
      },
    },
  };

  if (recurrence && recurrence.length > 0) {
    payload.recurrence = recurrence;
  }

  return payload;
}

// ============================================================================
// PROSPECT FOLLOW-UP REMINDER HELPERS (Exact Follow-Up Date, Offline-Ready)
// ============================================================================
const INACTIVE_PROSPECT_STATUSES = new Set([
  'converted',
  'closed',
  'won',
  'lost',
  'not-interested',
  'not-now',
]);

export function isProspectEligibleForCalendar(prospect: Prospect): boolean {
  if (!prospect) return false;
  if (!prospect.nextFollowupDate) return false;
  if (INACTIVE_PROSPECT_STATUSES.has(prospect.status)) return false;
  return true;
}

export function isProspectCalendarSynced(prospect?: Prospect): boolean {
  if (!prospect || !prospect.googleCalendarEventId) return false;
  const dateStr = (prospect.nextFollowupDate || '').slice(0, 10);
  if (!dateStr) return false;
  return (prospect.googleCalendarSyncedFollowupDate || '').slice(0, 10) === dateStr;
}

export function computeProspectSyncHash(
  prospect: Prospect,
  settings?: CompanySettings
): string {
  const cfg = resolveCalendarConfig(settings);
  const followupDate = (prospect.nextFollowupDate || '').slice(0, 10);
  return [
    'prospect_v1',
    followupDate,
    (prospect.name || '').trim(),
    (prospect.companyName || '').trim(),
    (prospect.requirement || '').trim(),
    (prospect.phone || '').trim(),
    (prospect.lastDiscussionNote || prospect.notes || '').trim().slice(0, 120),
    cfg.reminderTime,
    cfg.popupAlert ? '1' : '0',
    cfg.emailAlert ? '1' : '0',
  ].join('|');
}

export function buildProspectFollowupEventPayload(
  prospect: Prospect,
  settings?: CompanySettings
) {
  const cfg = resolveCalendarConfig(settings);
  const today = getTodayKolkata();
  const followupDate = (prospect.nextFollowupDate || today).slice(0, 10);
  const daysRemaining = calculateDaysRemaining(followupDate);
  const isOverdue = daysRemaining < 0;

  const startTime = `${cfg.reminderTime}:00`;
  const endTime = `${addMinutesToHhmm(cfg.reminderTime, 30)}:00`;

  const displayName = prospect.companyName
    ? `${prospect.name} (${prospect.companyName})`
    : prospect.name;
  const summaryPrefix = isOverdue ? '[OVERDUE Follow-Up]' : '[Follow-Up]';
  const summary = `${summaryPrefix} ${displayName} — ${prospect.requirement || 'Prospect Follow-Up'}`;

  const descLines = [
    `WebTechnoz CRM Prospect Follow-Up Reminder`,
    `----------------------------------------`,
    `Prospect: ${prospect.name}`,
    prospect.companyName ? `Company: ${prospect.companyName}` : null,
    prospect.phone ? `Phone / WhatsApp: ${prospect.phone}` : null,
    prospect.email ? `Email: ${prospect.email}` : null,
    `Requirement: ${prospect.requirement || 'General Inquiry'}`,
    `Status: ${String(prospect.status || 'new').replace(/-/g, ' ').toUpperCase()}`,
    `Follow-Up Date: ${formatDate(followupDate)}`,
    prospect.estimatedBudget ? `Estimated Budget: ${formatCurrency(prospect.estimatedBudget)}` : null,
    prospect.lastDiscussionNote || prospect.notes
      ? `Latest Notes: ${prospect.lastDiscussionNote || prospect.notes}`
      : null,
    ``,
    `Notification Schedule: Exact follow-up date (${formatDate(followupDate)}) at ${formatReminderTimeLabel(cfg.reminderTime)} IST`,
    `Offline Ready: Cached locally by Google Calendar app — triggers even when mobile data is off.`,
  ].filter(Boolean);

  // Schedule strictly on the exact follow-up date (or today if already overdue)
  const eventStartDate = followupDate < today ? today : followupDate;
  const overrides: Array<{ method: 'popup' | 'email'; minutes: number }> = [];
  if (cfg.popupAlert) overrides.push({ method: 'popup', minutes: 0 });
  if (cfg.emailAlert) overrides.push({ method: 'email', minutes: 0 });
  if (overrides.length === 0) overrides.push({ method: 'popup', minutes: 0 });

  // Google Calendar color IDs: 11 = Tomato (Red for due today/overdue), 6 = Tangerine (Orange for prospect follow-up)
  const colorId = isOverdue || daysRemaining === 0 ? '11' : '6';

  return {
    summary,
    description: descLines.join('\n'),
    colorId,
    start: {
      dateTime: `${eventStartDate}T${startTime}+05:30`,
      timeZone: TIME_ZONE,
    },
    end: {
      dateTime: `${eventStartDate}T${endTime}+05:30`,
      timeZone: TIME_ZONE,
    },
    reminders: {
      useDefault: false,
      overrides: overrides.slice(0, 5),
    },
    extendedProperties: {
      private: {
        crmSource: CRM_CALENDAR_SOURCE,
        crmEntityType: 'prospect',
        crmProspectId: prospect.id,
        crmFollowupDate: followupDate,
        crmSyncHash: computeProspectSyncHash(prospect, settings),
      },
    },
  };
}

// ============================================================================
// GOOGLE CALENDAR REST API CLIENT (Client-side Bearer Token)
// ============================================================================
export interface GoogleCalendarEventItem {
  id: string;
  summary?: string;
  htmlLink?: string;
  status?: string;
  extendedProperties?: {
    private?: {
      crmSource?: string;
      crmEntityType?: string;
      crmServiceId?: string;
      crmClientId?: string;
      crmRenewalDate?: string;
      crmProspectId?: string;
      crmFollowupDate?: string;
      crmSyncMode?: string;
      crmSyncHash?: string;
      crmTestEvent?: string;
    };
  };
}

async function calendarFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = getInMemoryCalendarToken();
  if (!token) {
    throw new Error('Google Calendar is not connected. Please click "Sign in with Google" first.');
  }

  const url = path.startsWith('http') ? path : `${CALENDAR_API_BASE}${path}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers || {}),
    },
  });

  if (res.status === 401) {
    disconnectGoogleCalendar();
    throw new Error('Your Google Calendar session expired. Please click "Sign in with Google" to reconnect.');
  }

  if (res.status === 403) {
    const errBody = await res.json().catch(() => ({}));
    const msg = errBody?.error?.message || 'Google Calendar access denied. Please reconnect and grant Calendar permissions.';
    throw new Error(msg);
  }

  return res;
}

/**
 * Read-only GET: Lists all CRM-managed renewal events on the user's primary Google Calendar.
 */
export async function listCrmCalendarEvents(): Promise<GoogleCalendarEventItem[]> {
  const events: GoogleCalendarEventItem[] = [];
  const seenPageTokens = new Set<string>();
  let pageToken: string | undefined;

  for (let page = 0; page < MAX_CALENDAR_LIST_PAGES; page += 1) {
    const params = new URLSearchParams({
      privateExtendedProperty: `crmSource=${CRM_CALENDAR_SOURCE}`,
      maxResults: '2500',
      singleEvents: 'false',
      showDeleted: 'false',
    });
    if (pageToken) {
      params.set('pageToken', pageToken);
    }

    const res = await calendarFetch(`?${params.toString()}`, { method: 'GET' });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody?.error?.message || `Failed to read Google Calendar (${res.status}).`);
    }

    const data = await res.json();
    const pageItems = (data.items || []).filter(
      (item: GoogleCalendarEventItem) => item.status !== 'cancelled'
    );
    events.push(...pageItems);

    const nextPageToken = typeof data.nextPageToken === 'string' ? data.nextPageToken.trim() : '';
    if (!nextPageToken || seenPageTokens.has(nextPageToken)) {
      break;
    }
    seenPageTokens.add(nextPageToken);
    pageToken = nextPageToken;
  }

  return events;
}

// ============================================================================
// BULK SYNC PREVIEW (READ-ONLY) & EXECUTION (CALLED ONLY AFTER USER CONFIRMATION)
// ============================================================================
export interface BulkSyncPlan {
  toCreate: Array<{ service: ClientService; client?: Client }>;
  toUpdate: Array<{ service: ClientService; client?: Client; existingEventId: string }>;
  prospectsToCreate: Array<{ prospect: Prospect }>;
  prospectsToUpdate: Array<{ prospect: Prospect; existingEventId: string }>;
  toDelete: Array<{
    eventId: string;
    summary: string;
    serviceId?: string;
    prospectId?: string;
    entityType?: 'service' | 'prospect';
  }>;
  metadataToReconcile?: {
    services: Array<{
      serviceId: string;
      googleCalendarEventId: string;
      googleCalendarSyncedRenewalDate: string;
    }>;
    prospects: Array<{
      prospectId: string;
      googleCalendarEventId: string;
      googleCalendarSyncedFollowupDate: string;
    }>;
  };
  unchangedCount: number;
  totalEligibleServices: number;
  totalEligibleProspects: number;
}

export function hasPendingCalendarChanges(plan: BulkSyncPlan): boolean {
  return (
    plan.toCreate.length > 0 ||
    plan.toUpdate.length > 0 ||
    plan.prospectsToCreate.length > 0 ||
    plan.prospectsToUpdate.length > 0 ||
    plan.toDelete.length > 0
  );
}

export async function previewBulkRenewalSync(
  services: ClientService[],
  clients: Client[],
  settings?: CompanySettings,
  options?: { forceUpdateAll?: boolean },
  prospects?: Prospect[]
): Promise<BulkSyncPlan> {
  const existingEvents = await listCrmCalendarEvents();
  const eventByServiceId = new Map<string, GoogleCalendarEventItem>();
  const eventByProspectId = new Map<string, GoogleCalendarEventItem>();
  const eventById = new Map<string, GoogleCalendarEventItem>();

  for (const ev of existingEvents) {
    eventById.set(ev.id, ev);
    const priv = ev.extendedProperties?.private;
    if (priv?.crmServiceId) {
      eventByServiceId.set(priv.crmServiceId, ev);
    }
    if (priv?.crmProspectId) {
      eventByProspectId.set(priv.crmProspectId, ev);
    }
  }

  const eligibleServices = services.filter(isServiceEligibleForCalendar);
  const eligibleServiceIds = new Set(eligibleServices.map((s) => s.id));
  const clientMap = new Map(clients.map((c) => [c.id, c]));

  const includeProspects = Array.isArray(prospects);
  const eligibleProspects = includeProspects ? prospects.filter(isProspectEligibleForCalendar) : [];
  const eligibleProspectIds = new Set(eligibleProspects.map((p) => p.id));

  const toCreate: BulkSyncPlan['toCreate'] = [];
  const toUpdate: BulkSyncPlan['toUpdate'] = [];
  const prospectsToCreate: BulkSyncPlan['prospectsToCreate'] = [];
  const prospectsToUpdate: BulkSyncPlan['prospectsToUpdate'] = [];
  const toDelete: BulkSyncPlan['toDelete'] = [];
  const metadataToReconcile: NonNullable<BulkSyncPlan['metadataToReconcile']> = {
    services: [],
    prospects: [],
  };
  let unchangedCount = 0;

  for (const service of eligibleServices) {
    const client = clientMap.get(service.clientId);
    const matchedEvent =
      eventByServiceId.get(service.id) ||
      (service.googleCalendarEventId ? eventById.get(service.googleCalendarEventId) : undefined);

    if (matchedEvent) {
      const expectedHash = computeServiceSyncHash(service, client, settings);
      const existingHash = matchedEvent.extendedProperties?.private?.crmSyncHash;
      const existingRenewalDate = matchedEvent.extendedProperties?.private?.crmRenewalDate;

      const isIdentical =
        !options?.forceUpdateAll &&
        Boolean(existingHash) &&
        existingHash === expectedHash &&
        existingRenewalDate === (service.nextRenewalDate || '');

      if (isIdentical) {
        unchangedCount += 1;
        // Record mismatched local Firestore tracking metadata to reconcile during execution
        if (
          service.googleCalendarEventId !== matchedEvent.id ||
          service.googleCalendarSyncedRenewalDate !== (service.nextRenewalDate || '')
        ) {
          metadataToReconcile.services.push({
            serviceId: service.id,
            googleCalendarEventId: matchedEvent.id,
            googleCalendarSyncedRenewalDate: service.nextRenewalDate || '',
          });
        }
      } else {
        toUpdate.push({ service, client, existingEventId: matchedEvent.id });
      }
    } else {
      toCreate.push({ service, client });
    }
  }

  if (includeProspects) {
    for (const prospect of eligibleProspects) {
      const followupDate = (prospect.nextFollowupDate || '').slice(0, 10);
      const matchedEvent =
        eventByProspectId.get(prospect.id) ||
        (prospect.googleCalendarEventId ? eventById.get(prospect.googleCalendarEventId) : undefined);

      if (matchedEvent) {
        const expectedHash = computeProspectSyncHash(prospect, settings);
        const existingHash = matchedEvent.extendedProperties?.private?.crmSyncHash;
        const existingFollowupDate = matchedEvent.extendedProperties?.private?.crmFollowupDate;

        const isIdentical =
          !options?.forceUpdateAll &&
          Boolean(existingHash) &&
          existingHash === expectedHash &&
          existingFollowupDate === followupDate;

        if (isIdentical) {
          unchangedCount += 1;
          if (
            prospect.googleCalendarEventId !== matchedEvent.id ||
            (prospect.googleCalendarSyncedFollowupDate || '').slice(0, 10) !== followupDate
          ) {
            metadataToReconcile.prospects.push({
              prospectId: prospect.id,
              googleCalendarEventId: matchedEvent.id,
              googleCalendarSyncedFollowupDate: followupDate,
            });
          }
        } else {
          prospectsToUpdate.push({ prospect, existingEventId: matchedEvent.id });
        }
      } else {
        prospectsToCreate.push({ prospect });
      }
    }
  }

  // Remove stale CRM events (services cancelled/dismissed/deleted, or prospects converted/closed/deleted/cleared)
  for (const ev of existingEvents) {
    const priv = ev.extendedProperties?.private;
    if (priv?.crmTestEvent === 'true') continue;

    if (priv?.crmProspectId || priv?.crmEntityType === 'prospect') {
      if (!includeProspects) continue; // Safeguard: do not delete prospect events if caller only passed services
      const pid = priv.crmProspectId;
      if (!pid || !eligibleProspectIds.has(pid)) {
        toDelete.push({
          eventId: ev.id,
          summary: ev.summary || 'Outdated Prospect Follow-Up Event',
          prospectId: pid,
          entityType: 'prospect',
        });
      }
      continue;
    }

    const sid = priv?.crmServiceId;
    if (!sid || !eligibleServiceIds.has(sid)) {
      toDelete.push({
        eventId: ev.id,
        summary: ev.summary || 'Outdated CRM Renewal Event',
        serviceId: sid,
        entityType: 'service',
      });
    }
  }

  return {
    toCreate,
    toUpdate,
    prospectsToCreate,
    prospectsToUpdate,
    toDelete,
    metadataToReconcile,
    unchangedCount,
    totalEligibleServices: eligibleServices.length,
    totalEligibleProspects: eligibleProspects.length,
  };
}

export interface BulkSyncResult {
  created: number;
  updated: number;
  deleted: number;
  failed: number;
  errors: string[];
}

/**
 * MUST ONLY BE CALLED AFTER EXPLICIT USER CONFIRMATION IN AN IN-APP MODAL.
 */
export async function executeBulkRenewalSync(
  plan: BulkSyncPlan,
  settings?: CompanySettings
): Promise<BulkSyncResult> {
  const result: BulkSyncResult = { created: 0, updated: 0, deleted: 0, failed: 0, errors: [] };
  const syncedAt = new Date().toISOString();

  // 1. Create new service renewal events
  for (const item of plan.toCreate) {
    try {
      const payload = buildRenewalEventPayload(item.service, item.client, settings);
      const res = await calendarFetch('', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error?.message || `HTTP ${res.status}`);
      }
      const created: GoogleCalendarEventItem = await res.json();
      await calendarDeps.updateClientService(item.service.id, {
        googleCalendarEventId: created.id,
        googleCalendarSyncedRenewalDate: item.service.nextRenewalDate || '',
        googleCalendarLastSyncedAt: syncedAt,
      }).catch(() => {});
      result.created += 1;
    } catch (err: any) {
      result.failed += 1;
      result.errors.push(`Create "${item.service.serviceName}": ${err?.message || 'Unknown error'}`);
    }
  }

  // 1b. Create new prospect follow-up events
  for (const item of plan.prospectsToCreate || []) {
    try {
      const payload = buildProspectFollowupEventPayload(item.prospect, settings);
      const res = await calendarFetch('', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error?.message || `HTTP ${res.status}`);
      }
      const created: GoogleCalendarEventItem = await res.json();
      await calendarDeps.updateProspect(item.prospect.id, {
        googleCalendarEventId: created.id,
        googleCalendarSyncedFollowupDate: (item.prospect.nextFollowupDate || '').slice(0, 10),
        googleCalendarLastSyncedAt: syncedAt,
      }).catch(() => {});
      result.created += 1;
    } catch (err: any) {
      result.failed += 1;
      result.errors.push(`Create Follow-Up "${item.prospect.name}": ${err?.message || 'Unknown error'}`);
    }
  }

  // 2. Update existing service renewal events
  for (const item of plan.toUpdate) {
    try {
      const payload = buildRenewalEventPayload(item.service, item.client, settings);
      const res = await calendarFetch(`/${encodeURIComponent(item.existingEventId)}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error?.message || `HTTP ${res.status}`);
      }
      const updated: GoogleCalendarEventItem = await res.json();
      await calendarDeps.updateClientService(item.service.id, {
        googleCalendarEventId: updated.id,
        googleCalendarSyncedRenewalDate: item.service.nextRenewalDate || '',
        googleCalendarLastSyncedAt: syncedAt,
      }).catch(() => {});
      result.updated += 1;
    } catch (err: any) {
      result.failed += 1;
      result.errors.push(`Update "${item.service.serviceName}": ${err?.message || 'Unknown error'}`);
    }
  }

  // 2b. Update existing prospect follow-up events
  for (const item of plan.prospectsToUpdate || []) {
    try {
      const payload = buildProspectFollowupEventPayload(item.prospect, settings);
      const res = await calendarFetch(`/${encodeURIComponent(item.existingEventId)}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error?.message || `HTTP ${res.status}`);
      }
      const updated: GoogleCalendarEventItem = await res.json();
      await calendarDeps.updateProspect(item.prospect.id, {
        googleCalendarEventId: updated.id,
        googleCalendarSyncedFollowupDate: (item.prospect.nextFollowupDate || '').slice(0, 10),
        googleCalendarLastSyncedAt: syncedAt,
      }).catch(() => {});
      result.updated += 1;
    } catch (err: any) {
      result.failed += 1;
      result.errors.push(`Update Follow-Up "${item.prospect.name}": ${err?.message || 'Unknown error'}`);
    }
  }

  // 3. Delete stale/cancelled/dismissed/converted CRM events
  for (const item of plan.toDelete) {
    try {
      const res = await calendarFetch(`/${encodeURIComponent(item.eventId)}`, {
        method: 'DELETE',
      });
      if (!res.ok && res.status !== 404 && res.status !== 410) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error?.message || `HTTP ${res.status}`);
      }
      if (item.serviceId) {
        await calendarDeps.updateClientService(item.serviceId, {
          googleCalendarEventId: '',
          googleCalendarSyncedRenewalDate: '',
        }).catch(() => {});
      }
      if (item.prospectId) {
        await calendarDeps.updateProspect(item.prospectId, {
          googleCalendarEventId: '',
          googleCalendarSyncedFollowupDate: '',
        }).catch(() => {});
      }
      result.deleted += 1;
    } catch (err: any) {
      result.failed += 1;
      result.errors.push(`Remove "${item.summary}": ${err?.message || 'Unknown error'}`);
    }
  }

  // 4. Reconcile local Firestore tracking metadata for already-matching remote events
  for (const item of plan.metadataToReconcile?.services || []) {
    await calendarDeps.updateClientService(item.serviceId, {
      googleCalendarEventId: item.googleCalendarEventId,
      googleCalendarSyncedRenewalDate: item.googleCalendarSyncedRenewalDate,
    }).catch(() => {});
  }

  for (const item of plan.metadataToReconcile?.prospects || []) {
    await calendarDeps.updateProspect(item.prospectId, {
      googleCalendarEventId: item.googleCalendarEventId,
      googleCalendarSyncedFollowupDate: item.googleCalendarSyncedFollowupDate,
    }).catch(() => {});
  }

  return result;
}

// ============================================================================
// SINGLE-SERVICE CALENDAR OPERATIONS (CALLED ONLY AFTER USER CONFIRMATION)
// ============================================================================
export async function syncSingleServiceToCalendar(
  service: ClientService,
  client: Client | undefined,
  settings?: CompanySettings
): Promise<{ action: 'created' | 'updated'; eventId: string; htmlLink?: string }> {
  const payload = buildRenewalEventPayload(service, client, settings);
  let existingEventId = service.googleCalendarEventId || '';

  // Verify or locate existing event to avoid duplicates
  if (!existingEventId) {
    try {
      const params = new URLSearchParams({
        privateExtendedProperty: `crmServiceId=${service.id}`,
        maxResults: '5',
        singleEvents: 'false',
        showDeleted: 'false',
      });
      const lookupRes = await calendarFetch(`?${params.toString()}`, { method: 'GET' });
      if (lookupRes.ok) {
        const data = await lookupRes.json();
        const active = (data.items || []).find((ev: GoogleCalendarEventItem) => ev.status !== 'cancelled');
        if (active?.id) existingEventId = active.id;
      }
    } catch {
      // Proceed to create if lookup fails
    }
  }

  let res: Response;
  let action: 'created' | 'updated' = 'created';

  if (existingEventId) {
    res = await calendarFetch(`/${encodeURIComponent(existingEventId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (res.status === 404 || res.status === 410) {
      // Event was manually deleted in Google Calendar; recreate cleanly
      res = await calendarFetch('', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      action = 'created';
    } else {
      action = 'updated';
    }
  } else {
    res = await calendarFetch('', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    action = 'created';
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Failed to sync event to Google Calendar (${res.status}).`);
  }

  const saved: GoogleCalendarEventItem = await res.json();
  await updateClientService(service.id, {
    googleCalendarEventId: saved.id,
    googleCalendarSyncedRenewalDate: service.nextRenewalDate || '',
    googleCalendarLastSyncedAt: new Date().toISOString(),
  }).catch(() => {});

  return { action, eventId: saved.id, htmlLink: saved.htmlLink };
}

export async function removeSingleServiceFromCalendar(
  service: ClientService,
  options?: { skipFirestoreUpdate?: boolean }
): Promise<boolean> {
  let eventId = service.googleCalendarEventId || '';

  if (!eventId) {
    try {
      const params = new URLSearchParams({
        privateExtendedProperty: `crmServiceId=${service.id}`,
        maxResults: '5',
        singleEvents: 'false',
        showDeleted: 'false',
      });
      const lookupRes = await calendarFetch(`?${params.toString()}`, { method: 'GET' });
      if (lookupRes.ok) {
        const data = await lookupRes.json();
        const active = (data.items || []).find((ev: GoogleCalendarEventItem) => ev.status !== 'cancelled');
        if (active?.id) eventId = active.id;
      }
    } catch {
      // ignore
    }
  }

  if (eventId) {
    const res = await calendarFetch(`/${encodeURIComponent(eventId)}`, {
      method: 'DELETE',
    });
    if (!res.ok && res.status !== 404 && res.status !== 410) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error?.message || `Failed to delete event from Google Calendar (${res.status}).`);
    }
  }

  if (!options?.skipFirestoreUpdate) {
    await updateClientService(service.id, {
      googleCalendarEventId: '',
      googleCalendarSyncedRenewalDate: '',
    }).catch(() => {});
  }

  return true;
}

// ============================================================================
// SINGLE-PROSPECT FOLLOW-UP OPERATIONS (CALLED ONLY AFTER USER CONFIRMATION)
// ============================================================================
export async function syncSingleProspectToCalendar(
  prospect: Prospect,
  settings?: CompanySettings
): Promise<{ action: 'created' | 'updated'; eventId: string; htmlLink?: string }> {
  const payload = buildProspectFollowupEventPayload(prospect, settings);
  let existingEventId = prospect.googleCalendarEventId || '';

  if (!existingEventId) {
    try {
      const params = new URLSearchParams({
        privateExtendedProperty: `crmProspectId=${prospect.id}`,
        maxResults: '5',
        singleEvents: 'false',
        showDeleted: 'false',
      });
      const lookupRes = await calendarFetch(`?${params.toString()}`, { method: 'GET' });
      if (lookupRes.ok) {
        const data = await lookupRes.json();
        const active = (data.items || []).find((ev: GoogleCalendarEventItem) => ev.status !== 'cancelled');
        if (active?.id) existingEventId = active.id;
      }
    } catch {
      // Proceed to create if lookup fails
    }
  }

  let res: Response;
  let action: 'created' | 'updated' = 'created';

  if (existingEventId) {
    res = await calendarFetch(`/${encodeURIComponent(existingEventId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (res.status === 404 || res.status === 410) {
      res = await calendarFetch('', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      action = 'created';
    } else {
      action = 'updated';
    }
  } else {
    res = await calendarFetch('', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    action = 'created';
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Failed to sync follow-up reminder to Google Calendar (${res.status}).`);
  }

  const saved: GoogleCalendarEventItem = await res.json();
  await updateProspect(prospect.id, {
    googleCalendarEventId: saved.id,
    googleCalendarSyncedFollowupDate: (prospect.nextFollowupDate || '').slice(0, 10),
    googleCalendarLastSyncedAt: new Date().toISOString(),
  }).catch(() => {});

  return { action, eventId: saved.id, htmlLink: saved.htmlLink };
}

export async function removeSingleProspectFromCalendar(
  prospect: Prospect,
  options?: { skipFirestoreUpdate?: boolean }
): Promise<boolean> {
  let eventId = prospect.googleCalendarEventId || '';

  if (!eventId) {
    try {
      const params = new URLSearchParams({
        privateExtendedProperty: `crmProspectId=${prospect.id}`,
        maxResults: '5',
        singleEvents: 'false',
        showDeleted: 'false',
      });
      const lookupRes = await calendarFetch(`?${params.toString()}`, { method: 'GET' });
      if (lookupRes.ok) {
        const data = await lookupRes.json();
        const active = (data.items || []).find((ev: GoogleCalendarEventItem) => ev.status !== 'cancelled');
        if (active?.id) eventId = active.id;
      }
    } catch {
      // ignore
    }
  }

  if (eventId) {
    const res = await calendarFetch(`/${encodeURIComponent(eventId)}`, {
      method: 'DELETE',
    });
    if (!res.ok && res.status !== 404 && res.status !== 410) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error?.message || `Failed to delete prospect event from Google Calendar (${res.status}).`);
    }
  }

  if (!options?.skipFirestoreUpdate) {
    await updateProspect(prospect.id, {
      googleCalendarEventId: '',
      googleCalendarSyncedFollowupDate: '',
    }).catch(() => {});
  }

  return true;
}

/**
 * MUST ONLY BE CALLED AFTER EXPLICIT USER CONFIRMATION IN AN IN-APP MODAL.
 */
export async function executeRemoveAllCrmCalendarEvents(
  events: GoogleCalendarEventItem[],
  services: ClientService[],
  prospects: Prospect[] = []
): Promise<{ deleted: number; failed: number }> {
  let deleted = 0;
  let failed = 0;

  const deletedEventIds = new Set<string>();
  const failedEventIds = new Set<string>();
  const deletedServiceIds = new Set<string>();
  const failedServiceIds = new Set<string>();
  const deletedProspectIds = new Set<string>();
  const failedProspectIds = new Set<string>();

  for (const ev of events) {
    const priv = ev.extendedProperties?.private;
    const serviceId = priv?.crmServiceId;
    const prospectId = priv?.crmProspectId;

    try {
      const res = await calendarFetch(`/${encodeURIComponent(ev.id)}`, {
        method: 'DELETE',
      });
      if (!res.ok && res.status !== 404 && res.status !== 410) {
        failed += 1;
        failedEventIds.add(ev.id);
        if (serviceId) failedServiceIds.add(serviceId);
        if (prospectId) failedProspectIds.add(prospectId);
      } else {
        deleted += 1;
        deletedEventIds.add(ev.id);
        if (serviceId) deletedServiceIds.add(serviceId);
        if (prospectId) deletedProspectIds.add(prospectId);
      }
    } catch {
      failed += 1;
      failedEventIds.add(ev.id);
      if (serviceId) failedServiceIds.add(serviceId);
      if (prospectId) failedProspectIds.add(prospectId);
    }
  }

  // Clear local Firestore tracking IDs only for services whose remote delete succeeded (or returned 404/410)
  for (const srv of services) {
    if (!srv.googleCalendarEventId && !srv.googleCalendarSyncedRenewalDate) continue;

    const hasFailedDelete =
      (srv.googleCalendarEventId ? failedEventIds.has(srv.googleCalendarEventId) : false) ||
      failedServiceIds.has(srv.id);
    const hasSucceededDelete =
      (srv.googleCalendarEventId ? deletedEventIds.has(srv.googleCalendarEventId) : false) ||
      deletedServiceIds.has(srv.id);

    if (hasSucceededDelete && !hasFailedDelete) {
      await calendarDeps.updateClientService(srv.id, {
        googleCalendarEventId: '',
        googleCalendarSyncedRenewalDate: '',
      }).catch(() => {});
    }
  }

  // Clear local Firestore tracking IDs only for prospects whose remote delete succeeded (or returned 404/410)
  for (const p of prospects) {
    if (!p.googleCalendarEventId && !p.googleCalendarSyncedFollowupDate) continue;

    const hasFailedDelete =
      (p.googleCalendarEventId ? failedEventIds.has(p.googleCalendarEventId) : false) ||
      failedProspectIds.has(p.id);
    const hasSucceededDelete =
      (p.googleCalendarEventId ? deletedEventIds.has(p.googleCalendarEventId) : false) ||
      deletedProspectIds.has(p.id);

    if (hasSucceededDelete && !hasFailedDelete) {
      await calendarDeps.updateProspect(p.id, {
        googleCalendarEventId: '',
        googleCalendarSyncedFollowupDate: '',
      }).catch(() => {});
    }
  }

  return { deleted, failed };
}

/**
 * MUST ONLY BE CALLED AFTER EXPLICIT USER CONFIRMATION IN AN IN-APP MODAL.
 * Creates a single test reminder 2 minutes from now so the user can verify phone notifications.
 */
export async function createTestCalendarNotification(): Promise<{ scheduledLabel: string; eventId: string }> {
  const startDt = new Date(Date.now() + 2 * 60 * 1000);
  const endDt = new Date(startDt.getTime() + 15 * 60 * 1000);

  const fmtKolkataIso = (dt: Date) => {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(dt);
    const get = (t: string) => parts.find((p) => p.type === t)?.value || '00';
    const hour = get('hour') === '24' ? '00' : get('hour');
    return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}:${get('second')}+05:30`;
  };

  const payload = {
    summary: '[Test Alert] WebTechnoz CRM Renewal Notification Check',
    description:
      'This is a test reminder created from WebTechnoz CRM to verify your Google Calendar notifications work on your phone.',
    colorId: '9',
    start: {
      dateTime: fmtKolkataIso(startDt),
      timeZone: TIME_ZONE,
    },
    end: {
      dateTime: fmtKolkataIso(endDt),
      timeZone: TIME_ZONE,
    },
    reminders: {
      useDefault: false,
      overrides: [{ method: 'popup', minutes: 0 }],
    },
    extendedProperties: {
      private: {
        crmSource: CRM_CALENDAR_SOURCE,
        crmTestEvent: 'true',
      },
    },
  };

  const res = await calendarFetch('', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Failed to create test event (${res.status}).`);
  }
  const created: GoogleCalendarEventItem = await res.json();
  const scheduledLabel = new Intl.DateTimeFormat('en-IN', {
    timeZone: TIME_ZONE,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(startDt);

  return { scheduledLabel, eventId: created.id };
}
