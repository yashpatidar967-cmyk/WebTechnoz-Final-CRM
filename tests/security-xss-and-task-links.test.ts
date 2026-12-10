import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import express from 'express';

import { createPayslipHTML } from '../src/modules/hrms/utils/payslipHtml';
import {
  formatEmailHtml,
  copyRichEmailSync,
  copyRichEmailToClipboard,
} from '../src/utils/textFormatter';
import { registerTaskManagerRoutes } from '../serverTaskManager';
import type { PayrollEntry, SalarySlipRecord } from '../src/modules/hrms/types';
import type { CompanySettings } from '../src/types';

function makeSamplePayroll(): {
  entry: PayrollEntry;
  slip: SalarySlipRecord;
  companySettings: CompanySettings;
} {
  const entry: PayrollEntry = {
    id: 'EMP-001_2026-04',
    employeeId: 'EMP-001',
    employeeName: 'Aarav Sharma',
    employeeDesignation: 'Senior Engineer',
    department: 'Engineering',
    monthYear: '2026-04',
    calendarDays: 30,
    scheduledWorkingDays: 22,
    presentDays: 20,
    paidLeaveDays: 2,
    unpaidLeaveDays: 0,
    absentDays: 0,
    halfDays: 0,
    publicHolidays: 2,
    weeklyOffs: 6,
    payableDays: 30,
    totalOvertimeHours: 4,
    totalDeductedHours: 0,
    monthlyBaseSalary: 60000,
    earnedBaseSalary: 60000,
    allowances: [],
    totalAllowances: 15000,
    overtimePay: 2000,
    bonuses: 3000,
    grossEarnings: 80000,
    unpaidDeduction: 0,
    halfDayDeduction: 0,
    shortHoursDeduction: 0,
    manualDeductions: [
      {
        id: 'ded_1',
        employeeId: 'EMP-001',
        monthYear: '2026-04',
        title: 'Advance Recovery',
        category: 'advance_salary',
        amount: 1500,
        reason: 'Salary advance',
        recordedAt: '2026-04-10T10:00:00.000Z',
      },
    ],
    totalManualDeductions: 1500,
    otherDeductions: [{ id: 'pf', name: 'PF', amount: 1800, type: 'provident_fund' }],
    totalDeductions: 3300,
    netPayable: 76700,
    netPayableInWords: 'Seventy Six Thousand Seven Hundred Rupees Only',
    isSaved: true,
    bankName: 'HDFC Bank',
    bankAccount: '1234567890',
    ifscCode: 'HDFC0000123',
    panNumber: 'ABCDE1234F',
    dateOfJoining: '2024-01-15',
    createdAt: '2026-04-30T10:00:00.000Z',
    updatedAt: '2026-04-30T10:00:00.000Z',
  };

  const slip: SalarySlipRecord = {
    id: 'slip_1',
    payslipNumber: 'WT-2026-04-001',
    sequenceNumber: 1,
    employeeId: 'EMP-001',
    employeeName: 'Aarav Sharma',
    monthYear: '2026-04',
    version: 1,
    status: 'Active',
    generatedAt: '2026-04-30T10:00:00.000Z',
    generatedBy: 'admin@webtechnoz.com',
    snapshot: entry,
  };

  const companySettings = {
    companyName: 'WebTechnoz Solutions',
    address: 'Plot 42, Tech Park Central, Indore',
    email: 'hr@webtechnoz.com',
    phone: '+91 98765 43210',
    gstin: '23ABCDE1234F1Z5',
  } as unknown as CompanySettings;

  return { entry, slip, companySettings };
}

test('createPayslipHTML escapes script and img onerror payloads as literal text', () => {
  const { entry, slip, companySettings } = makeSamplePayroll();

  const xssScript = '<script>alert("xss")</script>';
  const xssImg = `<img src=x onerror=alert('pwn')>`;

  companySettings.companyName = `WebTechnoz ${xssScript}`;
  companySettings.address = `Addr ${xssImg}`;
  companySettings.email = `hr@test.com${xssScript}`;
  companySettings.phone = `+91${xssImg}`;

  entry.employeeId = `EMP-${xssScript}`;
  entry.employeeName = `Alice ${xssImg}`;
  entry.employeeDesignation = `Lead ${xssScript}`;
  entry.department = `Eng ${xssImg}`;
  entry.dateOfJoining = `2024-01-01${xssScript}`;
  entry.bankName = `Bank ${xssImg}`;
  entry.bankAccount = `999${xssScript}`;
  entry.ifscCode = `IFSC${xssImg}`;
  entry.panNumber = `PAN${xssScript}`;
  entry.netPayableInWords = `Fifty Thousand ${xssImg}`;
  entry.manualDeductions = [
    {
      id: 'd1',
      employeeId: 'EMP-001',
      monthYear: '2026-04',
      title: `Recovery ${xssScript} ${xssImg}`,
      category: 'other',
      amount: 500,
      reason: 'Test',
      recordedAt: '2026-04-10T10:00:00.000Z',
    },
  ];

  slip.payslipNumber = `SLIP-${xssScript}`;

  const html = createPayslipHTML(entry, slip, companySettings);

  assert.equal(html.includes('<script>'), false, 'HTML must not contain raw <script> tags');
  assert.equal(html.includes('<img'), false, 'HTML must not contain raw <img> tags');

  assert.equal(
    html.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'),
    true,
    'Script payload should be HTML-escaped as literal text'
  );
  assert.equal(
    html.includes('&lt;img src=x onerror=alert(&#39;pwn&#39;)&gt;'),
    true,
    'Img onerror payload should be HTML-escaped as literal text'
  );
});

test('createPayslipHTML preserves formatting for valid payslip data', () => {
  const { entry, slip, companySettings } = makeSamplePayroll();
  const html = createPayslipHTML(entry, slip, companySettings);

  assert.equal(html.includes('WebTechnoz Solutions'), true);
  assert.equal(html.includes('Aarav Sharma'), true);
  assert.equal(html.includes('WT-2026-04-001'), true);
  assert.equal(html.includes('Advance Recovery'), true);
  assert.equal(html.includes('Seventy Six Thousand Seven Hundred Rupees Only'), true);
});

test('formatEmailHtml prevents href attribute breakout on bare URLs with quotes', () => {
  const doubleQuoteInput = 'Check https://example.com/"onmouseover="alert(1) now';
  const doubleQuoteHtml = formatEmailHtml(doubleQuoteInput);

  assert.equal(
    doubleQuoteHtml.includes('href="https://example.com/"'),
    true,
    'Bare URL should stop before escaped double quote'
  );
  assert.equal(
    doubleQuoteHtml.includes('"onmouseover="'),
    false,
    'Must not contain unescaped onmouseover attribute breakout'
  );
  assert.equal(
    doubleQuoteHtml.includes('&quot;onmouseover=&quot;alert(1)'),
    true,
    'Trailing payload must remain escaped text'
  );

  const singleQuoteInput = "Visit https://example.com/'onclick='alert(1) today";
  const singleQuoteHtml = formatEmailHtml(singleQuoteInput);

  assert.equal(
    singleQuoteHtml.includes('href="https://example.com/"'),
    true,
    'Bare URL should stop before escaped single quote'
  );
  assert.equal(
    singleQuoteHtml.includes("onclick='alert(1)"),
    false,
    'Must not contain unescaped single quote breakout'
  );
  assert.equal(
    singleQuoteHtml.includes('&#39;onclick=&#39;alert(1)'),
    true,
    'Single quotes must be encoded as &#39;'
  );
});

test('formatEmailHtml does not double-escape ampersands in bare URLs and preserves valid formatting', () => {
  const input = [
    'Hello **Team** and _Partners_!',
    'Link: https://example.com/path?a=1&b=2',
    'Markdown: [Open Portal](https://portal.example.com/?x=1&y=2)',
  ].join('\n');

  const html = formatEmailHtml(input, `Subject with 'single' & "double" quotes`);

  assert.equal(
    html.includes('href="https://example.com/path?a=1&amp;b=2"'),
    true,
    'Bare URL query ampersands should be single-escaped as &amp;'
  );
  assert.equal(
    html.includes('&amp;amp;'),
    false,
    'Bare URL query ampersands must not be double-escaped'
  );
  assert.equal(html.includes('<b>Team</b>'), true);
  assert.equal(html.includes('<i>Partners</i>'), true);
  assert.equal(html.includes('href="https://portal.example.com/?x=1&amp;y=2"'), true);
  assert.equal(html.includes('&#39;single&#39; &amp; &quot;double&quot;'), true);
});

test('copyRichEmailSync and copyRichEmailToClipboard fallback avoid innerHTML and write clipboardData', async () => {
  const originalDocument = (globalThis as any).document;
  const originalWindow = (globalThis as any).window;
  const originalNavigatorDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

  let innerHtmlAssigned = false;
  let lastTextContent = '';
  let bodyChildren: any[] = [];
  const listeners = new Map<string, Set<(e: any) => void>>();
  let copiedMimeData: Record<string, string> = {};

  const mockDocument = {
    createElement: (_tag: string) => {
      const el: any = {
        style: {},
        parentNode: null,
        attributes: {} as Record<string, string>,
        setAttribute(k: string, v: string) {
          this.attributes[k] = v;
        },
        get textContent() {
          return lastTextContent;
        },
        set textContent(v: string) {
          lastTextContent = v;
        },
        get innerHTML() {
          return '';
        },
        set innerHTML(_v: string) {
          innerHtmlAssigned = true;
          throw new Error('innerHTML must not be assigned in clipboard copy helpers');
        },
      };
      return el;
    },
    body: {
      appendChild(el: any) {
        el.parentNode = mockDocument.body;
        bodyChildren.push(el);
      },
      removeChild(el: any) {
        bodyChildren = bodyChildren.filter((c) => c !== el);
        el.parentNode = null;
      },
    },
    createRange: () => ({
      selectNodeContents: () => {},
    }),
    addEventListener: (event: string, fn: (e: any) => void) => {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event)!.add(fn);
    },
    removeEventListener: (event: string, fn: (e: any) => void) => {
      listeners.get(event)?.delete(fn);
    },
    execCommand: (cmd: string) => {
      if (cmd !== 'copy') return false;
      copiedMimeData = {};
      const fakeEvent = {
        preventDefault: () => {},
        clipboardData: {
          setData: (type: string, value: string) => {
            copiedMimeData[type] = value;
          },
        },
      };
      for (const fn of listeners.get('copy') || []) {
        fn(fakeEvent);
      }
      return true;
    },
  };

  const mockWindow = {
    getSelection: () => ({
      removeAllRanges: () => {},
      addRange: () => {},
    }),
  };

  (globalThis as any).document = mockDocument;
  (globalThis as any).window = mockWindow;
  Object.defineProperty(globalThis, 'navigator', {
    value: {},
    configurable: true,
    writable: true,
  });

  try {
    const payload = 'Hello **User** <img src=x onerror=alert(1)>';
    const syncOk = copyRichEmailSync(payload);
    assert.equal(syncOk, true);
    assert.equal(innerHtmlAssigned, false);
    assert.equal(bodyChildren.length, 0, 'Offscreen container must be cleaned up');
    assert.equal(copiedMimeData['text/html'].includes('&lt;img'), true);
    assert.equal(copiedMimeData['text/plain'].includes('Hello User'), true);

    const asyncRes = await copyRichEmailToClipboard(payload, 'Greetings');
    assert.deepEqual(asyncRes, { success: true, isRichText: true });
    assert.equal(innerHtmlAssigned, false);
    assert.equal(bodyChildren.length, 0, 'Offscreen container must be cleaned up');
    assert.equal(copiedMimeData['text/html'].includes('<b>Subject: Greetings</b>'), true);
    assert.equal(copiedMimeData['text/html'].includes('&lt;img'), true);
    assert.equal(copiedMimeData['text/plain'].includes('Subject: Greetings'), true);
  } finally {
    (globalThis as any).document = originalDocument;
    (globalThis as any).window = originalWindow;
    if (originalNavigatorDesc) {
      Object.defineProperty(globalThis, 'navigator', originalNavigatorDesc);
    } else {
      delete (globalThis as any).navigator;
    }
  }
});

test('POST /api/tasks/sync-reminders rejects javascript: and data: links with HTTP 400 and accepts http/https', async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-task-sync-test-'));
  const token = 'test-session-token-123';
  const activeSessions = new Map<string, { email: string; createdAt: number; expiresAt: number }>([
    [token, { email: 'tester@webtechnoz.com', createdAt: Date.now(), expiresAt: Date.now() + 60_000 }],
  ]);

  const app = express();
  app.use(express.json());
  registerTaskManagerRoutes(app, { dataDir: tmpDir, activeSessions });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  const postSync = (tasks: unknown[]) =>
    fetch(`${baseUrl}/api/tasks/sync-reminders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ tasks }),
    });

  // 1. Reject javascript: URI
  const jsRes = await postSync([
    {
      id: 'tsk_js_001',
      title: 'XSS Link Task',
      dueDate: '2026-12-15',
      priority: 'High',
      status: 'Pending',
      resourceLinks: [{ id: 'lnk_1', url: 'javascript:alert(1)', label: 'Bad Link' }],
    },
  ]);
  assert.equal(jsRes.status, 400);
  const jsBody = (await jsRes.json()) as { error?: string };
  assert.match(jsBody.error || '', /http:\/\/ or https:\/\//i);

  // 2. Reject data: URI
  const dataRes = await postSync([
    {
      id: 'tsk_data_001',
      title: 'Data Link Task',
      dueDate: '2026-12-15',
      priority: 'Medium',
      status: 'Pending',
      resourceLinks: [{ id: 'lnk_2', url: 'data:text/html,<script>alert(1)</script>' }],
    },
  ]);
  assert.equal(dataRes.status, 400);
  const dataBody = (await dataRes.json()) as { error?: string };
  assert.match(dataBody.error || '', /http:\/\/ or https:\/\//i);

  // Ensure neither rejected task was written to tasks.json
  const tasksFile = path.join(tmpDir, 'tasks.json');
  assert.equal(fs.existsSync(tasksFile), false, 'Rejected sync payloads must not be persisted');

  // 3. Accept valid http:// and https:// links and sanitize attachments
  const okRes = await postSync([
    {
      id: 'tsk_valid_001',
      title: 'Valid Task',
      dueDate: '2026-12-20',
      priority: 'Low',
      status: 'Pending',
      resourceLinks: [
        { id: 'lnk_http', url: 'http://example.com/docs', label: 'HTTP Doc' },
        { id: 'lnk_https', url: 'https://example.com/spec?a=1&b=2', label: 'HTTPS Spec' },
      ],
      attachments: [
        {
          id: 'att_valid_1',
          name: '../evil/report.pdf',
          mimeType: 'application/pdf',
          size: 1024,
          uploadedBy: 'spoofed@attacker.com',
        },
      ],
    },
  ]);
  assert.equal(okRes.status, 200);

  const persisted = JSON.parse(fs.readFileSync(tasksFile, 'utf-8'));
  assert.equal(persisted.length, 1);
  assert.equal(persisted[0].resourceLinks.length, 2);
  assert.equal(persisted[0].resourceLinks[0].url, 'http://example.com/docs');
  assert.equal(persisted[0].resourceLinks[1].url, 'https://example.com/spec?a=1&b=2');
  assert.equal(persisted[0].attachments.length, 1);
  assert.equal(persisted[0].attachments[0].uploadedBy, 'tester@webtechnoz.com');
  assert.equal(persisted[0].attachments[0].name.includes('..'), false);
});
