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
import { db, handleFirestoreError, OperationType, auth } from '../firebase';
import { ICRMRepository, CRMDataMode } from '../types/repository';
import {
  Client,
  ClientService,
  Invoice,
  Payment,
  Expense,
  Prospect,
  ProspectActivity,
  Proposal,
  MasterProposalTemplate,
  ServiceCategory,
  ActivityLog,
  CompanySettings,
  MessageTemplate,
  SecurityAuditLog,
  CRMResource,
} from '../types';
import { INITIAL_DEMO_SETTINGS, INITIAL_DEMO_CATEGORIES } from './demoAdapter';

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

  async isReady(): Promise<boolean> {
    try {
      return !!db;
    } catch {
      return false;
    }
  }

  // ================= CLIENTS =================
  async getClients(): Promise<Client[]> {
    try {
      const q = query(collection(db, 'clients'), orderBy('createdAt', 'desc'));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Client));
    } catch (error) {
      console.warn('Firestore getClients note:', error);
      return [];
    }
  }

  async getClientById(id: string): Promise<Client | null> {
    try {
      const snap = await getDoc(doc(db, 'clients', id));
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
      await setDoc(doc(db, 'clients', id), cleanFirestoreData(newClient));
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
      await updateDoc(doc(db, 'clients', id), data);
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
      await deleteDoc(doc(db, 'clients', id));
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
      const q = query(collection(db, 'clientServices'), orderBy('createdAt', 'desc'));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ClientService));
    } catch (error) {
      console.warn('Firestore getClientServices note:', error);
      return [];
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
      await setDoc(doc(db, 'clientServices', id), cleanFirestoreData(newService));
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
      await updateDoc(doc(db, 'clientServices', id), data);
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
      const ref = doc(db, 'clientServices', serviceId);
      const snap = await getDoc(ref);
      if (!snap.exists()) throw new Error('Service not found');
      const s = snap.data() as ClientService;
      await updateDoc(ref, {
        nextRenewalDate: newRenewalDate,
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
      await deleteDoc(doc(db, 'clientServices', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `clientServices/${id}`);
    }
  }

  // ================= INVOICES =================
  async getInvoices(): Promise<Invoice[]> {
    try {
      const q = query(collection(db, 'invoices'), orderBy('createdAt', 'desc'));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Invoice));
    } catch (error) {
      console.warn('Firestore getInvoices note:', error);
      return [];
    }
  }

  async getInvoiceById(id: string): Promise<Invoice | null> {
    try {
      const snap = await getDoc(doc(db, 'invoices', id));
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
    const invoiceNumber = invoice.invoiceNumber || `WT-2026-27-${Math.floor(1000 + Math.random() * 9000)}`;
    const amountPaid = invoice.amountPaid ?? 0;
    const balanceDue = invoice.balanceDue ?? Math.max(0, invoice.total - amountPaid);
    const newInvoice: Invoice = {
      ...invoice,
      invoiceNumber,
      amountPaid,
      balanceDue,
      id,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await setDoc(doc(db, 'invoices', id), cleanFirestoreData(newInvoice));
      await this.logActivity({
        clientId: newInvoice.clientId,
        clientName: newInvoice.clientName,
        actionType: 'invoice_created',
        description: `Invoice ${newInvoice.invoiceNumber} created for ₹${newInvoice.total}.`,
      });
      return newInvoice;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `invoices/${id}`);
    }
  }

  async updateInvoice(id: string, updates: Partial<Invoice>): Promise<void> {
    try {
      const data = cleanFirestoreData({ ...updates, updatedAt: new Date().toISOString() });
      await updateDoc(doc(db, 'invoices', id), data);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `invoices/${id}`);
    }
  }

  async deleteInvoice(id: string, invoiceNumber?: string): Promise<void> {
    try {
      const invRef = doc(db, 'invoices', id);
      const invSnap = await getDoc(invRef);
      const invData = invSnap.exists() ? invSnap.data() : null;
      const targetInvoiceNumber = invoiceNumber || invData?.invoiceNumber;

      await deleteDoc(invRef);

      // Clean up any payments linked to this deleted invoice
      const paymentsQuery = query(collection(db, 'payments'));
      const paymentsSnap = await getDocs(paymentsQuery);
      const batch = writeBatch(db);
      let batchCount = 0;
      paymentsSnap.forEach(pDoc => {
        const pData = pDoc.data();
        if (pData.invoiceId === id || (targetInvoiceNumber && pData.invoiceNumber === targetInvoiceNumber)) {
          batch.delete(pDoc.ref);
          batchCount++;
        }
      });
      if (batchCount > 0) {
        await batch.commit();
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `invoices/${id}`);
    }
  }

  // ================= PAYMENTS =================
  async getPayments(): Promise<Payment[]> {
    try {
      const q = query(collection(db, 'payments'), orderBy('createdAt', 'desc'));
      const snapshot = await getDocs(q);
      const paymentsList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Payment));

      // Reconcile with existing invoices
      const invSnap = await getDocs(collection(db, 'invoices'));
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
      console.warn('Firestore getPayments note:', error);
      return [];
    }
  }

  async recordPayment(payment: Omit<Payment, 'id' | 'createdAt'>): Promise<Payment> {
    const id = `pay_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();
    const newPayment: Payment = {
      ...payment,
      id,
      createdAt: now,
    };
    try {
      await runTransaction(db, async (tx) => {
        const invRef = doc(db, 'invoices', payment.invoiceId);
        const invSnap = await tx.get(invRef);
        if (!invSnap.exists()) throw new Error('Invoice not found');
        const inv = invSnap.data() as Invoice;
        const currentPaid = inv.amountPaid || 0;
        // If invoice was already created with status paid for this exact amount, avoid doubling
        const newPaid = (currentPaid >= inv.total && currentPaid === payment.amount)
          ? payment.amount
          : Math.min(inv.total, currentPaid + payment.amount);
        const newBal = Math.max(0, inv.total - newPaid);
        const newStatus = newBal === 0 ? 'paid' : 'partially_paid';

        tx.set(doc(db, 'payments', id), cleanFirestoreData(newPayment));
        tx.update(invRef, {
          amountPaid: newPaid,
          balanceDue: newBal,
          status: newStatus,
          updatedAt: now,
        });
      });

      await this.logActivity({
        clientId: payment.clientId,
        clientName: payment.clientName,
        actionType: 'payment_recorded',
        description: `Payment of ₹${payment.amount} recorded for Invoice ${payment.invoiceNumber}.`,
      });
      return newPayment;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `payments/${id}`);
    }
  }

  async deletePayment(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'payments', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `payments/${id}`);
    }
  }

  // ================= EXPENSES =================
  async getExpenses(): Promise<Expense[]> {
    try {
      const q = query(collection(db, 'expenses'), orderBy('createdAt', 'desc'));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Expense));
    } catch (error) {
      console.warn('Firestore getExpenses note:', error);
      return [];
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
      await setDoc(doc(db, 'expenses', id), cleanFirestoreData(newExpense));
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
      await updateDoc(doc(db, 'expenses', id), data);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `expenses/${id}`);
    }
  }

  async deleteExpense(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'expenses', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `expenses/${id}`);
    }
  }

  // ================= PROSPECTS =================
  async getProspects(): Promise<Prospect[]> {
    try {
      const q = query(collection(db, 'prospects'), orderBy('createdAt', 'desc'));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Prospect));
    } catch (error) {
      console.warn('Firestore getProspects note:', error);
      return [];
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

  // ================= PROPOSALS =================
  async getProposals(): Promise<Proposal[]> {
    try {
      const q = query(collection(db, 'proposals'), orderBy('createdAt', 'desc'));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Proposal));
    } catch (error) {
      console.warn('Firestore getProposals note:', error);
      return [];
    }
  }

  async getProposalById(id: string): Promise<Proposal | null> {
    try {
      const snap = await getDoc(doc(db, 'proposals', id));
      if (!snap.exists()) return null;
      return { id: snap.id, ...snap.data() } as Proposal;
    } catch (error) {
      console.warn('Firestore getProposalById note:', error);
      return null;
    }
  }

  async createProposal(proposal: Omit<Proposal, 'id' | 'createdAt' | 'updatedAt'>): Promise<Proposal> {
    const id = `prop_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();
    const newProp = {
      ...(proposal as any),
      id,
      createdAt: now,
      updatedAt: now,
    } as Proposal;
    try {
      await setDoc(doc(db, 'proposals', id), cleanFirestoreData(newProp));
      return newProp;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `proposals/${id}`);
    }
  }

  async updateProposal(id: string, updates: Partial<Proposal>): Promise<void> {
    try {
      const data = cleanFirestoreData({ ...updates, updatedAt: new Date().toISOString() });
      await updateDoc(doc(db, 'proposals', id), data);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `proposals/${id}`);
    }
  }

  async deleteProposal(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'proposals', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `proposals/${id}`);
    }
  }

  async getMasterProposalTemplate(): Promise<MasterProposalTemplate | null> {
    try {
      const snap = await getDoc(doc(db, 'proposalTemplates', 'master_default'));
      if (!snap.exists()) return null;
      return { id: snap.id, ...snap.data() } as MasterProposalTemplate;
    } catch {
      return null;
    }
  }

  async saveMasterProposalTemplate(template: MasterProposalTemplate): Promise<void> {
    try {
      await setDoc(doc(db, 'proposalTemplates', 'master_default'), cleanFirestoreData(template));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'proposalTemplates/master_default');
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
      await setDoc(doc(db, 'activityLogs', id), cleanFirestoreData(newLog));
    } catch {
      // Non-blocking log
    }
  }

  // ================= COMPANY SETTINGS =================
  async getCompanySettings(): Promise<CompanySettings> {
    try {
      const snap = await getDoc(doc(db, 'companySettings', 'default'));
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
      await setDoc(doc(db, 'companySettings', 'default'), data, { merge: true });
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
}
