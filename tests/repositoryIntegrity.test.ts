import test from 'node:test';
import assert from 'node:assert/strict';
import { FirebaseAdapter, FirestoreDeps, ValidationError } from '../src/adapters/firebaseAdapter';
import { setActiveRepositoryOverride } from '../src/services/repository';
import {
  getClients,
  getClientServices,
  getInvoices,
  getPayments,
  getExpenses,
  getProspects,
  createInvoice,
  recordPayment,
  renewClientService,
  changeInvoiceStatus,
  deletePaymentAndRecalculateInvoice,
  deleteClient,
  deleteClientService,
  deleteInvoice,
  restoreDatabaseFromSnapshot,
  DatabaseSnapshot,
  getLocalCache,
} from '../src/services/db';
import { reconcilePaymentsWithInvoices } from '../src/utils/financialReconciliation';
import { Client, ClientService, Invoice, Payment } from '../src/types';

// ======================== IN-MEMORY LOCALSTORAGE MOCK ========================
class MemoryStorage implements Storage {
  private store = new Map<string, string>();
  get length(): number {
    return this.store.size;
  }
  clear(): void {
    this.store.clear();
  }
  getItem(key: string): string | null {
    return this.store.has(key) ? this.store.get(key)! : null;
  }
  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
}

// ======================== IN-MEMORY TRANSACTIONAL FIRESTORE FAKE ========================
interface FakeDocRef {
  __type: 'doc';
  collection: string;
  id: string;
  path: string;
}

interface FakeCollectionRef {
  __type: 'collection';
  name: string;
}

interface FakeQueryRef {
  __type: 'query';
  collection: string;
  orderByField?: string;
  orderDir?: 'asc' | 'desc';
  limitCount?: number;
}

function deepClone<T>(val: T): T {
  return val === undefined ? val : JSON.parse(JSON.stringify(val));
}

class InMemoryFirestore {
  collections = new Map<string, Map<string, any>>();
  versions = new Map<string, number>();
  readFailures = new Map<string, Error>();
  failOnTxWriteNumber: number | null = null;
  failOnBatchCommitNumber: number | null = null;
  batchCommitCount = 0;
  batchSizes: number[] = [];
  private txChain: Promise<any> = Promise.resolve();

  private getCol(name: string): Map<string, any> {
    if (!this.collections.has(name)) {
      this.collections.set(name, new Map());
    }
    return this.collections.get(name)!;
  }

  seed(collectionName: string, id: string, data: any): void {
    this.getCol(collectionName).set(id, deepClone(data));
    const path = `${collectionName}/${id}`;
    this.versions.set(path, (this.versions.get(path) || 0) + 1);
  }

  getRaw(collectionName: string, id: string): any | undefined {
    const val = this.getCol(collectionName).get(id);
    return val === undefined ? undefined : deepClone(val);
  }

  listRaw(collectionName: string): any[] {
    return Array.from(this.getCol(collectionName).values()).map((v) => deepClone(v));
  }

  createDeps(): FirestoreDeps {
    const self = this;

    const docFn = (_db: any, col: string, id: string): FakeDocRef => ({
      __type: 'doc',
      collection: col,
      id,
      path: `${col}/${id}`,
    });

    const collectionFn = (_db: any, name: string): FakeCollectionRef => ({
      __type: 'collection',
      name,
    });

    const orderByFn = (field: string, dir: 'asc' | 'desc' = 'asc') => ({
      __op: 'orderBy' as const,
      field,
      dir,
    });

    const limitFn = (count: number) => ({
      __op: 'limit' as const,
      count,
    });

    const queryFn = (colRef: FakeCollectionRef | FakeQueryRef, ...constraints: any[]): FakeQueryRef => {
      const q: FakeQueryRef = {
        __type: 'query',
        collection: colRef.__type === 'collection' ? colRef.name : colRef.collection,
      };
      for (const c of constraints) {
        if (c?.__op === 'orderBy') {
          q.orderByField = c.field;
          q.orderDir = c.dir;
        } else if (c?.__op === 'limit') {
          q.limitCount = c.count;
        }
      }
      return q;
    };

    const makeSnap = (ref: FakeDocRef, raw: any) => ({
      id: ref.id,
      ref,
      exists: () => raw !== undefined,
      data: () => (raw !== undefined ? deepClone(raw) : undefined),
    });

    const getDocFn = async (ref: FakeDocRef) => {
      if (self.readFailures.has(ref.collection)) {
        throw self.readFailures.get(ref.collection)!;
      }
      const raw = self.getCol(ref.collection).get(ref.id);
      return makeSnap(ref, raw);
    };

    const getDocsFn = async (target: FakeCollectionRef | FakeQueryRef) => {
      const colName = target.__type === 'collection' ? target.name : target.collection;
      if (self.readFailures.has(colName)) {
        throw self.readFailures.get(colName)!;
      }
      const col = self.getCol(colName);
      let entries = Array.from(col.entries()).map(([id, data]) => ({
        id,
        ref: docFn(self, colName, id),
        data: () => deepClone(data),
        _raw: data,
      }));
      if (target.__type === 'query' && target.orderByField) {
        const field = target.orderByField;
        const dir = target.orderDir === 'desc' ? -1 : 1;
        entries.sort((a, b) => String(a._raw?.[field] ?? '').localeCompare(String(b._raw?.[field] ?? '')) * dir);
      }
      if (target.__type === 'query' && target.limitCount !== undefined) {
        entries = entries.slice(0, target.limitCount);
      }
      return {
        empty: entries.length === 0,
        size: entries.length,
        docs: entries,
        forEach: (cb: (d: any) => void) => entries.forEach(cb),
      };
    };

    const setDocFn = async (ref: FakeDocRef, data: any, options?: { merge?: boolean }) => {
      const col = self.getCol(ref.collection);
      const existing = col.get(ref.id);
      const next = options?.merge && existing ? { ...existing, ...deepClone(data) } : deepClone(data);
      col.set(ref.id, next);
      self.versions.set(ref.path, (self.versions.get(ref.path) || 0) + 1);
    };

    const updateDocFn = async (ref: FakeDocRef, data: any) => {
      const col = self.getCol(ref.collection);
      const existing = col.get(ref.id);
      if (!existing) throw new Error(`Document not found: ${ref.path}`);
      col.set(ref.id, { ...existing, ...deepClone(data) });
      self.versions.set(ref.path, (self.versions.get(ref.path) || 0) + 1);
    };

    const deleteDocFn = async (ref: FakeDocRef) => {
      self.getCol(ref.collection).delete(ref.id);
      self.versions.set(ref.path, (self.versions.get(ref.path) || 0) + 1);
    };

    const runTransactionFn = async <T>(_db: any, updateFunction: (tx: any) => Promise<T>): Promise<T> => {
      // Serialize commits to emulate Firestore optimistic transaction retries under concurrency
      const run = async (): Promise<T> => {
        let hasWritten = false;
        let writeCount = 0;
        const stagedOps: Array<
          | { type: 'set'; ref: FakeDocRef; data: any; merge?: boolean }
          | { type: 'update'; ref: FakeDocRef; data: any }
          | { type: 'delete'; ref: FakeDocRef }
        > = [];

        const tx = {
          get: async (ref: FakeDocRef) => {
            if (hasWritten) {
              throw new Error('Firestore transactions require all reads to be executed before all writes.');
            }
            // Yield a microtask to test real async interleaving
            await Promise.resolve();
            const raw = self.getCol(ref.collection).get(ref.id);
            return makeSnap(ref, raw);
          },
          set: (ref: FakeDocRef, data: any, options?: { merge?: boolean }) => {
            hasWritten = true;
            writeCount++;
            if (self.failOnTxWriteNumber !== null && writeCount === self.failOnTxWriteNumber) {
              throw new Error(`Injected transaction write failure at write #${writeCount}`);
            }
            stagedOps.push({ type: 'set', ref, data: deepClone(data), merge: options?.merge });
            return tx;
          },
          update: (ref: FakeDocRef, data: any) => {
            hasWritten = true;
            writeCount++;
            if (self.failOnTxWriteNumber !== null && writeCount === self.failOnTxWriteNumber) {
              throw new Error(`Injected transaction write failure at write #${writeCount}`);
            }
            stagedOps.push({ type: 'update', ref, data: deepClone(data) });
            return tx;
          },
          delete: (ref: FakeDocRef) => {
            hasWritten = true;
            writeCount++;
            if (self.failOnTxWriteNumber !== null && writeCount === self.failOnTxWriteNumber) {
              throw new Error(`Injected transaction write failure at write #${writeCount}`);
            }
            stagedOps.push({ type: 'delete', ref });
            return tx;
          },
        };

        const result = await updateFunction(tx);

        if (stagedOps.length > 500) {
          throw new Error(`Firestore transaction exceeded 500 writes (${stagedOps.length})`);
        }

        // Validate updates exist before mutating anything (atomic commit)
        for (const op of stagedOps) {
          if (op.type === 'update' && !self.getCol(op.ref.collection).has(op.ref.id)) {
            throw new Error(`Transaction update target missing: ${op.ref.path}`);
          }
        }

        // Apply all staged writes atomically
        for (const op of stagedOps) {
          const col = self.getCol(op.ref.collection);
          if (op.type === 'set') {
            const existing = col.get(op.ref.id);
            col.set(op.ref.id, op.merge && existing ? { ...existing, ...op.data } : op.data);
          } else if (op.type === 'update') {
            const existing = col.get(op.ref.id);
            col.set(op.ref.id, { ...existing, ...op.data });
          } else if (op.type === 'delete') {
            col.delete(op.ref.id);
          }
          self.versions.set(op.ref.path, (self.versions.get(op.ref.path) || 0) + 1);
        }

        return result;
      };

      const nextPromise = self.txChain.then(run, run);
      self.txChain = nextPromise.catch(() => {});
      return nextPromise;
    };

    const writeBatchFn = (_db: any) => {
      const ops: Array<
        | { type: 'set'; ref: FakeDocRef; data: any; merge?: boolean }
        | { type: 'update'; ref: FakeDocRef; data: any }
        | { type: 'delete'; ref: FakeDocRef }
      > = [];

      const batch = {
        set: (ref: FakeDocRef, data: any, options?: { merge?: boolean }) => {
          ops.push({ type: 'set', ref, data: deepClone(data), merge: options?.merge });
          return batch;
        },
        update: (ref: FakeDocRef, data: any) => {
          ops.push({ type: 'update', ref, data: deepClone(data) });
          return batch;
        },
        delete: (ref: FakeDocRef) => {
          ops.push({ type: 'delete', ref });
          return batch;
        },
        commit: async () => {
          self.batchCommitCount++;
          self.batchSizes.push(ops.length);
          if (ops.length > 500) {
            throw new Error(`Firestore batch exceeded 500 writes (${ops.length})`);
          }
          if (
            self.failOnBatchCommitNumber !== null &&
            self.batchCommitCount === self.failOnBatchCommitNumber
          ) {
            throw new Error(`Injected batch failure on batch #${self.batchCommitCount}`);
          }
          for (const op of ops) {
            const col = self.getCol(op.ref.collection);
            if (op.type === 'set') {
              const existing = col.get(op.ref.id);
              col.set(op.ref.id, op.merge && existing ? { ...existing, ...op.data } : op.data);
            } else if (op.type === 'update') {
              const existing = col.get(op.ref.id);
              if (!existing) throw new Error(`Batch update target missing: ${op.ref.path}`);
              col.set(op.ref.id, { ...existing, ...op.data });
            } else if (op.type === 'delete') {
              col.delete(op.ref.id);
            }
          }
        },
      };
      return batch;
    };

    return {
      db: self,
      collection: collectionFn as any,
      doc: docFn as any,
      getDocs: getDocsFn as any,
      getDoc: getDocFn as any,
      setDoc: setDocFn as any,
      updateDoc: updateDocFn as any,
      deleteDoc: deleteDocFn as any,
      query: queryFn as any,
      orderBy: orderByFn as any,
      limit: limitFn as any,
      runTransaction: runTransactionFn as any,
      writeBatch: writeBatchFn as any,
    };
  }
}

function setupTestEnv() {
  const storage = new MemoryStorage();
  (globalThis as any).localStorage = storage;
  const fakeDb = new InMemoryFirestore();
  const adapter = new FirebaseAdapter(fakeDb.createDeps());
  setActiveRepositoryOverride(adapter);
  return { fakeDb, adapter, storage };
}

function makeClient(overrides: Partial<Client> = {}): Client {
  return {
    id: 'cli_1',
    companyName: 'Acme Corp',
    contactPerson: 'Jane Doe',
    email: 'jane@acme.test',
    phone: '9876543210',
    onboardingDate: '2026-01-01',
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeService(overrides: Partial<ClientService> = {}): ClientService {
  return {
    id: 'srv_1',
    clientId: 'cli_1',
    clientName: 'Acme Corp',
    serviceCategoryId: 'cat-host',
    serviceName: 'Cloud Hosting',
    startDate: '2026-01-01',
    billingFrequency: 'yearly',
    nextRenewalDate: '2027-01-01',
    price: 5000,
    currency: 'INR',
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeInvoice(overrides: Partial<Invoice> = {}): Invoice {
  return {
    id: 'inv_1',
    invoiceNumber: 'WT-2026-27-1001',
    clientId: 'cli_1',
    clientName: 'Acme Corp',
    serviceId: 'srv_1',
    serviceIds: ['srv_1'],
    issueDate: '2026-04-01',
    dueDate: '2026-04-15',
    items: [
      {
        id: 'item_1',
        serviceId: 'srv_1',
        description: 'Cloud Hosting',
        quantity: 1,
        unitPrice: 1000,
        total: 1000,
      },
    ],
    subtotal: 1000,
    discount: 0,
    total: 1000,
    amountPaid: 0,
    balanceDue: 1000,
    status: 'sent',
    createdAt: '2026-04-01T00:00:00.000Z',
    updatedAt: '2026-04-01T00:00:00.000Z',
    ...overrides,
  };
}

function makePayment(overrides: Partial<Payment> = {}): Payment {
  return {
    id: 'pay_1',
    invoiceId: 'inv_1',
    invoiceNumber: 'WT-2026-27-1001',
    clientId: 'cli_1',
    clientName: 'Acme Corp',
    amount: 500,
    paymentDate: '2026-04-05',
    paymentMethod: 'upi',
    type: 'payment',
    createdAt: '2026-04-05T10:00:00.000Z',
    ...overrides,
  };
}

// ======================== TESTS ========================

test('1. Propagates Firestore read errors and preserves localStorage cache without overwriting with []', async () => {
  const { fakeDb, adapter } = setupTestEnv();
  fakeDb.seed('clients', 'cli_1', makeClient());
  fakeDb.seed('clientServices', 'srv_1', makeService());
  fakeDb.seed('invoices', 'inv_1', makeInvoice());
  fakeDb.seed('payments', 'pay_1', makePayment());
  fakeDb.seed('expenses', 'exp_1', {
    id: 'exp_1',
    name: 'Server',
    amount: 300,
    currency: 'INR',
    expenseDate: '2026-04-01',
    type: 'other',
    createdAt: '2026-04-01T00:00:00.000Z',
    updatedAt: '2026-04-01T00:00:00.000Z',
  });
  fakeDb.seed('prospects', 'prs_1', {
    id: 'prs_1',
    name: 'Lead 1',
    requirement: 'Website',
    status: 'new',
    createdAt: '2026-04-01T00:00:00.000Z',
    updatedAt: '2026-04-01T00:00:00.000Z',
  });

  // Prime local caches via successful reads
  assert.equal((await getClients()).length, 1);
  assert.equal((await getClientServices()).length, 1);
  assert.equal((await getInvoices()).length, 1);
  assert.equal((await getPayments()).length, 1);
  assert.equal((await getExpenses()).length, 1);
  assert.equal((await getProspects()).length, 1);

  // Inject transient Firestore failures on all 6 collections
  for (const col of ['clients', 'clientServices', 'invoices', 'payments', 'expenses', 'prospects']) {
    fakeDb.readFailures.set(col, new Error(`Firestore unavailable for ${col}`));
  }

  // Adapter methods must throw instead of returning []
  await assert.rejects(() => adapter.getClients());
  await assert.rejects(() => adapter.getClientServices());
  await assert.rejects(() => adapter.getInvoices());
  await assert.rejects(() => adapter.getPayments());
  await assert.rejects(() => adapter.getExpenses());
  await assert.rejects(() => adapter.getProspects());

  // db.ts wrappers must return previously cached records and NOT overwrite cache with []
  assert.equal((await getClients()).length, 1);
  assert.equal((await getClientServices()).length, 1);
  assert.equal((await getInvoices()).length, 1);
  assert.equal((await getPayments()).length, 1);
  assert.equal((await getExpenses()).length, 1);
  assert.equal((await getProspects()).length, 1);

  assert.equal(getLocalCache<Client[]>('clients', []).length, 1);
  assert.equal(getLocalCache<Invoice[]>('invoices', []).length, 1);
});

test('2. Concurrent createInvoice calls generate distinct sequential invoice numbers from companySettings/default', async () => {
  const { fakeDb } = setupTestEnv();
  fakeDb.seed('companySettings', 'default', {
    invoicePrefix: 'WT',
    invoiceYearFormat: '2026-27',
    nextInvoiceNumber: 1001,
  });

  const basePayload = {
    clientId: 'cli_1',
    clientName: 'Acme Corp',
    issueDate: '2026-04-01',
    dueDate: '2026-04-15',
    items: [{ id: 'it_1', description: 'Consulting', quantity: 1, unitPrice: 1000, total: 1000 }],
    subtotal: 1000,
    discount: 0,
    total: 1000,
    status: 'sent' as const,
  };

  const [invA, invB] = await Promise.all([createInvoice(basePayload), createInvoice(basePayload)]);
  const numbers = [invA.invoiceNumber, invB.invoiceNumber].sort();
  assert.deepEqual(numbers, ['WT-2026-27-1001', 'WT-2026-27-1002']);

  const settings = fakeDb.getRaw('companySettings', 'default');
  assert.equal(settings.nextInvoiceNumber, 1003);
});

test('3. recordPayment validates payment amount inside transaction and rejects overpayments with zero writes', async () => {
  const { fakeDb, adapter } = setupTestEnv();
  fakeDb.seed(
    'invoices',
    'inv_1',
    makeInvoice({ total: 1000, amountPaid: 400, balanceDue: 600, status: 'partially_paid' })
  );

  // Overpayment via adapter.recordPayment
  await assert.rejects(
    () =>
      adapter.recordPayment({
        invoiceId: 'inv_1',
        invoiceNumber: 'WT-2026-27-1001',
        clientId: 'cli_1',
        clientName: 'Acme Corp',
        amount: 650,
        paymentDate: '2026-04-05',
        paymentMethod: 'upi',
        type: 'payment',
      }),
    ValidationError
  );

  // Overpayment via db.recordPayment (atomic with renewal)
  await assert.rejects(
    () =>
      recordPayment({
        invoiceId: 'inv_1',
        invoiceNumber: 'WT-2026-27-1001',
        clientId: 'cli_1',
        clientName: 'Acme Corp',
        amount: 601,
        paymentDate: '2026-04-05',
        paymentMethod: 'upi',
        type: 'payment',
      }),
    ValidationError
  );

  // Verify zero payment docs written and invoice untouched
  assert.equal(fakeDb.listRaw('payments').length, 0);
  const unchangedInv = fakeDb.getRaw('invoices', 'inv_1');
  assert.equal(unchangedInv.amountPaid, 400);
  assert.equal(unchangedInv.balanceDue, 600);

  // Valid exact remaining payment succeeds
  const recorded = await recordPayment({
    invoiceId: 'inv_1',
    invoiceNumber: 'WT-2026-27-1001',
    clientId: 'cli_1',
    clientName: 'Acme Corp',
    amount: 600,
    paymentDate: '2026-04-05',
    paymentMethod: 'upi',
    type: 'payment',
  });
  assert.equal(recorded.amount, 600);
  assert.equal(fakeDb.listRaw('payments').length, 1);
  const paidInv = fakeDb.getRaw('invoices', 'inv_1');
  assert.equal(paidInv.amountPaid, 1000);
  assert.equal(paidInv.balanceDue, 0);
  assert.equal(paidInv.status, 'paid');
});

test('4. Atomic renewClientService aborts with zero partial writes on mid-way failure and commits together on success', async () => {
  const { fakeDb } = setupTestEnv();
  const client = makeClient();
  const service = makeService({ nextRenewalDate: '2027-01-01', price: 5000 });
  fakeDb.seed('clients', client.id, client);
  fakeDb.seed('clientServices', service.id, service);
  fakeDb.seed('companySettings', 'default', {
    invoicePrefix: 'WT',
    invoiceYearFormat: '2026-27',
    nextInvoiceNumber: 1050,
  });

  // Inject failure on 3rd write (after service update & settings counter update, before invoice/payment)
  fakeDb.failOnTxWriteNumber = 3;
  await assert.rejects(() => renewClientService(service, 5000, 'Annual renewal'));

  // Zero partial writes!
  assert.equal(fakeDb.getRaw('clientServices', service.id).nextRenewalDate, '2027-01-01');
  assert.equal(fakeDb.getRaw('companySettings', 'default').nextInvoiceNumber, 1050);
  assert.equal(fakeDb.listRaw('invoices').length, 0);
  assert.equal(fakeDb.listRaw('payments').length, 0);

  // Clear failure and run again
  fakeDb.failOnTxWriteNumber = null;
  const res = await renewClientService(service, 5000, 'Annual renewal');
  assert.equal(res.nextRenewalDate, '2028-01-01');
  assert.equal(fakeDb.getRaw('clientServices', service.id).nextRenewalDate, '2028-01-01');
  assert.equal(fakeDb.getRaw('companySettings', 'default').nextInvoiceNumber, 1051);
  assert.equal(fakeDb.listRaw('invoices').length, 1);
  assert.equal(fakeDb.listRaw('payments').length, 1);
  assert.equal(fakeDb.listRaw('invoices')[0].status, 'paid');
  assert.equal(fakeDb.listRaw('payments')[0].amount, 5000);
});

test('5. Atomic recordPayment + service renewal aborts with zero partial writes on mid-way failure', async () => {
  const { fakeDb } = setupTestEnv();
  fakeDb.seed('clients', 'cli_1', makeClient());
  fakeDb.seed('clientServices', 'srv_1', makeService({ nextRenewalDate: '2027-05-01' }));
  fakeDb.seed('invoices', 'inv_1', makeInvoice({ total: 5000, amountPaid: 0, balanceDue: 5000 }));

  // 1: set payment, 2: update service, 3: update invoice -> fail on write #3
  fakeDb.failOnTxWriteNumber = 3;
  await assert.rejects(() =>
    recordPayment({
      invoiceId: 'inv_1',
      invoiceNumber: 'WT-2026-27-1001',
      clientId: 'cli_1',
      clientName: 'Acme Corp',
      amount: 5000,
      paymentDate: '2026-04-10',
      paymentMethod: 'bank_transfer',
      type: 'payment',
    })
  );

  // Zero partial writes!
  assert.equal(fakeDb.listRaw('payments').length, 0);
  assert.equal(fakeDb.getRaw('clientServices', 'srv_1').nextRenewalDate, '2027-05-01');
  assert.equal(fakeDb.getRaw('invoices', 'inv_1').status, 'sent');

  // Clear failure -> commits payment, invoice paid, and service renewal together
  fakeDb.failOnTxWriteNumber = null;
  const result = await recordPayment({
    invoiceId: 'inv_1',
    invoiceNumber: 'WT-2026-27-1001',
    clientId: 'cli_1',
    clientName: 'Acme Corp',
    amount: 5000,
    paymentDate: '2026-04-10',
    paymentMethod: 'bank_transfer',
    type: 'payment',
  });
  assert.equal(result.renewedServices?.length, 1);
  assert.equal(fakeDb.getRaw('clientServices', 'srv_1').nextRenewalDate, '2028-05-01');
  assert.equal(fakeDb.getRaw('invoices', 'inv_1').serviceRenewed, true);
  assert.equal(fakeDb.getRaw('invoices', 'inv_1').status, 'paid');
});

test('6. Atomic changeInvoiceStatus aborts with zero partial writes on mid-way failure and rolls back cleanly on success', async () => {
  const { fakeDb } = setupTestEnv();
  const inv = makeInvoice({
    total: 5000,
    amountPaid: 5000,
    balanceDue: 0,
    status: 'paid',
    serviceRenewed: true,
    renewedServiceSnapshots: [
      { serviceId: 'srv_1', previousRenewalDate: '2027-05-01', newRenewalDate: '2028-05-01' },
    ],
  });
  fakeDb.seed('clientServices', 'srv_1', makeService({ nextRenewalDate: '2028-05-01' }));
  fakeDb.seed('invoices', inv.id, inv);
  fakeDb.seed('payments', 'pay_1', makePayment({ amount: 5000 }));

  // 1: delete payment, 2: rollback service, 3: update invoice -> fail on #3
  fakeDb.failOnTxWriteNumber = 3;
  await assert.rejects(() => changeInvoiceStatus(inv, 'sent'));

  // Zero partial writes
  assert.equal(fakeDb.listRaw('payments').length, 1);
  assert.equal(fakeDb.getRaw('clientServices', 'srv_1').nextRenewalDate, '2028-05-01');
  assert.equal(fakeDb.getRaw('invoices', inv.id).status, 'paid');

  // Clear failure -> reverts payment, service date, and invoice atomically
  fakeDb.failOnTxWriteNumber = null;
  const res = await changeInvoiceStatus(inv, 'sent');
  assert.equal(res.newStatus, 'sent');
  assert.equal(res.revertedRevenue, 5000);
  assert.equal(fakeDb.listRaw('payments').length, 0);
  assert.equal(fakeDb.getRaw('clientServices', 'srv_1').nextRenewalDate, '2027-05-01');
  assert.equal(fakeDb.getRaw('invoices', inv.id).amountPaid, 0);
  assert.equal(fakeDb.getRaw('invoices', inv.id).balanceDue, 5000);
  assert.equal(fakeDb.getRaw('invoices', inv.id).serviceRenewed, false);
});

test('7. Atomic deleteInvoice aborts with zero partial writes on mid-way failure and deletes invoice + payments together', async () => {
  const { fakeDb } = setupTestEnv();
  const inv = makeInvoice({ total: 1000, amountPaid: 1000, balanceDue: 0, status: 'paid' });
  fakeDb.seed('invoices', inv.id, inv);
  fakeDb.seed('payments', 'pay_1', makePayment({ id: 'pay_1', amount: 500 }));
  fakeDb.seed('payments', 'pay_2', makePayment({ id: 'pay_2', amount: 500 }));

  // 1: delete invoice, 2: delete pay_1 -> fail on #2
  fakeDb.failOnTxWriteNumber = 2;
  await assert.rejects(() => deleteInvoice(inv.id, inv.invoiceNumber, inv.clientName, true));

  // Zero partial writes: invoice and both payments remain intact
  assert.ok(fakeDb.getRaw('invoices', inv.id));
  assert.equal(fakeDb.listRaw('payments').length, 2);

  // Clear failure -> permanent delete removes invoice and both linked payments atomically
  fakeDb.failOnTxWriteNumber = null;
  await deleteInvoice(inv.id, inv.invoiceNumber, inv.clientName, true);
  assert.equal(fakeDb.getRaw('invoices', inv.id), undefined);
  assert.equal(fakeDb.listRaw('payments').length, 0);
});

test('8. Atomic deletePaymentAndRecalculateInvoice aborts on mid-way failure and recalculates from fresh reads on success', async () => {
  const { fakeDb } = setupTestEnv();
  const inv = makeInvoice({
    total: 1000,
    amountPaid: 1000,
    balanceDue: 0,
    status: 'paid',
    serviceRenewed: true,
    renewedServiceSnapshots: [
      { serviceId: 'srv_1', previousRenewalDate: '2027-01-01', newRenewalDate: '2028-01-01' },
    ],
  });
  fakeDb.seed('clientServices', 'srv_1', makeService({ nextRenewalDate: '2028-01-01' }));
  fakeDb.seed('invoices', inv.id, inv);
  fakeDb.seed('payments', 'pay_1', makePayment({ id: 'pay_1', amount: 600 }));
  fakeDb.seed('payments', 'pay_2', makePayment({ id: 'pay_2', amount: 400 }));

  // 1: delete pay_2, 2: rollback service, 3: update invoice -> fail on #3
  fakeDb.failOnTxWriteNumber = 3;
  await assert.rejects(() => deletePaymentAndRecalculateInvoice('pay_2', inv.id));

  // Zero partial writes
  assert.equal(fakeDb.listRaw('payments').length, 2);
  assert.equal(fakeDb.getRaw('clientServices', 'srv_1').nextRenewalDate, '2028-01-01');
  assert.equal(fakeDb.getRaw('invoices', inv.id).status, 'paid');

  // Clear failure -> deletes pay_2, recalculates from pay_1 (600), rolls back service
  fakeDb.failOnTxWriteNumber = null;
  const res = await deletePaymentAndRecalculateInvoice('pay_2', inv.id);
  assert.equal(res.removedAmount, 400);
  assert.equal(res.amountPaid, 600);
  assert.equal(res.balanceDue, 400);
  assert.equal(res.status, 'partially_paid');
  assert.equal(fakeDb.listRaw('payments').length, 1);
  assert.equal(fakeDb.getRaw('clientServices', 'srv_1').nextRenewalDate, '2027-01-01');
  assert.equal(fakeDb.getRaw('invoices', inv.id).serviceRenewed, false);
});

test('9. Default deletes soft-delete records while _permanent = true performs hard delete', async () => {
  const { fakeDb } = setupTestEnv();
  fakeDb.seed('clients', 'cli_1', makeClient());
  fakeDb.seed('clientServices', 'srv_1', makeService());
  fakeDb.seed('invoices', 'inv_1', makeInvoice());

  // Soft deletes (default _permanent = false)
  await deleteClient('cli_1');
  assert.equal(fakeDb.getRaw('clients', 'cli_1')?.status, 'archived');
  assert.ok(fakeDb.getRaw('clients', 'cli_1')?.archivedAt);

  await deleteClientService('srv_1');
  assert.equal(fakeDb.getRaw('clientServices', 'srv_1')?.status, 'cancelled');

  await deleteInvoice('inv_1');
  assert.equal(fakeDb.getRaw('invoices', 'inv_1')?.status, 'cancelled');
  assert.equal(fakeDb.getRaw('invoices', 'inv_1')?.balanceDue, 0);

  // Hard deletes (_permanent = true)
  await deleteClient('cli_1', undefined, true);
  assert.equal(fakeDb.getRaw('clients', 'cli_1'), undefined);

  await deleteClientService('srv_1', undefined, true);
  assert.equal(fakeDb.getRaw('clientServices', 'srv_1'), undefined);

  await deleteInvoice('inv_1', undefined, undefined, true);
  assert.equal(fakeDb.getRaw('invoices', 'inv_1'), undefined);
});

test('10. restoreDatabaseFromSnapshot validates schema, preserves original IDs, chunks <=400 per batch, and surfaces failures', async () => {
  const { fakeDb } = setupTestEnv();

  // Schema validation rejects malformed snapshots
  await assert.rejects(() => restoreDatabaseFromSnapshot(null as any), /Invalid snapshot/);
  await assert.rejects(
    () => restoreDatabaseFromSnapshot({ collections: { clients: 'not-an-array' } } as any),
    /must be an array/
  );

  // Create 410 clients + linked service + invoice + payment to test chunking (>400 ops) & ID preservation
  const clients: Client[] = Array.from({ length: 410 }, (_, idx) =>
    makeClient({ id: `cli_orig_${idx}`, companyName: `Company ${idx}` })
  );
  const service = makeService({ id: 'srv_orig_1', clientId: 'cli_orig_0' });
  const invoice = makeInvoice({ id: 'inv_orig_1', clientId: 'cli_orig_0', serviceId: 'srv_orig_1' });
  const payment = makePayment({ id: 'pay_orig_1', clientId: 'cli_orig_0', invoiceId: 'inv_orig_1' });

  const snapshot: DatabaseSnapshot = {
    version: '2.0.0',
    exportedAt: '2026-04-10T00:00:00.000Z',
    source: 'test',
    counts: {
      clients: clients.length,
      clientServices: 1,
      invoices: 1,
      payments: 1,
      expenses: 0,
      prospects: 0,
      categories: 0,
    },
    collections: {
      clients,
      clientServices: [service],
      invoices: [invoice],
      payments: [payment],
      expenses: [],
      prospects: [],
      serviceCategories: [],
    },
  };

  // First test full restore success + chunking <= 400
  const okRes = await restoreDatabaseFromSnapshot(snapshot);
  assert.equal(okRes.failedRecords.length, 0);
  assert.equal(okRes.restoredCounts.clients, 410);
  assert.equal(okRes.restoredCounts.clientServices, 1);
  assert.equal(okRes.restoredCounts.invoices, 1);
  assert.equal(okRes.restoredCounts.payments, 1);
  assert.ok(fakeDb.batchSizes.length >= 2);
  for (const size of fakeDb.batchSizes) {
    assert.ok(size <= 400, `Expected batch size <= 400, got ${size}`);
  }

  // Verify original document IDs and foreign keys are preserved identically
  assert.equal(fakeDb.getRaw('clients', 'cli_orig_0')?.id, 'cli_orig_0');
  assert.equal(fakeDb.getRaw('clientServices', 'srv_orig_1')?.clientId, 'cli_orig_0');
  assert.equal(fakeDb.getRaw('invoices', 'inv_orig_1')?.serviceId, 'srv_orig_1');
  assert.equal(fakeDb.getRaw('payments', 'pay_orig_1')?.invoiceId, 'inv_orig_1');

  // Now inject a failure on batch #2 and verify exact counts + explicit failedRecords
  fakeDb.batchCommitCount = 0;
  fakeDb.failOnBatchCommitNumber = 2;
  const partialRes = await restoreDatabaseFromSnapshot(snapshot);
  assert.equal(partialRes.restoredCounts.clients, 400);
  assert.equal(partialRes.restoredCounts.clientServices, 0);
  assert.equal(partialRes.restoredCounts.invoices, 0);
  assert.equal(partialRes.restoredCounts.payments, 0);
  assert.equal(partialRes.failedRecords.length, 13); // 10 remaining clients + 1 service + 1 invoice + 1 payment
  assert.match(partialRes.failedRecords[0].error, /Injected batch failure/);
});

test('11. reconcilePaymentsWithInvoices retains distinct same-day equal-amount installments while deduplicating by Payment.id', () => {
  const invoice = makeInvoice({ id: 'inv_1', total: 1000, status: 'paid' });
  const installment1 = makePayment({
    id: 'pay_inst_1',
    invoiceId: 'inv_1',
    amount: 500,
    paymentDate: '2026-04-10',
    type: 'payment',
  });
  const installment2 = makePayment({
    id: 'pay_inst_2',
    invoiceId: 'inv_1',
    amount: 500,
    paymentDate: '2026-04-10',
    type: 'payment',
  });
  const exactDuplicateOf1 = { ...installment1 };

  const reconciled = reconcilePaymentsWithInvoices(
    [installment1, installment2, exactDuplicateOf1],
    [invoice]
  );

  assert.equal(reconciled.length, 2);
  assert.deepEqual(
    reconciled.map((p) => p.id),
    ['pay_inst_1', 'pay_inst_2']
  );
  const totalCollected = reconciled.reduce((sum, p) => sum + p.amount, 0);
  assert.equal(totalCollected, 1000);
});
