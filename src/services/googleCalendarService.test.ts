import { describe, it, before, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FirebaseApp } from 'firebase/app';
import { inMemoryPersistence, type Auth, type UserCredential } from 'firebase/auth';
import type { Client, ClientService, CompanySettings, Prospect } from '../types';
import type { GoogleCalendarEventItem } from './googleCalendarService';

type CalendarServiceModule = typeof import('./googleCalendarService');

let primaryAuth: Auth;
let firebaseConfig: Record<string, unknown>;
let calendarService: CalendarServiceModule;

const originalFetch = globalThis.fetch;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function makeService(overrides: Partial<ClientService> = {}): ClientService {
  return {
    id: 'srv-1',
    clientId: 'client-1',
    clientName: 'Acme Corp',
    serviceCategoryId: 'cat-hosting',
    serviceName: 'Web Hosting',
    price: 5000,
    currency: 'INR',
    billingFrequency: 'yearly',
    startDate: '2025-01-01',
    nextRenewalDate: '2026-12-31',
    status: 'active',
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeClient(overrides: Partial<Client> = {}): Client {
  return {
    id: 'client-1',
    companyName: 'Acme Corp',
    contactPerson: 'Jane Doe',
    email: 'jane@acme.test',
    phone: '9999999999',
    onboardingDate: '2025-01-01',
    status: 'active',
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeProspect(overrides: Partial<Prospect> = {}): Prospect {
  return {
    id: 'prospect-1',
    name: 'John Lead',
    companyName: 'Beta LLC',
    phone: '8888888888',
    email: 'john@beta.test',
    source: 'website',
    requirement: 'CRM Setup',
    status: 'follow-up-required',
    nextFollowupDate: '2026-12-20',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

const defaultSettings: CompanySettings = {
  companyName: 'WebTechnoz',
  tagline: 'Digital Solutions',
  email: 'admin@webtechnoz.test',
  phone: '9999999999',
  address: 'Indore',
  bankName: 'Test Bank',
  accountNumber: '1234567890',
  ifscCode: 'TEST0001234',
  upiId: 'test@upi',
  invoicePrefix: 'WT',
  invoiceYearFormat: 'YYYY',
  nextInvoiceNumber: 1,
  defaultCurrency: 'INR',
  invoiceTerms: 'Net 15',
  reminderDaysOffsets: '30,7,1,0',
  googleCalendarReminderTime: '10:00',
  googleCalendarSyncMode: 'daily_countdown',
  googleCalendarCountdownDays: 7,
  googleCalendarPopupAlert: true,
  googleCalendarEmailAlert: false,
  updatedAt: '2026-01-01T00:00:00.000Z',
};

before(async () => {
  const firebaseMod = await import('../firebase');
  primaryAuth = firebaseMod.auth;
  firebaseConfig = firebaseMod.firebaseConfig as unknown as Record<string, unknown>;
  calendarService = await import('./googleCalendarService');
});

beforeEach(() => {
  calendarService.__resetGoogleCalendarTestDeps();
  calendarService.disconnectGoogleCalendar();
  globalThis.fetch = originalFetch;
});

afterEach(() => {
  calendarService.__resetGoogleCalendarTestDeps();
  calendarService.disconnectGoogleCalendar();
  globalThis.fetch = originalFetch;
});

describe('connectGoogleCalendar OAuth isolation', () => {
  it('uses a named secondary Firebase app with inMemoryPersistence and signs it out without touching primary auth', async () => {
    const secondaryApp = { name: 'webtechnoz-google-calendar-oauth' } as FirebaseApp;
    const secondaryAuth = { name: 'secondary-auth-instance' } as unknown as Auth;

    const initCalls: Array<{ config: unknown; name?: string }> = [];
    const persistenceCalls: Array<{ authInstance: Auth; persistence: unknown }> = [];
    const popupAuthInstances: Auth[] = [];
    const signOutInstances: Auth[] = [];
    const settingsUpdates: Array<Partial<CompanySettings>> = [];

    calendarService.__setGoogleCalendarTestDeps({
      getApps: () => [],
      initializeApp: ((config: unknown, name?: string) => {
        initCalls.push({ config, name });
        return secondaryApp;
      }) as any,
      getAuth: ((app?: FirebaseApp) => {
        assert.equal(app, secondaryApp);
        return secondaryAuth;
      }) as any,
      setPersistence: (async (authInstance: Auth, persistence: unknown) => {
        persistenceCalls.push({ authInstance, persistence });
      }) as any,
      signInWithPopup: (async (authInstance: Auth) => {
        popupAuthInstances.push(authInstance);
        return {
          user: { email: 'calendar-user@gmail.com' },
        } as unknown as UserCredential;
      }) as any,
      credentialFromResult: (() => ({ accessToken: 'ya29.test-token' })) as any,
      signOut: (async (authInstance: Auth) => {
        signOutInstances.push(authInstance);
      }) as any,
      updateCompanySettings: async (partial) => {
        settingsUpdates.push(partial);
      },
    });

    const result = await calendarService.connectGoogleCalendar();

    assert.deepEqual(result, {
      accessToken: 'ya29.test-token',
      email: 'calendar-user@gmail.com',
    });
    assert.equal(initCalls.length, 1);
    assert.equal(initCalls[0].config, firebaseConfig);
    assert.equal(initCalls[0].name, 'webtechnoz-google-calendar-oauth');

    assert.equal(persistenceCalls.length, 1);
    assert.equal(persistenceCalls[0].authInstance, secondaryAuth);
    assert.equal(persistenceCalls[0].persistence, inMemoryPersistence);

    assert.deepEqual(popupAuthInstances, [secondaryAuth]);
    assert.notEqual(popupAuthInstances[0], primaryAuth);
    assert.deepEqual(signOutInstances, [secondaryAuth]);

    assert.equal(calendarService.getInMemoryCalendarToken(), 'ya29.test-token');
    assert.equal(calendarService.getInMemoryCalendarEmail(), 'calendar-user@gmail.com');
    assert.equal(settingsUpdates.length, 1);
    assert.equal(settingsUpdates[0].googleCalendarLinkedEmail, 'calendar-user@gmail.com');
  });

  it('always signs out the secondary auth instance when popup errors occur', async () => {
    const secondaryApp = { name: 'webtechnoz-google-calendar-oauth' } as FirebaseApp;
    const secondaryAuth = { name: 'secondary-auth-instance' } as unknown as Auth;
    const signOutInstances: Auth[] = [];

    for (const errorCode of ['auth/popup-closed-by-user', 'auth/popup-blocked']) {
      signOutInstances.length = 0;

      calendarService.__setGoogleCalendarTestDeps({
        getApps: () => [secondaryApp],
        initializeApp: (() => {
          throw new Error('Should reuse existing secondary app');
        }) as any,
        getAuth: (() => secondaryAuth) as any,
        setPersistence: (async () => {}) as any,
        signInWithPopup: (async (authInstance: Auth) => {
          assert.equal(authInstance, secondaryAuth);
          assert.notEqual(authInstance, primaryAuth);
          const err = new Error(`Simulated ${errorCode}`) as Error & { code: string };
          err.code = errorCode;
          throw err;
        }) as any,
        signOut: (async (authInstance: Auth) => {
          signOutInstances.push(authInstance);
        }) as any,
      });

      await assert.rejects(
        () => calendarService.connectGoogleCalendar(),
        (err: any) => err?.code === errorCode
      );
      assert.deepEqual(signOutInstances, [secondaryAuth]);
    }
  });
});

describe('listCrmCalendarEvents pagination', () => {
  it('fetches across multiple nextPageToken pages and filters cancelled events', async () => {
    calendarService.setInMemoryCalendarToken('ya29.valid-token', 'admin@webtechnoz.test');

    const requestedUrls: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      requestedUrls.push(url);
      const pageToken = new URL(url).searchParams.get('pageToken');

      if (!pageToken) {
        return jsonResponse({
          items: [
            { id: 'ev-1', status: 'confirmed' },
            { id: 'ev-cancelled-1', status: 'cancelled' },
          ],
          nextPageToken: 'page-2-token',
        });
      }
      if (pageToken === 'page-2-token') {
        return jsonResponse({
          items: [
            { id: 'ev-2', status: 'confirmed' },
            { id: 'ev-cancelled-2', status: 'cancelled' },
          ],
          nextPageToken: 'page-3-token',
        });
      }
      if (pageToken === 'page-3-token') {
        return jsonResponse({
          items: [{ id: 'ev-3', status: 'confirmed' }],
        });
      }
      throw new Error(`Unexpected pageToken: ${pageToken}`);
    }) as typeof fetch;

    const events = await calendarService.listCrmCalendarEvents();

    assert.deepEqual(
      events.map((e) => e.id),
      ['ev-1', 'ev-2', 'ev-3']
    );
    assert.equal(requestedUrls.length, 3);
    assert.equal(new URL(requestedUrls[0]).searchParams.get('pageToken'), null);
    assert.equal(new URL(requestedUrls[1]).searchParams.get('pageToken'), 'page-2-token');
    assert.equal(new URL(requestedUrls[2]).searchParams.get('pageToken'), 'page-3-token');
  });

  it('guards against duplicate nextPageToken loops', async () => {
    calendarService.setInMemoryCalendarToken('ya29.valid-token', 'admin@webtechnoz.test');

    let callCount = 0;
    globalThis.fetch = (async () => {
      callCount += 1;
      return jsonResponse({
        items: [{ id: `ev-${callCount}`, status: 'confirmed' }],
        nextPageToken: 'repeating-token',
      });
    }) as typeof fetch;

    const events = await calendarService.listCrmCalendarEvents();

    assert.equal(callCount, 2);
    assert.deepEqual(
      events.map((e) => e.id),
      ['ev-1', 'ev-2']
    );
  });

  it('enforces the maximum page guard when unique nextPageTokens never end', async () => {
    calendarService.setInMemoryCalendarToken('ya29.valid-token', 'admin@webtechnoz.test');

    let callCount = 0;
    globalThis.fetch = (async () => {
      callCount += 1;
      return jsonResponse({
        items: [{ id: `ev-${callCount}`, status: 'confirmed' }],
        nextPageToken: `token-${callCount}`,
      });
    }) as typeof fetch;

    const events = await calendarService.listCrmCalendarEvents();

    assert.equal(callCount, 50);
    assert.equal(events.length, 50);
  });
});

describe('previewBulkRenewalSync read-only behavior and executeBulkRenewalSync reconciliation', () => {
  it('performs zero Firestore writes during preview and awaits metadata reconciliation during execution', async () => {
    calendarService.setInMemoryCalendarToken('ya29.valid-token', 'admin@webtechnoz.test');

    const client = makeClient();
    const service = makeService({
      googleCalendarEventId: 'stale-service-event-id',
      googleCalendarSyncedRenewalDate: '2025-12-31',
    });
    const prospect = makeProspect({
      googleCalendarEventId: '',
      googleCalendarSyncedFollowupDate: '',
    });

    const serviceHash = calendarService.computeServiceSyncHash(service, client, defaultSettings);
    const prospectHash = calendarService.computeProspectSyncHash(prospect, defaultSettings);

    const remoteEvents: GoogleCalendarEventItem[] = [
      {
        id: 'remote-srv-event-1',
        status: 'confirmed',
        extendedProperties: {
          private: {
            crmSource: 'webtechnoz_crm',
            crmServiceId: service.id,
            crmRenewalDate: service.nextRenewalDate,
            crmSyncHash: serviceHash,
          },
        },
      },
      {
        id: 'remote-prospect-event-1',
        status: 'confirmed',
        extendedProperties: {
          private: {
            crmSource: 'webtechnoz_crm',
            crmEntityType: 'prospect',
            crmProspectId: prospect.id,
            crmFollowupDate: prospect.nextFollowupDate,
            crmSyncHash: prospectHash,
          },
        },
      },
    ];

    globalThis.fetch = (async () => jsonResponse({ items: remoteEvents })) as typeof fetch;

    const serviceWrites: Array<{ id: string; data: Partial<ClientService> }> = [];
    const prospectWrites: Array<{ id: string; data: Partial<Prospect> }> = [];
    let pendingAsyncWrites = 0;

    calendarService.__setGoogleCalendarTestDeps({
      updateClientService: async (id, data) => {
        pendingAsyncWrites += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        serviceWrites.push({ id, data });
        pendingAsyncWrites -= 1;
      },
      updateProspect: async (id, data) => {
        pendingAsyncWrites += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        prospectWrites.push({ id, data });
        pendingAsyncWrites -= 1;
      },
    });

    const plan = await calendarService.previewBulkRenewalSync(
      [service],
      [client],
      defaultSettings,
      undefined,
      [prospect]
    );

    // Preview must be strictly read-only
    assert.equal(serviceWrites.length, 0);
    assert.equal(prospectWrites.length, 0);
    assert.equal(plan.unchangedCount, 1);
    assert.equal(plan.toCreate.length, 0);
    assert.equal(plan.toUpdate.length, 0);
    assert.equal(plan.toDelete.length, 1);
    assert.equal(plan.toDelete[0].eventId, 'remote-prospect-event-1');
    assert.equal(plan.toDelete[0].prospectId, prospect.id);
    assert.equal(plan.toDelete[0].entityType, 'prospect');
    assert.deepEqual(plan.metadataToReconcile, {
      services: [
        {
          serviceId: service.id,
          googleCalendarEventId: 'remote-srv-event-1',
          googleCalendarSyncedRenewalDate: '2026-12-31',
        },
      ],
      prospects: [],
    });

    // Execution must await all queued delete and metadata reconciliation writes
    globalThis.fetch = (async () => new Response(null, { status: 204 })) as typeof fetch;
    const result = await calendarService.executeBulkRenewalSync(plan, defaultSettings);
    assert.equal(result.failed, 0);
    assert.equal(result.deleted, 1);
    assert.equal(pendingAsyncWrites, 0);
    assert.deepEqual(serviceWrites, [
      {
        id: service.id,
        data: {
          googleCalendarEventId: 'remote-srv-event-1',
          googleCalendarSyncedRenewalDate: '2026-12-31',
        },
      },
    ]);
    assert.deepEqual(prospectWrites, [
      {
        id: prospect.id,
        data: {
          googleCalendarEventId: '',
          googleCalendarSyncedFollowupDate: '',
        },
      },
    ]);
  });
});

describe('executeRemoveAllCrmCalendarEvents guarded local ID cleanup', () => {
  it('clears local IDs only for succeeded/404/410 deletes and retains IDs on 429/5xx/network failures', async () => {
    calendarService.setInMemoryCalendarToken('ya29.valid-token', 'admin@webtechnoz.test');

    const srvOk = makeService({
      id: 'srv-ok',
      googleCalendarEventId: 'ev-srv-ok',
      googleCalendarSyncedRenewalDate: '2026-12-31',
    });
    const srv404 = makeService({
      id: 'srv-404',
      googleCalendarEventId: 'ev-srv-404',
      googleCalendarSyncedRenewalDate: '2026-12-31',
    });
    const srv429 = makeService({
      id: 'srv-429',
      googleCalendarEventId: 'ev-srv-429',
      googleCalendarSyncedRenewalDate: '2026-12-31',
    });
    const srvPartial = makeService({
      id: 'srv-partial',
      googleCalendarEventId: 'ev-srv-partial-ok',
      googleCalendarSyncedRenewalDate: '2026-12-31',
    });

    const prospect410 = makeProspect({
      id: 'pros-410',
      googleCalendarEventId: 'ev-pros-410',
      googleCalendarSyncedFollowupDate: '2026-12-20',
    });
    const prospect500 = makeProspect({
      id: 'pros-500',
      googleCalendarEventId: 'ev-pros-500',
      googleCalendarSyncedFollowupDate: '2026-12-20',
    });

    const events: GoogleCalendarEventItem[] = [
      { id: 'ev-srv-ok', extendedProperties: { private: { crmServiceId: 'srv-ok' } } },
      { id: 'ev-srv-404', extendedProperties: { private: { crmServiceId: 'srv-404' } } },
      { id: 'ev-srv-429', extendedProperties: { private: { crmServiceId: 'srv-429' } } },
      { id: 'ev-srv-partial-ok', extendedProperties: { private: { crmServiceId: 'srv-partial' } } },
      { id: 'ev-srv-partial-fail', extendedProperties: { private: { crmServiceId: 'srv-partial' } } },
      { id: 'ev-pros-410', extendedProperties: { private: { crmProspectId: 'pros-410' } } },
      { id: 'ev-pros-500', extendedProperties: { private: { crmProspectId: 'pros-500' } } },
    ];

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/ev-srv-ok')) return new Response(null, { status: 204 });
      if (url.endsWith('/ev-srv-404')) return new Response(null, { status: 404 });
      if (url.endsWith('/ev-srv-429')) return jsonResponse({ error: { message: 'Rate limited' } }, 429);
      if (url.endsWith('/ev-srv-partial-ok')) return new Response(null, { status: 204 });
      if (url.endsWith('/ev-srv-partial-fail')) throw new Error('Network error');
      if (url.endsWith('/ev-pros-410')) return new Response(null, { status: 410 });
      if (url.endsWith('/ev-pros-500')) return jsonResponse({ error: { message: 'Server error' } }, 500);
      throw new Error(`Unexpected URL: ${url}`);
    }) as typeof fetch;

    const clearedServices: string[] = [];
    const clearedProspects: string[] = [];

    calendarService.__setGoogleCalendarTestDeps({
      updateClientService: async (id, data) => {
        assert.equal(data.googleCalendarEventId, '');
        assert.equal(data.googleCalendarSyncedRenewalDate, '');
        clearedServices.push(id);
      },
      updateProspect: async (id, data) => {
        assert.equal(data.googleCalendarEventId, '');
        assert.equal(data.googleCalendarSyncedFollowupDate, '');
        clearedProspects.push(id);
      },
    });

    const summary = await calendarService.executeRemoveAllCrmCalendarEvents(
      events,
      [srvOk, srv404, srv429, srvPartial],
      [prospect410, prospect500]
    );

    assert.deepEqual(summary, { deleted: 4, failed: 3 });
    assert.deepEqual(clearedServices, ['srv-ok', 'srv-404']);
    assert.deepEqual(clearedProspects, ['pros-410']);
  });
});
