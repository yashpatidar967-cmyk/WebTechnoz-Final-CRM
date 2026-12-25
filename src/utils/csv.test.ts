import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeCsvCell,
  buildClientsCsv,
  buildServicesCsv,
  buildInvoicesCsv,
  buildPaymentsCsv,
} from './csv';
import type { Client, ClientService, Invoice, Payment } from '../types';

const FORMULA_RE = /^[\s]*[=+\-@\t\r]/;

/**
 * Strict RFC 4180 CSV parser that rejects malformed quotes or unquoted stray characters.
 */
function parseRfc4180Csv(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let i = 0;

  while (i < input.length) {
    if (input[i] === '"') {
      i++; // opening quote
      let field = '';
      let closed = false;
      while (i < input.length) {
        if (input[i] === '"') {
          if (i + 1 < input.length && input[i + 1] === '"') {
            field += '"';
            i += 2;
          } else {
            i++; // closing quote
            closed = true;
            break;
          }
        } else {
          field += input[i];
          i++;
        }
      }
      if (!closed) {
        throw new Error(`Unterminated quoted field at index ${i}`);
      }
      row.push(field);

      if (i < input.length) {
        if (input[i] === ',') {
          i++;
        } else if (input[i] === '\r' && input[i + 1] === '\n') {
          rows.push(row);
          row = [];
          i += 2;
        } else if (input[i] === '\n') {
          rows.push(row);
          row = [];
          i++;
        } else {
          throw new Error(`Unexpected character '${input[i]}' after closing quote at index ${i}`);
        }
      } else {
        rows.push(row);
        row = [];
      }
    } else {
      let field = '';
      while (i < input.length && input[i] !== ',' && input[i] !== '\n' && input[i] !== '\r') {
        if (input[i] === '"') {
          throw new Error(`Unexpected quote in unquoted field at index ${i}`);
        }
        field += input[i];
        i++;
      }
      row.push(field);

      if (i < input.length) {
        if (input[i] === ',') {
          i++;
        } else if (input[i] === '\r' && input[i + 1] === '\n') {
          rows.push(row);
          row = [];
          i += 2;
        } else if (input[i] === '\n') {
          rows.push(row);
          row = [];
          i++;
        }
      } else {
        rows.push(row);
        row = [];
      }
    }
  }

  if (row.length > 0) {
    rows.push(row);
  }
  return rows;
}

describe('escapeCsvCell', () => {
  it('handles null, undefined, empty strings, and numbers', () => {
    assert.equal(escapeCsvCell(null), '""');
    assert.equal(escapeCsvCell(undefined), '""');
    assert.equal(escapeCsvCell(''), '""');
    assert.equal(escapeCsvCell(0), '"0"');
    assert.equal(escapeCsvCell(12500.5), '"12500.5"');
  });

  it('neutralizes leading formula characters and leading whitespace before them', () => {
    assert.equal(escapeCsvCell('=1+1'), `"'=1+1"`);
    assert.equal(escapeCsvCell('+MARKER'), `"'+MARKER"`);
    assert.equal(escapeCsvCell('-12345'), `"'-12345"`);
    assert.equal(escapeCsvCell(-12345), `"'-12345"`);
    assert.equal(escapeCsvCell('@SUM(1,1)'), `"'@SUM(1,1)"`);
    assert.equal(escapeCsvCell('\tpayload'), `"'\tpayload"`);
    assert.equal(escapeCsvCell('\rpayload'), `"'\rpayload"`);
    assert.equal(escapeCsvCell('   =1+1'), `"'   =1+1"`);
    assert.equal(escapeCsvCell(' \t+1+1'), `"' \t+1+1"`);
    assert.equal(escapeCsvCell('\n=1+1'), `"'\n=1+1"`);
  });

  it('escapes embedded double quotes, commas, and newlines', () => {
    assert.equal(escapeCsvCell('Alice "Lead"'), '"Alice ""Lead"""');
    assert.equal(escapeCsvCell('Alice "Lead", Bob'), '"Alice ""Lead"", Bob"');
    assert.equal(escapeCsvCell('Line 1\nLine 2'), '"Line 1\nLine 2"');
    assert.equal(escapeCsvCell('Line 1\r\nLine 2'), '"Line 1\r\nLine 2"');
    assert.equal(escapeCsvCell('=1+1,"ref"'), `"'=1+1,""ref"""`);
  });
});

describe('Settings CSV exports', () => {
  it('safely serializes Clients CSV with formula prefixes, quotes, commas, and newlines', () => {
    const clients: Client[] = [
      {
        id: 'c-1',
        companyName: '=1+1',
        contactPerson: 'Alice "Lead", Bob',
        email: '+MARKER@example.invalid,injected',
        phone: '+91-9876543210',
        onboardingDate: '2026-01-15',
        status: 'active',
        createdAt: '2026-01-15T00:00:00Z',
        updatedAt: '2026-01-15T00:00:00Z',
      },
      {
        id: 'c-2',
        companyName: '  =HYPERLINK("https://example.invalid")',
        contactPerson: 'Line1\r\nLine2',
        email: 'safe@example.com',
        phone: '-12345',
        onboardingDate: '2026-02-01',
        status: 'inactive',
        createdAt: '2026-02-01T00:00:00Z',
        updatedAt: '2026-02-01T00:00:00Z',
      },
    ];

    const csv = buildClientsCsv(clients);
    const parsed = parseRfc4180Csv(csv);

    assert.equal(parsed.length, 3);
    assert.deepEqual(parsed[0], [
      'ID',
      'Company Name',
      'Contact Person',
      'Email',
      'Phone',
      'Onboarding Date',
      'Status',
    ]);

    for (const row of parsed) {
      assert.equal(row.length, parsed[0].length);
      for (const cell of row) {
        assert.equal(FORMULA_RE.test(cell), false, `Unneutralized formula cell: ${JSON.stringify(cell)}`);
      }
    }

    assert.equal(parsed[1][1], "'=1+1");
    assert.equal(parsed[1][2], 'Alice "Lead", Bob');
    assert.equal(parsed[1][3], "'+MARKER@example.invalid,injected");
    assert.equal(parsed[1][4], "'+91-9876543210");
    assert.equal(parsed[2][1], `'  =HYPERLINK("https://example.invalid")`);
    assert.equal(parsed[2][2], 'Line1\r\nLine2');
    assert.equal(parsed[2][4], "'-12345");
  });

  it('safely serializes Services CSV with formula prefixes and delimiters', () => {
    const services: ClientService[] = [
      {
        id: 's-1',
        clientId: 'c-1',
        clientName: 'Acme, "Inc."',
        serviceCategoryId: 'cat-1',
        serviceName: '@SUM(1,1)',
        startDate: '2026-01-01',
        billingFrequency: 'yearly',
        nextRenewalDate: '2027-01-01',
        price: 15000,
        currency: 'INR',
        status: 'active',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
    ];

    const csv = buildServicesCsv(services);
    const parsed = parseRfc4180Csv(csv);

    assert.equal(parsed.length, 2);
    assert.equal(parsed[0].length, 8);
    assert.equal(parsed[1].length, 8);
    for (const row of parsed) {
      for (const cell of row) {
        assert.equal(FORMULA_RE.test(cell), false, `Unneutralized formula cell: ${JSON.stringify(cell)}`);
      }
    }
    assert.equal(parsed[1][1], "'@SUM(1,1)");
    assert.equal(parsed[1][2], 'Acme, "Inc."');
    assert.equal(parsed[1][5], '15000');
  });

  it('safely serializes Invoices CSV with formula prefixes and commas in invoiceNumber', () => {
    const invoices: Invoice[] = [
      {
        id: 'inv-1',
        invoiceNumber: '=INV-1,EXTRA',
        clientId: 'c-1',
        clientName: '\t"Quoted"\nClient',
        issueDate: '2026-03-01',
        dueDate: '2026-03-15',
        items: [],
        subtotal: 10000,
        discount: 0,
        total: 10000,
        amountPaid: 5000,
        balanceDue: 5000,
        status: 'partially_paid',
        createdAt: '2026-03-01T00:00:00Z',
        updatedAt: '2026-03-01T00:00:00Z',
      },
    ];

    const csv = buildInvoicesCsv(invoices);
    const parsed = parseRfc4180Csv(csv);

    assert.equal(parsed.length, 2);
    assert.equal(parsed[0].length, 8);
    assert.equal(parsed[1].length, 8);
    for (const row of parsed) {
      for (const cell of row) {
        assert.equal(FORMULA_RE.test(cell), false, `Unneutralized formula cell: ${JSON.stringify(cell)}`);
      }
    }
    assert.equal(parsed[1][0], "'=INV-1,EXTRA");
    assert.equal(parsed[1][1], `'\t"Quoted"\nClient`);
    assert.equal(parsed[1][4], '10000');
  });

  it('safely serializes Payments CSV with formula prefixes and quotes in transactionReference', () => {
    const payments: Payment[] = [
      {
        id: 'p-1',
        invoiceId: 'inv-1',
        invoiceNumber: '-INV-2',
        clientId: 'c-1',
        clientName: 'Bob "VIP"',
        amount: 5000,
        paymentDate: '2026-03-05',
        paymentMethod: 'upi',
        transactionReference: '=1+1,"ref"',
        type: 'payment',
        createdAt: '2026-03-05T00:00:00Z',
      },
    ];

    const csv = buildPaymentsCsv(payments);
    const parsed = parseRfc4180Csv(csv);

    assert.equal(parsed.length, 2);
    assert.equal(parsed[0].length, 7);
    assert.equal(parsed[1].length, 7);
    for (const row of parsed) {
      for (const cell of row) {
        assert.equal(FORMULA_RE.test(cell), false, `Unneutralized formula cell: ${JSON.stringify(cell)}`);
      }
    }
    assert.equal(parsed[1][1], "'-INV-2");
    assert.equal(parsed[1][2], 'Bob "VIP"');
    assert.equal(parsed[1][6], `'=1+1,"ref"`);
  });
});
