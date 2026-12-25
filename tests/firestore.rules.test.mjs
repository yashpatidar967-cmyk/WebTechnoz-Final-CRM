import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from '@firebase/rules-unit-testing';
import {
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  setLogLevel,
} from 'firebase/firestore';

setLogLevel('silent');

const ADMIN_EMAIL = 'yashpatidar967@gmail.com';
const PROJECT_ID = 'midyear-yew-dxjsq';
const NOW = '2026-12-09T12:00:00.000Z';
const TODAY = '2026-12-09';
const MONTH = '2026-12';

const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');

const CORE_CRM_COLLECTIONS = [
  'test',
  'users',
  'admins',
  'clients',
  'serviceCategories',
  'clientServices',
  'serviceRenewalHistory',
  'invoices',
  'payments',
  'expenses',
  'prospects',
  'prospectActivities',
  'companySettings',
  'activityLogs',
  'reminders',
  'messageTemplates',
  'securityAuditLogs',
  'crmResources',
];

const SCHEMA_VALIDATED_FIXTURES = [
  {
    name: 'tasks',
    collectionPath: 'tasks',
    docId: 'task_1',
    filterByCreatedBy: true,
    allowUpdate: true,
    createData: {
      id: 'task_1',
      title: 'Verify Firestore Rules',
      description: 'Ensure all 35 collections are locked down.',
      dueDate: TODAY,
      priority: 'High',
      status: 'Pending',
      resourceLinks: [],
      attachments: [],
      isPinned: false,
      createdBy: ADMIN_EMAIL,
      ownerUid: 'master-admin',
      createdAt: NOW,
      updatedAt: NOW,
      completedAt: null,
    },
    updateData: {
      priority: 'Medium',
      updatedAt: '2026-12-09T12:05:00.000Z',
    },
  },
  {
    name: 'taskReminders',
    collectionPath: 'taskReminders',
    docId: 'rem_1',
    filterByCreatedBy: true,
    allowUpdate: true,
    createData: {
      id: 'rem_1',
      taskId: 'task_1',
      taskTitle: 'Verify Firestore Rules',
      dueDate: TODAY,
      type: 'due_today',
      message: 'Task is due today',
      createdBy: ADMIN_EMAIL,
      ownerUid: 'master-admin',
      isRead: false,
      isDismissed: false,
      createdAt: NOW,
      updatedAt: NOW,
    },
    updateData: {
      isRead: true,
      updatedAt: '2026-12-09T12:05:00.000Z',
    },
  },
  {
    name: 'taskAttachmentBlobs',
    collectionPath: 'taskAttachmentBlobs',
    docId: 'att_1',
    filterByCreatedBy: true,
    allowUpdate: false,
    createData: {
      id: 'att_1',
      name: 'report.txt',
      mimeType: 'text/plain',
      size: 12,
      dataBase64: 'SGVsbG8gd29ybGQ=',
      createdBy: ADMIN_EMAIL,
      ownerUid: 'master-admin',
      uploadedAt: NOW,
    },
    updateData: null,
  },
  {
    name: 'clientFunnels',
    collectionPath: 'clientFunnels',
    docId: 'client_1',
    allowUpdate: true,
    createData: {
      clientId: 'client_1',
      selectedServices: [],
      appliedPackageIds: [],
      updatedAt: NOW,
    },
    updateData: {
      updatedAt: '2026-12-09T12:05:00.000Z',
    },
  },
  {
    name: 'clientFunnelPackages',
    collectionPath: 'clientFunnelPackages',
    docId: 'pkg_1',
    allowUpdate: true,
    createData: {
      id: 'pkg_1',
      name: 'Growth Package',
      items: [{ name: 'SEO', price: 15000 }],
      discountAmount: 1000,
      createdAt: NOW,
      updatedAt: NOW,
    },
    updateData: {
      discountAmount: 1500,
      updatedAt: '2026-12-09T12:05:00.000Z',
    },
  },
  {
    name: 'hrmsEmployees',
    collectionPath: 'hrmsEmployees',
    docId: 'emp_1',
    allowUpdate: true,
    createData: {
      id: 'emp_1',
      fullName: 'Aarav Sharma',
      email: 'aarav@webtechnoz.com',
      phone: '+919999999999',
      department: 'Engineering',
      designation: 'Developer',
      dateOfJoining: TODAY,
      employmentType: 'Full-time',
      employmentStatus: 'Active',
      monthlyBaseSalary: 50000,
      salaryEffectiveDate: TODAY,
      standardWorkingDays: 26,
      standardDailyHours: 8,
      overtimeEligible: true,
      overtimeMultiplier: 1.5,
      paidLeaveEntitlement: 12,
      bankDetails: { bankName: 'HDFC' },
      createdAt: NOW,
      updatedAt: NOW,
    },
    updateData: {
      monthlyBaseSalary: 55000,
      updatedAt: '2026-12-09T12:05:00.000Z',
    },
  },
  {
    name: 'hrmsAttendance',
    collectionPath: 'hrmsAttendance',
    docId: 'att_emp_1',
    allowUpdate: true,
    createData: {
      id: 'att_emp_1',
      employeeId: 'emp_1',
      date: TODAY,
      status: 'P',
      updatedAt: NOW,
    },
    updateData: {
      status: 'WFH',
      updatedAt: '2026-12-09T12:05:00.000Z',
    },
  },
  {
    name: 'hrmsLeaves',
    collectionPath: 'hrmsLeaves',
    docId: 'leave_1',
    allowUpdate: true,
    createData: {
      id: 'leave_1',
      employeeId: 'emp_1',
      leaveType: 'Paid Leave',
      startDate: TODAY,
      endDate: TODAY,
      isHalfDay: false,
      chargeableDays: 1,
      reason: 'Personal work',
      recordedAt: NOW,
    },
    updateData: {
      reason: 'Updated reason',
    },
  },
  {
    name: 'hrmsLeaveBalances',
    collectionPath: 'hrmsLeaveBalances',
    docId: 'bal_1',
    allowUpdate: true,
    createData: {
      id: 'bal_1',
      employeeId: 'emp_1',
      year: 2026,
      openingBalance: 12,
      accrued: 0,
      used: 1,
      manualAdjustment: 0,
      expired: 0,
      closingBalance: 11,
    },
    updateData: {
      used: 2,
      closingBalance: 10,
    },
  },
  {
    name: 'hrmsLeaveLedger',
    collectionPath: 'hrmsLeaveLedger',
    docId: 'ledger_1',
    allowUpdate: true,
    createData: {
      id: 'ledger_1',
      employeeId: 'emp_1',
      date: TODAY,
      type: 'debit',
      days: 1,
      description: 'Paid leave taken',
      balanceAfter: 11,
      timestamp: NOW,
    },
    updateData: {
      description: 'Updated ledger entry',
    },
  },
  {
    name: 'hrmsHolidays',
    collectionPath: 'hrmsHolidays',
    docId: 'hol_1',
    allowUpdate: true,
    createData: {
      id: 'hol_1',
      name: 'Republic Day',
      date: '2026-01-26',
      type: 'National',
      paid: true,
      recurring: true,
    },
    updateData: {
      paid: true,
      name: 'Republic Day (India)',
    },
  },
  {
    name: 'hrmsOvertime',
    collectionPath: 'hrmsOvertime',
    docId: 'ot_1',
    allowUpdate: true,
    createData: {
      id: 'ot_1',
      employeeId: 'emp_1',
      date: TODAY,
      totalHours: 2,
      multiplier: 1.5,
      reason: 'Release deployment',
      compensationType: 'pay',
      calculatedPay: 900,
      createdAt: NOW,
    },
    updateData: {
      totalHours: 3,
    },
  },
  {
    name: 'hrmsSalaryDeductions',
    collectionPath: 'hrmsSalaryDeductions',
    docId: 'ded_1',
    allowUpdate: true,
    createData: {
      id: 'ded_1',
      employeeId: 'emp_1',
      monthYear: MONTH,
      category: 'advance_salary',
      title: 'Advance recovery',
      amount: 2000,
      reason: 'Monthly installment',
      recordedAt: NOW,
    },
    updateData: {
      amount: 2500,
    },
  },
  {
    name: 'hrmsPayroll',
    collectionPath: 'hrmsPayroll',
    docId: 'pay_1',
    allowUpdate: true,
    createData: {
      id: 'pay_1',
      employeeId: 'emp_1',
      employeeName: 'Aarav Sharma',
      monthYear: MONTH,
      monthlyBaseSalary: 50000,
      netPayable: 48000,
      isSaved: true,
      createdAt: NOW,
      updatedAt: NOW,
    },
    updateData: {
      netPayable: 49000,
      updatedAt: '2026-12-09T12:05:00.000Z',
    },
  },
  {
    name: 'hrmsSalarySlips',
    collectionPath: 'hrmsSalarySlips',
    docId: 'slip_1',
    allowUpdate: true,
    createData: {
      id: 'slip_1',
      payslipNumber: 'PS-2026-12-001',
      sequenceNumber: 1,
      employeeId: 'emp_1',
      employeeName: 'Aarav Sharma',
      monthYear: MONTH,
      version: 1,
      generatedAt: NOW,
      generatedBy: ADMIN_EMAIL,
      snapshot: { netPayable: 48000 },
      status: 'Active',
    },
    updateData: {
      status: 'Superseded',
      supersededReason: 'Revision',
    },
  },
  {
    name: 'hrmsPolicies',
    collectionPath: 'hrmsPolicies',
    docId: 'default_policy',
    allowUpdate: true,
    createData: {
      id: 'default_policy',
      annualPaidLeaves: 12,
      leaveAccrualMethod: 'annual_upfront',
      monthlyAccrualRate: 1,
      maxCarryForward: 6,
      weeklyOffDays: [0],
      standardDailyHours: 8,
      standardMonthlyWorkingDays: 26,
      halfDayMultiplier: 0.5,
      holidayPayable: true,
      defaultOvertimeMultiplier: 1.5,
      defaultCurrency: 'INR',
      currencySymbol: '₹',
      timezone: 'Asia/Kolkata',
      payrollCutoffDay: 28,
      allowCompOff: true,
      updatedAt: NOW,
    },
    updateData: {
      annualPaidLeaves: 15,
      updatedAt: '2026-12-09T12:05:00.000Z',
    },
  },
];

// Build full list of all 35 collection/subcollection fixtures
const ALL_35_FIXTURES = [
  ...CORE_CRM_COLLECTIONS.map((colName) => ({
    name: colName,
    collectionPath: colName,
    docId: 'doc_1',
    allowUpdate: true,
    createData: { id: 'doc_1', label: `Sample ${colName}`, updatedAt: NOW },
    updateData: { label: `Updated ${colName}`, updatedAt: '2026-12-09T12:05:00.000Z' },
  })),
  {
    name: 'crmResources/{docId}/chunks',
    collectionPath: 'crmResources/res_1/chunks',
    docId: 'chunk_1',
    allowUpdate: true,
    createData: { id: 'chunk_1', index: 0, data: 'abc' },
    updateData: { data: 'def' },
  },
  ...SCHEMA_VALIDATED_FIXTURES,
];

assert.equal(ALL_35_FIXTURES.length, 35, 'Expected exactly 35 Firestore collections/subcollections');

let testEnv;

test.before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync(RULES_PATH, 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

test.after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

async function seedFixture(fixture) {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const adminDb = ctx.firestore();
    await setDoc(doc(adminDb, `${fixture.collectionPath}/${fixture.docId}`), fixture.createData);
  });
}

function getListQuery(db, fixture) {
  const colRef = collection(db, fixture.collectionPath);
  if (fixture.filterByCreatedBy) {
    return query(colRef, where('createdBy', '==', ADMIN_EMAIL));
  }
  return colRef;
}

test('Unauthenticated clients are denied get, list, create, update, delete on all 35 collections', async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();

  for (const fixture of ALL_35_FIXTURES) {
    await seedFixture(fixture);
    const existingRef = doc(unauthDb, `${fixture.collectionPath}/${fixture.docId}`);
    const newRef = doc(unauthDb, `${fixture.collectionPath}/${fixture.docId}_new`);
    const newData = {
      ...fixture.createData,
      ...(fixture.createData.id ? { id: `${fixture.docId}_new` } : {}),
      ...(fixture.createData.clientId ? { clientId: `${fixture.docId}_new` } : {}),
    };

    await assertFails(getDoc(existingRef));
    await assertFails(getDocs(getListQuery(unauthDb, fixture)));
    await assertFails(setDoc(newRef, newData));
    await assertFails(updateDoc(existingRef, fixture.updateData || { updatedAt: NOW }));
    await assertFails(deleteDoc(existingRef));
  }
});

test('Authenticated non-admin email (even email_verified=true) is denied on all 35 collections', async () => {
  const otherDb = testEnv
    .authenticatedContext('attacker-uid', {
      email: 'attacker@example.com',
      email_verified: true,
    })
    .firestore();

  for (const fixture of ALL_35_FIXTURES) {
    await seedFixture(fixture);
    const existingRef = doc(otherDb, `${fixture.collectionPath}/${fixture.docId}`);
    const newRef = doc(otherDb, `${fixture.collectionPath}/${fixture.docId}_other`);
    const newData = {
      ...fixture.createData,
      ...(fixture.createData.id ? { id: `${fixture.docId}_other` } : {}),
      ...(fixture.createData.clientId ? { clientId: `${fixture.docId}_other` } : {}),
    };

    await assertFails(getDoc(existingRef));
    await assertFails(getDocs(getListQuery(otherDb, fixture)));
    await assertFails(setDoc(newRef, newData));
    await assertFails(updateDoc(existingRef, fixture.updateData || { updatedAt: NOW }));
    await assertFails(deleteDoc(existingRef));
  }
});

test('Authenticated admin email with email_verified=false and no admin claim is denied on all 35 collections', async () => {
  const unverifiedAdminDb = testEnv
    .authenticatedContext('unverified-admin-uid', {
      email: ADMIN_EMAIL,
      email_verified: false,
    })
    .firestore();

  for (const fixture of ALL_35_FIXTURES) {
    await seedFixture(fixture);
    const existingRef = doc(unverifiedAdminDb, `${fixture.collectionPath}/${fixture.docId}`);
    const newRef = doc(unverifiedAdminDb, `${fixture.collectionPath}/${fixture.docId}_unv`);
    const newData = {
      ...fixture.createData,
      ...(fixture.createData.id ? { id: `${fixture.docId}_unv` } : {}),
      ...(fixture.createData.clientId ? { clientId: `${fixture.docId}_unv` } : {}),
    };

    await assertFails(getDoc(existingRef));
    await assertFails(getDocs(getListQuery(unverifiedAdminDb, fixture)));
    await assertFails(setDoc(newRef, newData));
    await assertFails(updateDoc(existingRef, fixture.updateData || { updatedAt: NOW }));
    await assertFails(deleteDoc(existingRef));
  }
});

test('Authorized admin via Google/Firebase verified email (no admin claim) has full CRUD across all 35 collections', async () => {
  await testEnv.clearFirestore();
  const verifiedAdminDb = testEnv
    .authenticatedContext('google-admin-uid', {
      email: ADMIN_EMAIL,
      email_verified: true,
    })
    .firestore();

  for (const fixture of ALL_35_FIXTURES) {
    const ref = doc(verifiedAdminDb, `${fixture.collectionPath}/${fixture.docId}`);
    await assertSucceeds(setDoc(ref, fixture.createData));
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(getDocs(getListQuery(verifiedAdminDb, fixture)));
    if (fixture.allowUpdate && fixture.updateData) {
      await assertSucceeds(updateDoc(ref, fixture.updateData));
    }
    await assertSucceeds(deleteDoc(ref));
  }
});

test('Authorized admin via Server Vault Custom Token (admin=true) has full CRUD across all 35 collections', async () => {
  await testEnv.clearFirestore();
  const customTokenAdminDb = testEnv
    .authenticatedContext('master-admin', {
      admin: true,
      email: ADMIN_EMAIL,
      email_verified: true,
    })
    .firestore();

  for (const fixture of ALL_35_FIXTURES) {
    const ref = doc(customTokenAdminDb, `${fixture.collectionPath}/${fixture.docId}`);
    await assertSucceeds(setDoc(ref, fixture.createData));
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(getDocs(getListQuery(customTokenAdminDb, fixture)));
    if (fixture.allowUpdate && fixture.updateData) {
      await assertSucceeds(updateDoc(ref, fixture.updateData));
    }
    await assertSucceeds(deleteDoc(ref));
  }
});

test('Authorized admin via Custom Token with admin=true (even if email_verified omitted) is allowed, and attacker with admin=true is denied', async () => {
  await testEnv.clearFirestore();
  const customClaimOnlyAdminDb = testEnv
    .authenticatedContext('master-admin', {
      admin: true,
      email: 'YashPatidar967@gmail.com',
    })
    .firestore();

  const attackerWithAdminClaimDb = testEnv
    .authenticatedContext('evil-admin', {
      admin: true,
      email: 'evil@example.com',
      email_verified: true,
    })
    .firestore();

  await assertSucceeds(setDoc(doc(customClaimOnlyAdminDb, 'test/connection'), { ok: true }));
  await assertSucceeds(getDoc(doc(customClaimOnlyAdminDb, 'test/connection')));
  await assertFails(getDoc(doc(attackerWithAdminClaimDb, 'test/connection')));
});

test('Schema validation remains enforced for authorized admin and global default-deny blocks unknown collections', async () => {
  await testEnv.clearFirestore();
  const adminDb = testEnv
    .authenticatedContext('master-admin', {
      admin: true,
      email: ADMIN_EMAIL,
      email_verified: true,
    })
    .firestore();

  // Invalid task payload (missing required fields)
  await assertFails(setDoc(doc(adminDb, 'tasks/bad_task'), { id: 'bad_task', title: '' }));
  // Invalid clientFunnel payload (mismatched clientId)
  await assertFails(
    setDoc(doc(adminDb, 'clientFunnels/client_1'), {
      clientId: 'wrong_id',
      selectedServices: [],
      appliedPackageIds: [],
      updatedAt: NOW,
    })
  );
  // Invalid HRMS employee payload (missing required fields)
  await assertFails(setDoc(doc(adminDb, 'hrmsEmployees/emp_bad'), { id: 'emp_bad', fullName: 'X' }));
  // Unknown collection blocked by default-deny
  await assertFails(setDoc(doc(adminDb, 'unknownCollection/doc_1'), { foo: 'bar' }));
  await assertFails(getDoc(doc(adminDb, 'unknownCollection/doc_1')));
});
