import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  runTransaction,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ICRMRepository,
  CRMDataMode,
  RenewedServiceSummary,
  RecordedPaymentResult,
  RenewClientServiceAtomicParams,
  RenewClientServiceAtomicResult,
  InvoiceStatusChangeResult,
  DeletePaymentRecalculateResult,
  BatchUpsertOperation,
  BatchUpsertFailure,
  BatchUpsertResult,
} from '../types/repository';
import {
  Client,
  ClientService,
  Invoice,
  Payment,
  Expense,
  Prospect,
  ProspectActivity,
  ServiceCategory,
  ActivityLog,
  CompanySettings,
  MessageTemplate,
  SecurityAuditLog,
  CRMResource,
} from '../types';
import { INITIAL_DEMO_SETTINGS, INITIAL_DEMO_CATEGORIES } from './demoAdapter';
import { computeNextRenewalDate, getTodayKolkata } from '../utils/formatters';
import { matchServicesForInvoice } from '../utils/invoiceServiceMatching';

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export interface FirestoreDeps {
  db: any;
  collection: typeof collection;
  doc: typeof doc;
  getDocs: typeof getDocs;
  getDoc: typeof getDoc;
  setDoc: typeof setDoc;
  updateDoc: typeof updateDoc;
  deleteDoc: typeof deleteDoc;
  query: typeof query;
  orderBy: typeof orderBy;
  limit: typeof limit;
  runTransaction: typeof runTransaction;
  writeBatch: typeof writeBatch;
}

const DEFAULT_FIRESTORE_DEPS: FirestoreDeps = {
  db,
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  runTransaction,
  writeBatch,
};

const round2 = (v: number) => Math.round((Number(v) || 0) * 100) / 100;

export function cleanFirestoreData<T>(data: T): T {
  if (data === null || data === undefined) {
    return data;
  }
  if (Array.isArray(data)) {
    return data.map((item) => cleanFirestoreData(item)) as unknown as T;
  }
  if (typeof data === 'object') {
    if (data instanceof Date) return data;
    const cleaned: Record<string, any> = {};
    for (const [key, value] of Object.entries(data as Record<string, any>)) {
      if (value !== undefined) {
        cleaned[key] = cleanFirestoreData(value);
      }
    }
    return cleaned as T;
  }
  return data;
}

export class FirebaseAdapter implements ICRMRepository {
  readonly mode: CRMDataMode = 'firebase';
  private readonly fs: FirestoreDeps;

  constructor(deps?: Partial<FirestoreDeps>) {
    this.fs = { ...DEFAULT_FIRESTORE_DEPS, ...deps };
  }

  async isReady(): Promise<boolean> {
    try {
      return !!this.fs.db;
    } catch {
      return false;
    }
  }

  // ================= CLIENTS =================
  async getClients(): Promise<Client[]> {
    try {
      const q = this.fs.query(this.fs.collection(this.fs.db, 'clients'), this.fs.orderBy('createdAt', 'desc'));
      const snapshot = await this.fs.getDocs(q);
      return snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Client));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'clients');
    }
  }

  async getClientById(id: string): Promise<Client | null> {
    try {
      const snap = await this.fs.getDoc(this.fs.doc(this.fs.db, 'clients', id));
      if (!snap.exists()) return null;
      return { id: snap.id, ...snap.data() } as Client;
    } catch (error) {
      console.warn('Firestore getClientById note:', error);
      return null;
    }
  }

  async createClient(client: Omit<Client, 'id' | 'createdAt' | 'updatedAt'>): Promise<Client> {
    const id = `cli_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();
    const newClient: Client = {
      ...client,
      id,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await this.fs.setDoc(this.fs.doc(this.fs.db, 'clients', id), cleanFirestoreData(newClient));
      await this.logActivity({
        clientId: id,
        clientName: newClient.companyName,
        actionType: 'client_created',
        description: `Client "${newClient.companyName}" added.`,
      });
      return newClient;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `clients/${id}`);
    }
  }

  async updateClient(id: string, updates: Partial<Client>): Promise<void> {
    try {
      const data = cleanFirestoreData({ ...updates, updatedAt: new Date().toISOString() });
      await this.fs.updateDoc(this.fs.doc(this.fs.db, 'clients', id), data);
      await this.logActivity({
        clientId: id,
        clientName: updates.companyName || 'Client',
        actionType: 'client_updated',
        description: `Client "${updates.companyName || id}" updated.`,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `clients/${id}`);
    }
  }

  async deleteClient(id: string): Promise<void> {
    try {
      await this.fs.deleteDoc(this.fs.doc(this.fs.db, 'clients', id));
      await this.logActivity({
        clientId: id,
        actionType: 'client_deleted',
        description: `Client ${id} deleted.`,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `clients/${id}`);
    }
  }

  // ================= SERVICES =================
  async getClientServices(): Promise<ClientService[]> {
    try {
      const snapshot = await this.fs.getDocs(this.fs.collection(this.fs.db, 'clientServices'));
      const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as ClientService));
      return list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'clientServices');
    }
  }

  async getServicesByClientId(clientId: string): Promise<ClientService[]> {
    const all = await this.getClientServices();
    return all.filter(s => s.clientId === clientId);
  }

  async createClientService(service: Omit<ClientService, 'id' | 'createdAt' | 'updatedAt'>): Promise<ClientService> {
    const id = `srv_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();
    const newService: ClientService = {
      ...service,
      id,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await this.fs.setDoc(this.fs.doc(this.fs.db, 'clientServices', id), cleanFirestoreData(newService));
      await this.logActivity({
        clientId: newService.clientId,
        clientName: newService.clientName,
        actionType: 'service_added',
        description: `Service "${newService.serviceName}" added for ${newService.clientName}.`,
      });
      return newService;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `clientServices/${id}`);
    }
  }

  async updateClientService(id: string, updates: Partial<ClientService>): Promise<void> {
    try {
      const data = cleanFirestoreData({ ...updates, updatedAt: new Date().toISOString() });
      await this.fs.updateDoc(this.fs.doc(this.fs.db, 'clientServices', id), data);
      await this.logActivity({
        clientId: updates.clientId,
        clientName: updates.clientName,
        actionType: 'service_updated',
        description: `Service "${updates.serviceName || id}" updated.`,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `clientServices/${id}`);
    }
  }

  async renewClientService(serviceId: string, newRenewalDate: string, amount: number, notes?: string): Promise<void> {
    try {
      const ref = this.fs.doc(this.fs.db, 'clientServices', serviceId);
      const snap = await this.fs.getDoc(ref);
      if (!snap.exists()) throw new Error('Service not found');
      const s = snap.data() as ClientService;
      await this.fs.updateDoc(ref, {
        nextRenewalDate: newRenewalDate,
        dismissedRenewalDate: '',
        overdueLikelihood: '',
        status: 'active',
        updatedAt: new Date().toISOString(),
      });
      await this.logActivity({
        clientId: s.clientId,
        clientName: s.clientName,
        actionType: 'service_renewed',
        description: `Service "${s.serviceName}" renewed to ${newRenewalDate} (₹${amount})${notes ? ` - ${notes}` : ''}.`,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `clientServices/${serviceId}`);
    }
  }

  async deleteClientService(id: string): Promise<void> {
    try {
      await this.fs.deleteDoc(this.fs.doc(this.fs.db, 'clientServices', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `clientServices/${id}`);
    }
  }

  // ================= INVOICES =================
  async getInvoices(): Promise<Invoice[]> {
    try {
      const q = this.fs.query(this.fs.collection(this.fs.db, 'invoices'), this.fs.orderBy('createdAt', 'desc'));
      const snapshot = await this.fs.getDocs(q);
      return snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Invoice));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'invoices');
    }
  }

  async getInvoiceById(id: string): Promise<Invoice | null> {
    try {
      const snap = await this.fs.getDoc(this.fs.doc(this.fs.db, 'invoices', id));
      if (!snap.exists()) return null;
      return { id: snap.id, ...snap.data() } as Invoice;
    } catch (error) {
      console.warn('Firestore getInvoiceById note:', error);
      return null;
    }
  }

  async createInvoice(
    invoice:
      | Omit<Invoice, 'id' | 'createdAt' | 'updatedAt'>
      | (Omit<Invoice, 'id' | 'createdAt' | 'updatedAt' | 'invoiceNumber' | 'amountPaid' | 'balanceDue'> & {
          invoiceNumber?: string;
          amountPaid?: number;
          balanceDue?: number;
        })
  ): Promise<Invoice> {
    const id = `inv_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();
    const amountPaid = invoice.amountPaid ?? 0;
    const balanceDue = invoice.balanceDue ?? Math.max(0, invoice.total - amountPaid);
    const providedNumber = invoice.invoiceNumber?.trim();

    try {
      const createdInvoice = await this.fs.runTransaction(this.fs.db, async (tx) => {
        let invoiceNumber = providedNumber;
        if (!invoiceNumber) {
          const settingsRef = this.fs.doc(this.fs.db, 'companySettings', 'default');
          const settingsSnap = await tx.get(settingsRef);
          const settingsData = settingsSnap.exists()
            ? (settingsSnap.data() as Partial<CompanySettings>)
            : {};
          const prefix = settingsData.invoicePrefix || INITIAL_DEMO_SETTINGS.invoicePrefix || 'WT';
          const yearFormat = settingsData.invoiceYearFormat || INITIAL_DEMO_SETTINGS.invoiceYearFormat || '2026-27';
          const rawNext = settingsData.nextInvoiceNumber;
          const nextNum =
            typeof rawNext === 'number' && Number.isFinite(rawNext) && rawNext > 0
              ? Math.floor(rawNext)
              : INITIAL_DEMO_SETTINGS.nextInvoiceNumber || 1001;

          invoiceNumber = `${prefix}-${yearFormat}-${nextNum}`;

          if (settingsSnap.exists()) {
            tx.update(settingsRef, {
              nextInvoiceNumber: nextNum + 1,
              updatedAt: now,
            });
          } else {
            tx.set(
              settingsRef,
              cleanFirestoreData({
                ...INITIAL_DEMO_SETTINGS,
                nextInvoiceNumber: nextNum + 1,
                updatedAt: now,
              }),
              { merge: true }
            );
          }
        }

        const newInvoice: Invoice = {
          ...invoice,
          invoiceNumber,
          amountPaid,
          balanceDue,
          id,
          createdAt: now,
          updatedAt: now,
        };

        tx.set(this.fs.doc(this.fs.db, 'invoices', id), cleanFirestoreData(newInvoice));
        return newInvoice;
      });

      await this.logActivity({
        clientId: createdInvoice.clientId,
        clientName: createdInvoice.clientName,
        actionType: 'invoice_created',
        description: `Invoice ${createdInvoice.invoiceNumber} created for ₹${createdInvoice.total}.`,
      });
      return createdInvoice;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `invoices/${id}`);
    }
  }

  async updateInvoice(id: string, updates: Partial<Invoice>): Promise<void> {
    try {
      const data = cleanFirestoreData({ ...updates, updatedAt: new Date().toISOString() });
      await this.fs.updateDoc(this.fs.doc(this.fs.db, 'invoices', id), data);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `invoices/${id}`);
    }
  }

  async deleteInvoice(id: string, invoiceNumber?: string): Promise<void> {
    try {
      const invRef = this.fs.doc(this.fs.db, 'invoices', id);
      const preInvSnap = await this.fs.getDoc(invRef);
      const preInvData = preInvSnap.exists() ? (preInvSnap.data() as Invoice) : null;
      const preTargetInvoiceNumber = invoiceNumber || preInvData?.invoiceNumber;

      // Discover candidate linked payments before entering transaction
      const paymentsSnap = await this.fs.getDocs(this.fs.query(this.fs.collection(this.fs.db, 'payments')));
      const candidatePaymentIds: string[] = [];
      paymentsSnap.forEach((pDoc) => {
        const pData = pDoc.data() as Payment;
        if (
          pData.invoiceId === id ||
          (preTargetInvoiceNumber && pData.invoiceNumber === preTargetInvoiceNumber)
        ) {
          candidatePaymentIds.push(pDoc.id);
        }
      });

      await this.fs.runTransaction(this.fs.db, async (tx) => {
        const txInvSnap = await tx.get(invRef);
        const txInvData = txInvSnap.exists() ? (txInvSnap.data() as Invoice) : null;
        const targetInvoiceNumber = invoiceNumber || txInvData?.invoiceNumber || preTargetInvoiceNumber;

        const refsToDelete: any[] = [];
        for (const payId of candidatePaymentIds) {
          const pRef = this.fs.doc(this.fs.db, 'payments', payId);
          const pSnap = await tx.get(pRef);
          if (pSnap.exists()) {
            const pData = pSnap.data() as Payment;
            if (
              pData.invoiceId === id ||
              (targetInvoiceNumber && pData.invoiceNumber === targetInvoiceNumber)
            ) {
              refsToDelete.push(pRef);
            }
          }
        }

        tx.delete(invRef);
        for (const pRef of refsToDelete) {
          tx.delete(pRef);
        }
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `invoices/${id}`);
    }
  }

  // ================= PAYMENTS =================
  async getPayments(): Promise<Payment[]> {
    try {
      const q = this.fs.query(this.fs.collection(this.fs.db, 'payments'), this.fs.orderBy('createdAt', 'desc'));
      const snapshot = await this.fs.getDocs(q);
      const paymentsList = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Payment));

      // Reconcile with existing invoices
      const invSnap = await this.fs.getDocs(this.fs.collection(this.fs.db, 'invoices'));
      if (!invSnap.empty) {
        const invoiceIds = new Set(invSnap.docs.map(d => d.id));
        const invoiceNumbers = new Set(invSnap.docs.map(d => (d.data() as Invoice).invoiceNumber));
        return paymentsList.filter(p => {
          if (p.invoiceId && !invoiceIds.has(p.invoiceId)) return false;
          if (p.invoiceNumber && !invoiceNumbers.has(p.invoiceNumber)) return false;
          return true;
        });
      }
      return paymentsList;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'payments');
    }
  }

  private validateAndComputePaymentUpdate(
    inv: Invoice,
    normalizedAmount: number,
    paymentType: Payment['type']
  ): { newPaid: number; newBal: number; newStatus: Invoice['status'] } {
    if (!Number.isFinite(normalizedAmount) || normalizedAmount <= 0) {
      throw new ValidationError('Payment amount must be greater than zero.');
    }

    const invTotal = round2(inv.total || 0);
    const currentPaid = round2(inv.amountPaid || 0);
    let newPaid: number;

    if (paymentType === 'refund') {
      if (normalizedAmount > currentPaid + 0.01) {
        throw new ValidationError(
          `Refund amount (₹${normalizedAmount}) exceeds recorded amount paid (₹${currentPaid}).`
        );
      }
      newPaid = Math.max(0, round2(currentPaid - normalizedAmount));
    } else {
      if (inv.status === 'cancelled') {
        throw new ValidationError('Cannot record payment for a cancelled invoice.');
      }
      const computedRemaining = Math.max(0, round2(invTotal - currentPaid));
      const effectiveRemaining =
        inv.balanceDue !== undefined
          ? Math.min(computedRemaining, Math.max(0, round2(inv.balanceDue)))
          : computedRemaining;
      if (normalizedAmount > effectiveRemaining + 0.01) {
        throw new ValidationError(
          `Payment amount (₹${normalizedAmount}) exceeds remaining balance due (₹${effectiveRemaining}).`
        );
      }
      newPaid = round2(currentPaid + normalizedAmount);
      if (Math.abs(invTotal - newPaid) <= 0.01) {
        newPaid = invTotal;
      }
    }

    const rawBal = round2(invTotal - newPaid);
    const newBal = rawBal <= 0.01 ? 0 : rawBal;
    const newStatus: Invoice['status'] =
      newBal === 0 && invTotal > 0
        ? 'paid'
        : newPaid > 0
        ? 'partially_paid'
        : inv.status === 'cancelled'
        ? 'cancelled'
        : 'due';

    return { newPaid, newBal, newStatus };
  }

  async recordPayment(payment: Omit<Payment, 'id' | 'createdAt'>): Promise<Payment> {
    const id = `pay_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();
    const normalizedAmount = round2(payment.amount);
    if (!Number.isFinite(normalizedAmount) || normalizedAmount <= 0) {
      throw new ValidationError('Payment amount must be greater than zero.');
    }

    const newPayment: Payment = {
      ...payment,
      amount: normalizedAmount,
      id,
      createdAt: now,
    };

    try {
      await this.fs.runTransaction(this.fs.db, async (tx) => {
        const invRef = this.fs.doc(this.fs.db, 'invoices', payment.invoiceId);
        const invSnap = await tx.get(invRef);
        if (!invSnap.exists()) throw new ValidationError('Invoice not found');
        const inv = { id: invSnap.id, ...invSnap.data() } as Invoice;

        const { newPaid, newBal, newStatus } = this.validateAndComputePaymentUpdate(
          inv,
          normalizedAmount,
          payment.type
        );

        tx.set(this.fs.doc(this.fs.db, 'payments', id), cleanFirestoreData(newPayment));
        tx.update(invRef, {
          amountPaid: newPaid,
          balanceDue: newBal,
          status: newStatus,
          updatedAt: now,
        });
      });

      const stagePrefix = payment.installmentLabel ? `${payment.installmentLabel}` : (payment.type === 'refund' ? 'Refund' : 'Payment');
      await this.logActivity({
        clientId: payment.clientId,
        clientName: payment.clientName,
        actionType: payment.type === 'refund' ? 'refund_recorded' : 'payment_recorded',
        description: `${stagePrefix} of ₹${normalizedAmount.toLocaleString('en-IN')} recorded for Invoice ${payment.invoiceNumber}.`,
      });
      return newPayment;
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      handleFirestoreError(error, OperationType.WRITE, `payments/${id}`);
    }
  }

  async deletePayment(id: string): Promise<void> {
    try {
      await this.fs.deleteDoc(this.fs.doc(this.fs.db, 'payments', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `payments/${id}`);
    }
  }

  // ================= EXPENSES =================
  async getExpenses(): Promise<Expense[]> {
    try {
      const q = this.fs.query(this.fs.collection(this.fs.db, 'expenses'), this.fs.orderBy('createdAt', 'desc'));
      const snapshot = await this.fs.getDocs(q);
      return snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Expense));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'expenses');
    }
  }

  async createExpense(expense: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>): Promise<Expense> {
    const id = `exp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();
    const newExpense: Expense = {
      ...expense,
      id,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await this.fs.setDoc(this.fs.doc(this.fs.db, 'expenses', id), cleanFirestoreData(newExpense));
      await this.logActivity({
        actionType: 'expense_added',
        description: `Expense "${newExpense.name}" recorded for ₹${newExpense.amount}.`,
      });
      return newExpense;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `expenses/${id}`);
    }
  }

  async updateExpense(id: string, updates: Partial<Expense>): Promise<void> {
    try {
      const data = cleanFirestoreData({ ...updates, updatedAt: new Date().toISOString() });
      await this.fs.updateDoc(this.fs.doc(this.fs.db, 'expenses', id), data);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `expenses/${id}`);
    }
  }

  async deleteExpense(id: string): Promise<void> {
    try {
      await this.fs.deleteDoc(this.fs.doc(this.fs.db, 'expenses', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `expenses/${id}`);
    }
  }

  // ================= PROSPECTS =================
  async getProspects(): Promise<Prospect[]> {
    try {
      const q = this.fs.query(this.fs.collection(this.fs.db, 'prospects'), this.fs.orderBy('createdAt', 'desc'));
      const snapshot = await this.fs.getDocs(q);
      return snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Prospect));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'prospects');
    }
  }

  async createProspect(prospect: Omit<Prospect, 'id' | 'createdAt' | 'updatedAt'>): Promise<Prospect> {
    const id = `prs_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();
    const newProspect: Prospect = {
      ...prospect,
      id,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await setDoc(doc(db, 'prospects', id), cleanFirestoreData(newProspect));
      return newProspect;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `prospects/${id}`);
    }
  }

  async updateProspect(id: string, updates: Partial<Prospect>): Promise<void> {
    try {
      const data = cleanFirestoreData({ ...updates, updatedAt: new Date().toISOString() });
      await updateDoc(doc(db, 'prospects', id), data);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `prospects/${id}`);
    }
  }

  async deleteProspect(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'prospects', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `prospects/${id}`);
    }
  }

  async getProspectActivities(prospectId: string): Promise<ProspectActivity[]> {
    try {
      const q = query(collection(db, 'prospectActivities'), orderBy('timestamp', 'desc'));
      const snapshot = await getDocs(q);
      return snapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() } as ProspectActivity))
        .filter(a => a.prospectId === prospectId);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'prospectActivities');
      return [];
    }
  }

  async getAllProspectActivities(): Promise<ProspectActivity[]> {
    try {
      const q = query(collection(db, 'prospectActivities'), orderBy('timestamp', 'asc'));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ProspectActivity));
    } catch (error) {
      console.warn('getAllProspectActivities note:', error);
      return [];
    }
  }

  async addProspectActivity(activity: Omit<ProspectActivity, 'id' | 'timestamp'>): Promise<ProspectActivity> {
    const id = `act_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const newAct: ProspectActivity = {
      ...activity,
      id,
      timestamp: new Date().toISOString(),
    };
    try {
      await setDoc(doc(db, 'prospectActivities', id), cleanFirestoreData(newAct));
      return newAct;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `prospectActivities/${id}`);
      return newAct;
    }
  }

  async deleteProspectActivity(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'prospectActivities', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `prospectActivities/${id}`);
    }
  }

  // ================= SERVICE CATEGORIES =================
  async getServiceCategories(): Promise<ServiceCategory[]> {
    try {
      const snapshot = await getDocs(collection(db, 'serviceCategories'));
      if (snapshot.empty) return INITIAL_DEMO_CATEGORIES;
      const cats = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ServiceCategory));
      return cats.sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999) || a.name.localeCompare(b.name));
    } catch {
      return INITIAL_DEMO_CATEGORIES;
    }
  }

  async createServiceCategory(category: Omit<ServiceCategory, 'id'>): Promise<ServiceCategory> {
    const id = `cat_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const newCat = { ...category, id };
    try {
      await setDoc(doc(db, 'serviceCategories', id), cleanFirestoreData(newCat));
      return newCat;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `serviceCategories/${id}`);
    }
  }

  async updateServiceCategory(id: string, updates: Partial<ServiceCategory>): Promise<void> {
    try {
      await updateDoc(doc(db, 'serviceCategories', id), cleanFirestoreData(updates));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `serviceCategories/${id}`);
    }
  }

  async reorderServiceCategories(orderedIds: string[]): Promise<void> {
    try {
      const batch = writeBatch(db);
      orderedIds.forEach((id, index) => {
        batch.update(doc(db, 'serviceCategories', id), { order: index });
      });
      await batch.commit();
    } catch (error) {
      console.warn('Batch reorder fallback to individual writes:', error);
      await Promise.all(
        orderedIds.map((id, index) =>
          updateDoc(doc(db, 'serviceCategories', id), { order: index }).catch(() => {})
        )
      );
    }
  }

  // ================= ACTIVITY LOGS =================
  async getActivityLogs(maxCount: number = 50): Promise<ActivityLog[]> {
    try {
      const q = query(collection(db, 'activityLogs'), orderBy('timestamp', 'desc'), limit(maxCount));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ActivityLog));
    } catch {
      return [];
    }
  }

  async logActivity(log: Omit<ActivityLog, 'id' | 'timestamp'>): Promise<void> {
    try {
      const id = `act_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const newLog = { ...log, id, timestamp: new Date().toISOString() };
      await this.fs.setDoc(this.fs.doc(this.fs.db, 'activityLogs', id), cleanFirestoreData(newLog));
    } catch {
      // Non-blocking log
    }
  }

  // ================= COMPANY SETTINGS =================
  async getCompanySettings(): Promise<CompanySettings> {
    try {
      const snap = await this.fs.getDoc(this.fs.doc(this.fs.db, 'companySettings', 'default'));
      if (snap.exists()) {
        return snap.data() as CompanySettings;
      }
      return INITIAL_DEMO_SETTINGS;
    } catch {
      return INITIAL_DEMO_SETTINGS;
    }
  }

  async updateCompanySettings(settings: Partial<CompanySettings>): Promise<void> {
    try {
      const data = cleanFirestoreData({ ...settings, updatedAt: new Date().toISOString() });
      await this.fs.setDoc(this.fs.doc(this.fs.db, 'companySettings', 'default'), data, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'companySettings/default');
    }
  }

  // ================= MESSAGE TEMPLATES =================
  async getMessageTemplates(): Promise<MessageTemplate[]> {
    try {
      const snapshot = await getDocs(collection(db, 'messageTemplates'));
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as MessageTemplate));
    } catch {
      return [];
    }
  }

  async saveMessageTemplate(template: MessageTemplate): Promise<void> {
    try {
      await setDoc(doc(db, 'messageTemplates', template.id), cleanFirestoreData(template));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `messageTemplates/${template.id}`);
    }
  }

  async resetMessageTemplates(): Promise<MessageTemplate[]> {
    return [];
  }

  // ================= SECURITY AUDIT LOGS =================
  async getSecurityAuditLogs(maxCount: number = 20): Promise<SecurityAuditLog[]> {
    try {
      const q = query(collection(db, 'securityAuditLogs'), orderBy('timestamp', 'desc'), limit(maxCount));
      const snap = await getDocs(q);
      return snap.docs.map(d => d.data() as SecurityAuditLog);
    } catch {
      return [];
    }
  }

  async recordSecurityAudit(audit: Omit<SecurityAuditLog, 'id' | 'timestamp'>): Promise<void> {
    try {
      const id = `sec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const newAudit: SecurityAuditLog = {
        ...audit,
        id,
        timestamp: new Date().toISOString(),
      };
      await setDoc(doc(db, 'securityAuditLogs', id), cleanFirestoreData(newAudit));
    } catch {
      // Non-blocking
    }
  }

  // ================= RESOURCES & QUOTATIONS =================
  async getResources(filter?: { prospectId?: string; clientId?: string }): Promise<CRMResource[]> {
    try {
      const q = query(collection(db, 'crmResources'), orderBy('createdAt', 'desc'));
      const snapshot = await getDocs(q);
      const all = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as CRMResource));
      const filtered = !filter
        ? all
        : all.filter((r) => {
            if (filter.prospectId && r.prospectId === filter.prospectId) return true;
            if (filter.clientId && r.clientId === filter.clientId) return true;
            return false;
          });

      // Automatically reassemble chunked documents
      const reassembled = await Promise.all(
        filtered.map(async (r) => {
          if (r.isChunked && (!r.fileData || r.fileData.length === 0)) {
            try {
              const chunksSnap = await getDocs(collection(db, 'crmResources', r.id, 'chunks'));
              const sorted = chunksSnap.docs
                .map((d) => d.data() as { chunkIndex: number; data: string })
                .sort((a, b) => a.chunkIndex - b.chunkIndex);
              return { ...r, fileData: sorted.map((c) => c.data).join('') };
            } catch (err) {
              console.warn(`Failed to reassemble chunks for resource ${r.id}:`, err);
              return r;
            }
          }
          return r;
        })
      );

      return reassembled;
    } catch (error) {
      console.warn('Firestore getResources note:', error);
      return [];
    }
  }

  async createResource(resource: Omit<CRMResource, 'id' | 'createdAt' | 'updatedAt'>): Promise<CRMResource> {
    const id = `res_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();
    const rawFileData = resource.fileData || '';
    const CHUNK_SIZE = 600_000; // ~600KB per chunk, safely below 1,048,576 byte Firestore limit
    const isChunked = rawFileData.length > CHUNK_SIZE;
    const totalChunks = isChunked ? Math.ceil(rawFileData.length / CHUNK_SIZE) : 1;

    const newRes: CRMResource = {
      ...resource,
      id,
      isChunked,
      chunkCount: totalChunks,
      // For chunked files, don't store the massive fileData in parent document to stay well below 1MB
      fileData: isChunked ? '' : rawFileData,
      createdAt: now,
      updatedAt: now,
    };

    try {
      if (isChunked) {
        // Write chunks in parallel to subcollection 'chunks'
        const chunkPromises: Promise<any>[] = [];
        for (let i = 0; i < totalChunks; i++) {
          const chunkStr = rawFileData.substring(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
          const chunkDocRef = doc(db, 'crmResources', id, 'chunks', `chunk_${i}`);
          chunkPromises.push(setDoc(chunkDocRef, { chunkIndex: i, data: chunkStr }));
        }
        await Promise.all(chunkPromises);
      }

      await setDoc(doc(db, 'crmResources', id), cleanFirestoreData(newRes));
      // Return with original full fileData so the client can immediately preview or download
      return { ...newRes, fileData: rawFileData };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `crmResources/${id}`);
    }
  }

  async deleteResource(id: string): Promise<void> {
    try {
      // Delete any chunk subdocuments if present
      try {
        const chunksSnap = await getDocs(collection(db, 'crmResources', id, 'chunks'));
        if (!chunksSnap.empty) {
          const deletePromises = chunksSnap.docs.map((d) => deleteDoc(d.ref));
          await Promise.all(deletePromises);
        }
      } catch (chunkErr) {
        console.warn(`Failed to delete chunks for resource ${id}:`, chunkErr);
      }

      await deleteDoc(doc(db, 'crmResources', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `crmResources/${id}`);
    }
  }

  async linkProspectResourcesToClient(prospectId: string, clientId: string, clientName?: string): Promise<void> {
    try {
      const all = await this.getResources({ prospectId });
      for (const res of all) {
        await updateDoc(doc(db, 'crmResources', res.id), cleanFirestoreData({
          clientId,
          clientName: clientName || res.clientName,
          updatedAt: new Date().toISOString(),
        }));
      }
    } catch (error) {
      console.warn('Firestore linkProspectResourcesToClient note:', error);
    }
  }

  async getResourceFileData(resourceId: string): Promise<string> {
    try {
      const snap = await getDoc(doc(db, 'crmResources', resourceId));
      if (!snap.exists()) return '';
      const data = snap.data() as CRMResource;
      if (data.fileData && data.fileData.length > 0) {
        return data.fileData;
      }
      if (data.isChunked) {
        const chunksSnap = await getDocs(collection(db, 'crmResources', resourceId, 'chunks'));
        const sorted = chunksSnap.docs
          .map((d) => d.data() as { chunkIndex: number; data: string })
          .sort((a, b) => a.chunkIndex - b.chunkIndex);
        return sorted.map((c) => c.data).join('');
      }
      return '';
    } catch (err) {
      console.warn(`Failed to fetch fileData for resource ${resourceId}:`, err);
      return '';
    }
  }

  // ================= ATOMIC COMPOUND BILLING TRANSACTIONS =================
  private computeSteppedRenewalDate(
    srv: ClientService,
    fallbackBaseDate: string,
    todayStr: string
  ): string | null {
    if (srv.billingFrequency === 'one-time' || srv.status === 'cancelled') return null;
    const baseDate = srv.nextRenewalDate || fallbackBaseDate || todayStr;
    let nextDate = computeNextRenewalDate(baseDate, srv.billingFrequency);
    if (!nextDate || nextDate === baseDate) return null;

    let guard = 0;
    while (nextDate <= todayStr && guard < 24) {
      const stepped = computeNextRenewalDate(nextDate, srv.billingFrequency);
      if (!stepped || stepped === nextDate) break;
      nextDate = stepped;
      guard++;
    }

    return nextDate !== srv.nextRenewalDate ? nextDate : null;
  }

  async renewClientServiceAtomic(
    params: RenewClientServiceAtomicParams
  ): Promise<RenewClientServiceAtomicResult> {
    const todayStr = params.todayStr || getTodayKolkata();
    const now = new Date().toISOString();
    const amount = round2(params.amount || 0);
    const invId = `inv_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const payId = `pay_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    try {
      const result = await this.fs.runTransaction(this.fs.db, async (tx) => {
        const serviceRef = this.fs.doc(this.fs.db, 'clientServices', params.serviceId);
        const serviceSnap = await tx.get(serviceRef);
        if (!serviceSnap.exists()) {
          throw new ValidationError('Service not found');
        }
        const service = { id: serviceSnap.id, ...serviceSnap.data() } as ClientService;

        const clientRef = this.fs.doc(this.fs.db, 'clients', service.clientId);
        const clientSnap = await tx.get(clientRef);
        const targetClient = clientSnap.exists()
          ? ({ id: clientSnap.id, ...clientSnap.data() } as Client)
          : null;

        let settingsRef: any = null;
        let settingsSnap: any = null;
        if (amount > 0) {
          settingsRef = this.fs.doc(this.fs.db, 'companySettings', 'default');
          settingsSnap = await tx.get(settingsRef);
        }

        const nextDate =
          params.newRenewalDate ||
          computeNextRenewalDate(service.nextRenewalDate || todayStr, service.billingFrequency);

        // Writes: service renewal + optional settings counter + renewal invoice + payment
        tx.update(serviceRef, {
          nextRenewalDate: nextDate,
          dismissedRenewalDate: '',
          status: 'active',
          updatedAt: now,
        });

        let createdInvoice: Invoice | undefined;
        let createdPayment: Payment | undefined;

        if (amount > 0) {
          const settingsData = settingsSnap?.exists()
            ? (settingsSnap.data() as Partial<CompanySettings>)
            : {};
          const rawNext = settingsData.nextInvoiceNumber;
          const nextNum =
            typeof rawNext === 'number' && Number.isFinite(rawNext) && rawNext > 0
              ? Math.floor(rawNext)
              : INITIAL_DEMO_SETTINGS.nextInvoiceNumber || 1001;
          const invNumber = `WT-REN-${nextNum}`;

          if (settingsSnap?.exists()) {
            tx.update(settingsRef, {
              nextInvoiceNumber: nextNum + 1,
              updatedAt: now,
            });
          } else {
            tx.set(
              settingsRef,
              cleanFirestoreData({
                ...INITIAL_DEMO_SETTINGS,
                nextInvoiceNumber: nextNum + 1,
                updatedAt: now,
              }),
              { merge: true }
            );
          }

          const clientName = targetClient?.companyName || service.clientName;
          createdInvoice = {
            id: invId,
            invoiceNumber: invNumber,
            clientId: service.clientId,
            clientName,
            clientEmail: targetClient?.email || undefined,
            clientAddress: targetClient?.billingAddress || undefined,
            serviceId: service.id,
            serviceIds: [service.id],
            serviceRenewed: true,
            renewedServiceSnapshots: [
              {
                serviceId: service.id,
                previousRenewalDate: service.nextRenewalDate || '',
                newRenewalDate: nextDate,
              },
            ],
            issueDate: todayStr,
            dueDate: todayStr,
            items: [
              {
                id: `item_${Date.now()}`,
                serviceId: service.id,
                description: `Renewal: ${service.serviceName} (${service.billingFrequency || 'recurring'})`,
                quantity: service.quantity || 1,
                unitPrice: amount,
                total: amount,
              },
            ],
            subtotal: amount,
            discount: 0,
            total: amount,
            amountPaid: amount,
            balanceDue: 0,
            status: 'paid',
            notes: params.notes || `Service renewal payment received for ${service.serviceName}`,
            createdAt: now,
            updatedAt: now,
          };

          createdPayment = {
            id: payId,
            invoiceId: invId,
            invoiceNumber: invNumber,
            clientId: service.clientId,
            clientName,
            amount,
            paymentDate: todayStr,
            paymentMethod: 'bank_transfer',
            type: 'payment',
            notes: `Automatic renewal receipt for ${service.serviceName}`,
            createdAt: now,
          };

          tx.set(this.fs.doc(this.fs.db, 'invoices', invId), cleanFirestoreData(createdInvoice));
          tx.set(this.fs.doc(this.fs.db, 'payments', payId), cleanFirestoreData(createdPayment));
        }

        return {
          service,
          nextRenewalDate: nextDate,
          renewalHistoryId: `ren_${Date.now()}`,
          invoice: createdInvoice,
          payment: createdPayment,
        };
      });

      await this.logActivity({
        clientId: result.service.clientId,
        clientName: result.service.clientName,
        actionType: 'service_renewed',
        description: `Service "${result.service.serviceName}" renewed to ${result.nextRenewalDate} (₹${amount})${params.notes ? ` - ${params.notes}` : ''}.`,
      });

      return {
        nextRenewalDate: result.nextRenewalDate,
        renewalHistoryId: result.renewalHistoryId,
        invoice: result.invoice,
        payment: result.payment,
      };
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      handleFirestoreError(error, OperationType.WRITE, `clientServices/${params.serviceId}`);
    }
  }

  async recordPaymentWithRenewal(
    payment: Omit<Payment, 'id' | 'createdAt'>,
    options?: { targetServiceId?: string }
  ): Promise<RecordedPaymentResult> {
    const id = `pay_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();
    const todayStr = getTodayKolkata();
    const normalizedAmount = round2(payment.amount);
    if (!Number.isFinite(normalizedAmount) || normalizedAmount <= 0) {
      throw new ValidationError('Payment amount must be greater than zero.');
    }

    const newPayment: Payment = {
      ...payment,
      amount: normalizedAmount,
      id,
      createdAt: now,
    };

    try {
      // Pre-discover candidate service IDs for this client before starting the transaction
      const candidateServiceIds = new Set<string>();
      if (payment.type !== 'refund' && payment.invoiceId) {
        if (options?.targetServiceId && options.targetServiceId !== '__none__') {
          candidateServiceIds.add(options.targetServiceId);
        }
        const servicesSnap = await this.fs.getDocs(this.fs.collection(this.fs.db, 'clientServices'));
        servicesSnap.docs.forEach((d) => {
          const s = d.data() as ClientService;
          if (!payment.clientId || s.clientId === payment.clientId) {
            candidateServiceIds.add(d.id);
          }
        });
      }

      const { renewedServices } = await this.fs.runTransaction(this.fs.db, async (tx) => {
        const invRef = this.fs.doc(this.fs.db, 'invoices', payment.invoiceId);
        const invSnap = await tx.get(invRef);
        if (!invSnap.exists()) {
          throw new ValidationError('Invoice not found');
        }
        const inv = { id: invSnap.id, ...invSnap.data() } as Invoice;

        const { newPaid, newBal, newStatus } = this.validateAndComputePaymentUpdate(
          inv,
          normalizedAmount,
          payment.type
        );

        // Read all candidate client services inside the transaction before any writes
        const freshClientServices: ClientService[] = [];
        const isNowFullyPaid = newStatus === 'paid' || newBal <= 0;
        if (payment.type !== 'refund' && isNowFullyPaid && !inv.serviceRenewed) {
          if (inv.serviceId) candidateServiceIds.add(inv.serviceId);
          (inv.serviceIds || []).forEach((sid) => sid && candidateServiceIds.add(sid));
          (inv.items || []).forEach((item) => item.serviceId && candidateServiceIds.add(item.serviceId));

          for (const srvId of candidateServiceIds) {
            const srvSnap = await tx.get(this.fs.doc(this.fs.db, 'clientServices', srvId));
            if (srvSnap.exists()) {
              const srv = { id: srvSnap.id, ...srvSnap.data() } as ClientService;
              if (srv.clientId === inv.clientId) {
                freshClientServices.push(srv);
              }
            }
          }
        }

        const renewed: RenewedServiceSummary[] = [];
        const serviceUpdates: Array<{ ref: any; nextDate: string }> = [];

        if (payment.type !== 'refund' && isNowFullyPaid && !inv.serviceRenewed && freshClientServices.length > 0) {
          const matchedServices = matchServicesForInvoice(
            inv,
            freshClientServices,
            options?.targetServiceId
          );

          for (const srv of matchedServices) {
            const nextDate = this.computeSteppedRenewalDate(srv, inv.dueDate || todayStr, todayStr);
            if (nextDate) {
              serviceUpdates.push({
                ref: this.fs.doc(this.fs.db, 'clientServices', srv.id),
                nextDate,
              });
              renewed.push({
                serviceId: srv.id,
                serviceName: srv.serviceName,
                previousRenewalDate: srv.nextRenewalDate,
                nextRenewalDate: nextDate,
              });
            }
          }
        }

        // Perform all writes atomically
        tx.set(this.fs.doc(this.fs.db, 'payments', id), cleanFirestoreData(newPayment));

        for (const update of serviceUpdates) {
          tx.update(update.ref, {
            nextRenewalDate: update.nextDate,
            dismissedRenewalDate: '',
            status: 'active',
            updatedAt: now,
          });
        }

        const invUpdates: Record<string, any> = {
          amountPaid: newPaid,
          balanceDue: newBal,
          status: newStatus,
          updatedAt: now,
        };
        if (renewed.length > 0) {
          invUpdates.serviceRenewed = true;
          invUpdates.serviceId = renewed[0].serviceId;
          invUpdates.serviceIds = renewed.map((r) => r.serviceId);
          invUpdates.renewedServiceSnapshots = renewed.map((r) => ({
            serviceId: r.serviceId,
            previousRenewalDate: r.previousRenewalDate || '',
            newRenewalDate: r.nextRenewalDate,
          }));
        }
        tx.update(invRef, cleanFirestoreData(invUpdates));

        return { renewedServices: renewed };
      });

      const stagePrefix = payment.installmentLabel
        ? `${payment.installmentLabel}`
        : payment.type === 'refund'
        ? 'Refund'
        : 'Payment';
      await this.logActivity({
        clientId: payment.clientId,
        clientName: payment.clientName,
        actionType: payment.type === 'refund' ? 'refund_recorded' : 'payment_recorded',
        description: `${stagePrefix} of ₹${normalizedAmount.toLocaleString('en-IN')} recorded for Invoice ${payment.invoiceNumber}.`,
      });

      return renewedServices.length > 0
        ? { ...newPayment, renewedServices }
        : newPayment;
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      handleFirestoreError(error, OperationType.WRITE, `payments/${id}`);
    }
  }

  async advanceServicesForPaidInvoiceAtomic(
    invoiceId: string,
    options?: { targetServiceId?: string; paidAmount?: number }
  ): Promise<RenewedServiceSummary[]> {
    const now = new Date().toISOString();
    const todayStr = getTodayKolkata();

    try {
      const candidateServiceIds = new Set<string>();
      if (options?.targetServiceId && options.targetServiceId !== '__none__') {
        candidateServiceIds.add(options.targetServiceId);
      }
      const servicesSnap = await this.fs.getDocs(this.fs.collection(this.fs.db, 'clientServices'));
      servicesSnap.docs.forEach((d) => candidateServiceIds.add(d.id));

      return await this.fs.runTransaction(this.fs.db, async (tx) => {
        const invRef = this.fs.doc(this.fs.db, 'invoices', invoiceId);
        const invSnap = await tx.get(invRef);
        if (!invSnap.exists()) return [];

        const inv = { id: invSnap.id, ...invSnap.data() } as Invoice;
        const isFullyPaid = inv.status === 'paid' || (inv.balanceDue ?? 0) <= 0;
        if (!isFullyPaid || inv.serviceRenewed) {
          return [];
        }

        const freshClientServices: ClientService[] = [];
        for (const srvId of candidateServiceIds) {
          const srvSnap = await tx.get(this.fs.doc(this.fs.db, 'clientServices', srvId));
          if (srvSnap.exists()) {
            const srv = { id: srvSnap.id, ...srvSnap.data() } as ClientService;
            if (srv.clientId === inv.clientId) {
              freshClientServices.push(srv);
            }
          }
        }

        const matchedServices = matchServicesForInvoice(
          inv,
          freshClientServices,
          options?.targetServiceId
        );

        const renewedServices: RenewedServiceSummary[] = [];
        const serviceUpdates: Array<{ ref: any; nextDate: string }> = [];

        for (const srv of matchedServices) {
          const nextDate = this.computeSteppedRenewalDate(srv, inv.dueDate || todayStr, todayStr);
          if (nextDate) {
            serviceUpdates.push({
              ref: this.fs.doc(this.fs.db, 'clientServices', srv.id),
              nextDate,
            });
            renewedServices.push({
              serviceId: srv.id,
              serviceName: srv.serviceName,
              previousRenewalDate: srv.nextRenewalDate,
              nextRenewalDate: nextDate,
            });
          }
        }

        for (const update of serviceUpdates) {
          tx.update(update.ref, {
            nextRenewalDate: update.nextDate,
            dismissedRenewalDate: '',
            status: 'active',
            updatedAt: now,
          });
        }

        if (renewedServices.length > 0) {
          tx.update(
            invRef,
            cleanFirestoreData({
              serviceRenewed: true,
              serviceId: renewedServices[0].serviceId,
              serviceIds: renewedServices.map((r) => r.serviceId),
              renewedServiceSnapshots: renewedServices.map((r) => ({
                serviceId: r.serviceId,
                previousRenewalDate: r.previousRenewalDate || '',
                newRenewalDate: r.nextRenewalDate,
              })),
              updatedAt: now,
            })
          );
        }

        return renewedServices;
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `invoices/${invoiceId}`);
    }
  }

  async changeInvoiceStatusAtomic(
    invoice: Invoice,
    newStatus: Invoice['status']
  ): Promise<InvoiceStatusChangeResult> {
    const now = new Date().toISOString();
    const todayStr = getTodayKolkata();

    try {
      if (newStatus === 'paid') {
        const candidateServiceIds = new Set<string>();
        const servicesSnap = await this.fs.getDocs(this.fs.collection(this.fs.db, 'clientServices'));
        servicesSnap.docs.forEach((d) => {
          const s = d.data() as ClientService;
          if (s.clientId === invoice.clientId) {
            candidateServiceIds.add(d.id);
          }
        });

        const payId = `pay_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

        const txRes = await this.fs.runTransaction(this.fs.db, async (tx) => {
          const invRef = this.fs.doc(this.fs.db, 'invoices', invoice.id);
          const invSnap = await tx.get(invRef);
          if (!invSnap.exists()) {
            throw new ValidationError('Invoice not found');
          }
          const freshInv = { id: invSnap.id, ...invSnap.data() } as Invoice;
          const prevStatus = freshInv.status;
          const remaining = Math.max(0, round2((freshInv.total || 0) - (freshInv.amountPaid || 0)));

          const freshClientServices: ClientService[] = [];
          if (!freshInv.serviceRenewed) {
            if (freshInv.serviceId) candidateServiceIds.add(freshInv.serviceId);
            (freshInv.serviceIds || []).forEach((sid) => sid && candidateServiceIds.add(sid));
            (freshInv.items || []).forEach((item) => item.serviceId && candidateServiceIds.add(item.serviceId));

            for (const srvId of candidateServiceIds) {
              const srvSnap = await tx.get(this.fs.doc(this.fs.db, 'clientServices', srvId));
              if (srvSnap.exists()) {
                const srv = { id: srvSnap.id, ...srvSnap.data() } as ClientService;
                if (srv.clientId === freshInv.clientId) {
                  freshClientServices.push(srv);
                }
              }
            }
          }

          const renewedServices: RenewedServiceSummary[] = [];
          const serviceUpdates: Array<{ ref: any; nextDate: string }> = [];

          if (!freshInv.serviceRenewed && freshClientServices.length > 0) {
            const matchedServices = matchServicesForInvoice(freshInv, freshClientServices);
            for (const srv of matchedServices) {
              const nextDate = this.computeSteppedRenewalDate(srv, freshInv.dueDate || todayStr, todayStr);
              if (nextDate) {
                serviceUpdates.push({
                  ref: this.fs.doc(this.fs.db, 'clientServices', srv.id),
                  nextDate,
                });
                renewedServices.push({
                  serviceId: srv.id,
                  serviceName: srv.serviceName,
                  previousRenewalDate: srv.nextRenewalDate,
                  nextRenewalDate: nextDate,
                });
              }
            }
          }

          // Writes
          if (remaining > 0) {
            const newPayment: Payment = {
              id: payId,
              invoiceId: freshInv.id,
              invoiceNumber: freshInv.invoiceNumber,
              clientId: freshInv.clientId,
              clientName: freshInv.clientName,
              amount: remaining,
              paymentDate: todayStr,
              paymentMethod: 'bank_transfer',
              installmentLabel: (freshInv.amountPaid || 0) > 0 ? 'Final Payment' : 'Full Payment',
              notes: `Marked as paid from invoice status (${prevStatus} → paid)`,
              type: 'payment',
              createdAt: now,
            };
            tx.set(this.fs.doc(this.fs.db, 'payments', payId), cleanFirestoreData(newPayment));
          }

          for (const update of serviceUpdates) {
            tx.update(update.ref, {
              nextRenewalDate: update.nextDate,
              dismissedRenewalDate: '',
              status: 'active',
              updatedAt: now,
            });
          }

          const invUpdates: Record<string, any> = {
            status: 'paid',
            amountPaid: round2(freshInv.total || 0),
            balanceDue: 0,
            updatedAt: now,
          };
          if (renewedServices.length > 0) {
            invUpdates.serviceRenewed = true;
            invUpdates.serviceId = renewedServices[0].serviceId;
            invUpdates.serviceIds = renewedServices.map((r) => r.serviceId);
            invUpdates.renewedServiceSnapshots = renewedServices.map((r) => ({
              serviceId: r.serviceId,
              previousRenewalDate: r.previousRenewalDate || '',
              newRenewalDate: r.nextRenewalDate,
            }));
          }
          tx.update(invRef, cleanFirestoreData(invUpdates));

          return {
            newStatus: 'paid' as Invoice['status'],
            addedRevenue: remaining,
            revertedRevenue: 0,
            renewedServices,
          };
        });

        return txRes;
      }

      // Non-paid target status: discover linked payments before entering transaction
      const paymentsSnap = await this.fs.getDocs(this.fs.collection(this.fs.db, 'payments'));
      const candidatePaymentIds: string[] = [];
      paymentsSnap.forEach((pDoc) => {
        const pData = pDoc.data() as Payment;
        if (
          pData.invoiceId === invoice.id ||
          (invoice.invoiceNumber && pData.invoiceNumber === invoice.invoiceNumber)
        ) {
          candidatePaymentIds.push(pDoc.id);
        }
      });

      const txRes = await this.fs.runTransaction(this.fs.db, async (tx) => {
        const invRef = this.fs.doc(this.fs.db, 'invoices', invoice.id);
        const invSnap = await tx.get(invRef);
        if (!invSnap.exists()) {
          throw new ValidationError('Invoice not found');
        }
        const freshInv = { id: invSnap.id, ...invSnap.data() } as Invoice;
        const prevStatus = freshInv.status;
        const needsReversion =
          prevStatus === 'paid' ||
          prevStatus === 'partially_paid' ||
          (freshInv.amountPaid || 0) > 0;

        if (!needsReversion) {
          tx.update(invRef, {
            status: newStatus,
            balanceDue:
              newStatus === 'cancelled'
                ? 0
                : Math.max(0, round2((freshInv.total || 0) - (freshInv.amountPaid || 0))),
            updatedAt: now,
          });
          return {
            prevStatus,
            result: {
              newStatus,
              addedRevenue: 0,
              revertedRevenue: 0,
              renewedServices: [] as RenewedServiceSummary[],
            },
          };
        }

        // Read all candidate linked payments inside transaction
        const paymentRefsToDelete: any[] = [];
        let revertedRevenue = 0;
        for (const pId of candidatePaymentIds) {
          const pRef = this.fs.doc(this.fs.db, 'payments', pId);
          const pSnap = await tx.get(pRef);
          if (pSnap.exists()) {
            const pData = pSnap.data() as Payment;
            if (
              pData.invoiceId === freshInv.id ||
              (freshInv.invoiceNumber && pData.invoiceNumber === freshInv.invoiceNumber)
            ) {
              revertedRevenue += pData.type === 'refund' ? -(Number(pData.amount) || 0) : Number(pData.amount) || 0;
              paymentRefsToDelete.push(pRef);
            }
          }
        }
        if (paymentRefsToDelete.length === 0) {
          revertedRevenue = freshInv.amountPaid || 0;
        }

        // Read any renewed services referenced in snapshots before writing
        const serviceRollbacks: Array<{ ref: any; previousRenewalDate: string }> = [];
        for (const snap of freshInv.renewedServiceSnapshots || []) {
          if (!snap.serviceId || !snap.previousRenewalDate) continue;
          const srvRef = this.fs.doc(this.fs.db, 'clientServices', snap.serviceId);
          const srvSnap = await tx.get(srvRef);
          if (srvSnap.exists()) {
            const srv = srvSnap.data() as ClientService;
            if (srv.nextRenewalDate === snap.newRenewalDate) {
              serviceRollbacks.push({
                ref: srvRef,
                previousRenewalDate: snap.previousRenewalDate,
              });
            }
          }
        }

        // Execute all writes atomically
        for (const pRef of paymentRefsToDelete) {
          tx.delete(pRef);
        }
        for (const rb of serviceRollbacks) {
          tx.update(rb.ref, {
            nextRenewalDate: rb.previousRenewalDate,
            updatedAt: now,
          });
        }
        tx.update(invRef, {
          status: newStatus,
          amountPaid: 0,
          balanceDue: newStatus === 'cancelled' ? 0 : freshInv.total || 0,
          serviceRenewed: false,
          renewedServiceSnapshots: [],
          updatedAt: now,
        });

        return {
          prevStatus,
          result: {
            newStatus,
            addedRevenue: 0,
            revertedRevenue: Math.max(0, round2(revertedRevenue)),
            renewedServices: [] as RenewedServiceSummary[],
          },
        };
      });

      if (txRes.result.revertedRevenue > 0) {
        await this.logActivity({
          clientId: invoice.clientId,
          clientName: invoice.clientName,
          actionType: 'invoice_updated',
          description: `Invoice ${invoice.invoiceNumber} status reverted (${txRes.prevStatus} → ${newStatus}); ₹${txRes.result.revertedRevenue.toLocaleString('en-IN')} deducted from revenue & profit.`,
        });
      }

      return txRes.result;
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      handleFirestoreError(error, OperationType.WRITE, `invoices/${invoice.id}`);
    }
  }

  async deletePaymentAndRecalculateInvoiceAtomic(
    paymentId: string,
    invoiceId: string
  ): Promise<DeletePaymentRecalculateResult> {
    const now = new Date().toISOString();
    const todayStr = getTodayKolkata();

    try {
      // Discover candidate payments for this invoice before entering transaction
      const preInvSnap = await this.fs.getDoc(this.fs.doc(this.fs.db, 'invoices', invoiceId));
      const preInv = preInvSnap.exists() ? (preInvSnap.data() as Invoice) : null;
      const paymentsSnap = await this.fs.getDocs(this.fs.collection(this.fs.db, 'payments'));
      const candidatePaymentIds = new Set<string>([paymentId]);
      paymentsSnap.forEach((pDoc) => {
        const pData = pDoc.data() as Payment;
        if (
          pData.invoiceId === invoiceId ||
          (preInv?.invoiceNumber && pData.invoiceNumber === preInv.invoiceNumber)
        ) {
          candidatePaymentIds.add(pDoc.id);
        }
      });

      const txOutcome = await this.fs.runTransaction(this.fs.db, async (tx) => {
        const invRef = this.fs.doc(this.fs.db, 'invoices', invoiceId);
        const invSnap = await tx.get(invRef);
        const targetPayRef = this.fs.doc(this.fs.db, 'payments', paymentId);
        const targetPaySnap = await tx.get(targetPayRef);

        const targetPayment = targetPaySnap.exists()
          ? ({ id: targetPaySnap.id, ...targetPaySnap.data() } as Payment)
          : undefined;
        const removedAmount = targetPayment ? Number(targetPayment.amount) || 0 : 0;

        if (!invSnap.exists()) {
          if (targetPaySnap.exists()) {
            tx.delete(targetPayRef);
          }
          return {
            invoice: null as Invoice | null,
            targetPayment,
            result: {
              amountPaid: 0,
              balanceDue: 0,
              status: 'due' as Invoice['status'],
              removedAmount,
            },
          };
        }

        const inv = { id: invSnap.id, ...invSnap.data() } as Invoice;

        // Read all other candidate payments inside transaction for fresh recalculation
        const remainingPayments: Payment[] = [];
        for (const pId of candidatePaymentIds) {
          if (pId === paymentId) continue;
          const pSnap = await tx.get(this.fs.doc(this.fs.db, 'payments', pId));
          if (pSnap.exists()) {
            const pData = { id: pSnap.id, ...pSnap.data() } as Payment;
            if (
              pData.invoiceId === inv.id ||
              (inv.invoiceNumber && pData.invoiceNumber === inv.invoiceNumber)
            ) {
              remainingPayments.push(pData);
            }
          }
        }

        const invTotal = round2(inv.total || 0);
        const rawPaid = remainingPayments.reduce(
          (sum, p) => sum + (p.type === 'refund' ? -(Number(p.amount) || 0) : Number(p.amount) || 0),
          0
        );
        const amountPaid = Math.min(invTotal, Math.max(0, round2(rawPaid)));
        const rawBalance = round2(invTotal - amountPaid);
        const balanceDue = inv.status === 'cancelled' ? 0 : rawBalance <= 0.01 ? 0 : rawBalance;

        let nextStatus: Invoice['status'] = inv.status;
        if (inv.status !== 'cancelled') {
          if (balanceDue === 0 && invTotal > 0) {
            nextStatus = 'paid';
          } else if (amountPaid > 0) {
            nextStatus = 'partially_paid';
          } else {
            nextStatus = inv.dueDate && inv.dueDate < todayStr ? 'overdue' : 'due';
          }
        }

        // Read renewed services inside transaction if rollback is needed
        const serviceRollbacks: Array<{ ref: any; previousRenewalDate: string }> = [];
        const shouldRevertRenewals =
          nextStatus !== 'paid' &&
          Array.isArray(inv.renewedServiceSnapshots) &&
          inv.renewedServiceSnapshots.length > 0;

        if (shouldRevertRenewals) {
          for (const snap of inv.renewedServiceSnapshots!) {
            if (!snap.serviceId || !snap.previousRenewalDate) continue;
            const srvRef = this.fs.doc(this.fs.db, 'clientServices', snap.serviceId);
            const srvSnap = await tx.get(srvRef);
            if (srvSnap.exists()) {
              const srv = srvSnap.data() as ClientService;
              if (srv.nextRenewalDate === snap.newRenewalDate) {
                serviceRollbacks.push({
                  ref: srvRef,
                  previousRenewalDate: snap.previousRenewalDate,
                });
              }
            }
          }
        }

        // Execute all writes atomically
        if (targetPaySnap.exists()) {
          tx.delete(targetPayRef);
        }
        for (const rb of serviceRollbacks) {
          tx.update(rb.ref, {
            nextRenewalDate: rb.previousRenewalDate,
            updatedAt: now,
          });
        }

        const invUpdates: Record<string, any> = {
          amountPaid,
          balanceDue,
          status: nextStatus,
          updatedAt: now,
        };
        if (shouldRevertRenewals) {
          invUpdates.serviceRenewed = false;
          invUpdates.renewedServiceSnapshots = [];
        }
        tx.update(invRef, cleanFirestoreData(invUpdates));

        return {
          invoice: inv,
          targetPayment,
          result: {
            amountPaid,
            balanceDue,
            status: nextStatus,
            removedAmount,
          },
        };
      });

      if (txOutcome.invoice) {
        const label = txOutcome.targetPayment?.installmentLabel || 'Payment';
        await this.logActivity({
          clientId: txOutcome.invoice.clientId,
          clientName: txOutcome.invoice.clientName,
          actionType: 'invoice_updated',
          description: `Removed ${label} (₹${txOutcome.result.removedAmount.toLocaleString('en-IN')}) from Invoice ${txOutcome.invoice.invoiceNumber}. New balance due: ₹${txOutcome.result.balanceDue.toLocaleString('en-IN')}.`,
        });
      }

      return txOutcome.result;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `payments/${paymentId}`);
    }
  }

  async upsertBatchDocuments(
    operations: BatchUpsertOperation[],
    chunkSize: number = 400
  ): Promise<BatchUpsertResult> {
    const effectiveChunkSize = Math.min(400, Math.max(1, Math.floor(chunkSize)));
    const succeeded: Array<{ collection: string; id: string }> = [];
    const failed: BatchUpsertFailure[] = [];

    for (let i = 0; i < operations.length; i += effectiveChunkSize) {
      const chunk = operations.slice(i, i + effectiveChunkSize);
      const batch = this.fs.writeBatch(this.fs.db);

      for (const op of chunk) {
        const ref = this.fs.doc(this.fs.db, op.collection, op.id);
        batch.set(ref, cleanFirestoreData(op.data), { merge: true });
      }

      try {
        await batch.commit();
        for (const op of chunk) {
          succeeded.push({ collection: op.collection, id: op.id });
        }
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : String(err);
        for (const op of chunk) {
          failed.push({
            collection: op.collection,
            id: op.id,
            error: errorMessage,
          });
        }
      }
    }

    return { succeeded, failed };
  }
}
