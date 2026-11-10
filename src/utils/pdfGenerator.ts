import jsPDF from 'jspdf';
import { Invoice, CompanySettings } from '../types';
import { formatDate, formatCurrency } from './formatters';

const DEFAULT_COMPANY_SETTINGS: CompanySettings = {
  companyName: 'WebTechnoz Solutions',
  tagline: 'Digital Agency & Web Development Services',
  email: 'contact@webtechnoz.com',
  phone: '+91 98765 43210',
  address: '102 Tech Park, Outer Ring Road, Bengaluru',
  bankName: 'HDFC Bank',
  accountNumber: '50200088991122',
  ifscCode: 'HDFC0000123',
  upiId: 'webtechnoz@hdfcbank',
  invoicePrefix: 'WT',
  invoiceYearFormat: 'YYYY',
  nextInvoiceNumber: 1001,
  defaultCurrency: '₹',
  invoiceTerms: 'Payment due within 15 days of invoice issue date.',
  reminderDaysOffsets: '7,3,1,0,-3,-7',
  updatedAt: new Date().toISOString(),
};

export function generateInvoicePDF(invoice: Invoice, rawSettings?: CompanySettings): jsPDF {
  const settings: CompanySettings = { ...DEFAULT_COMPANY_SETTINGS, ...(rawSettings || {}) };
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 18;
  let y = margin;

  // Header background banner (clean white + subtle blue accent line)
  doc.setFillColor(37, 99, 235); // #2563EB Primary Blue
  doc.rect(margin, y, 6, 20, 'F');

  // Company Brand
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(15, 23, 42); // #0F172A
  doc.text(settings.companyName || 'WEBTECHNOZ', margin + 10, y + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139); // #64748B
  doc.text(settings.tagline || 'Digital Agency & Web Development Services', margin + 10, y + 13);
  doc.text(`${settings.email || ''} | ${settings.phone || ''}`, margin + 10, y + 18);

  // Invoice Title & Status Badge on Right
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(37, 99, 235);
  doc.text('INVOICE', pageWidth - margin, y + 8, { align: 'right' });

  // Status pill
  const statusUpper = invoice.status.toUpperCase().replace('_', ' ');
  doc.setFontSize(10);
  if (invoice.status === 'paid') {
    doc.setTextColor(22, 101, 52); // green
  } else if (invoice.status === 'overdue') {
    doc.setTextColor(220, 38, 38); // red
  } else {
    doc.setTextColor(37, 99, 235); // blue
  }
  doc.text(`Status: ${statusUpper}`, pageWidth - margin, y + 16, { align: 'right' });

  y += 28;

  // Divider line
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageWidth - margin, y);

  y += 8;

  // Invoice Details & Bill To (2 Columns)
  const colWidth = (pageWidth - margin * 2) / 2;

  // Left Column: Bill To
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text('BILLED TO:', margin, y);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(invoice.clientName || 'Valued Client', margin, y + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  let billY = y + 11;
  if (invoice.clientEmail) {
    doc.text(invoice.clientEmail, margin, billY);
    billY += 4.5;
  }
  if (invoice.clientAddress) {
    const splitAddr = doc.splitTextToSize(invoice.clientAddress, colWidth - 8);
    doc.text(splitAddr, margin, billY);
    billY += splitAddr.length * 4.5;
  }

  // Right Column: Invoice Meta
  const rightX = margin + colWidth + 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text('INVOICE DETAILS:', rightX, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);

  const metaRows = [
    { label: 'Invoice No:', val: invoice.invoiceNumber },
    { label: 'Issue Date:', val: formatDate(invoice.issueDate) },
    { label: 'Due Date:', val: formatDate(invoice.dueDate) },
    { label: 'Currency:', val: 'INR (₹)' },
  ];

  let metaY = y + 6;
  metaRows.forEach(row => {
    doc.setFont('helvetica', 'bold');
    doc.text(row.label, rightX, metaY);
    doc.setFont('helvetica', 'normal');
    doc.text(row.val, rightX + 32, metaY);
    metaY += 5;
  });

  y = Math.max(billY, metaY) + 6;

  // Table Header
  const tableX = margin;
  const tableWidth = pageWidth - margin * 2;
  const colDescWidth = tableWidth * 0.52;
  const colQtyWidth = tableWidth * 0.12;
  const colRateWidth = tableWidth * 0.18;
  const colAmountWidth = tableWidth * 0.18;

  doc.setFillColor(248, 250, 252); // #F8FAFC
  doc.rect(tableX, y, tableWidth, 9, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.rect(tableX, y, tableWidth, 9, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('Description / Service Item', tableX + 4, y + 6);
  doc.text('Qty', tableX + colDescWidth + colQtyWidth / 2, y + 6, { align: 'center' });
  doc.text('Rate (₹)', tableX + colDescWidth + colQtyWidth + colRateWidth - 4, y + 6, { align: 'right' });
  doc.text('Amount (₹)', tableX + tableWidth - 4, y + 6, { align: 'right' });

  y += 9;

  // Table Line Items
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  invoice.items.forEach((item, index) => {
    const itemHeight = 8;
    if (index % 2 === 1) {
      doc.setFillColor(253, 254, 255);
      doc.rect(tableX, y, tableWidth, itemHeight, 'F');
    }
    doc.setDrawColor(241, 245, 249);
    doc.line(tableX, y + itemHeight, tableX + tableWidth, y + itemHeight);

    doc.setTextColor(15, 23, 42);
    doc.text(item.description || `Item #${index + 1}`, tableX + 4, y + 5.5);
    doc.text(String(item.quantity || 1), tableX + colDescWidth + colQtyWidth / 2, y + 5.5, { align: 'center' });
    doc.text(item.unitPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 }), tableX + colDescWidth + colQtyWidth + colRateWidth - 4, y + 5.5, { align: 'right' });
    doc.text(item.total.toLocaleString('en-IN', { minimumFractionDigits: 2 }), tableX + tableWidth - 4, y + 5.5, { align: 'right' });

    y += itemHeight;
  });

  y += 4;

  // Totals Section on the Right
  const summaryWidth = 80;
  const summaryX = pageWidth - margin - summaryWidth;

  const summaryRows = [
    { label: 'Subtotal:', val: `₹${invoice.subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` },
  ];

  if (invoice.discount > 0) {
    summaryRows.push({
      label: 'Discount:',
      val: `-₹${invoice.discount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
    });
  }

  summaryRows.forEach(row => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(row.label, summaryX, y);
    doc.setTextColor(15, 23, 42);
    doc.text(row.val, pageWidth - margin - 4, y, { align: 'right' });
    y += 5;
  });

  // Grand Total Box
  doc.setFillColor(239, 246, 255); // #EFF6FF
  doc.rect(summaryX - 4, y, summaryWidth + 4, 10, 'F');
  doc.setDrawColor(37, 99, 235);
  doc.rect(summaryX - 4, y, summaryWidth + 4, 10, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(37, 99, 235);
  doc.text('Grand Total:', summaryX, y + 6.5);
  doc.text(`₹${invoice.total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, pageWidth - margin - 4, y + 6.5, { align: 'right' });

  y += 14;

  if (invoice.amountPaid > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(22, 101, 52);
    doc.text('Amount Paid:', summaryX, y);
    doc.text(`₹${invoice.amountPaid.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, pageWidth - margin - 4, y, { align: 'right' });
    y += 5;

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(220, 38, 38);
    doc.text('Balance Due:', summaryX, y);
    doc.text(`₹${invoice.balanceDue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, pageWidth - margin - 4, y, { align: 'right' });
    y += 8;
  }

  // Payment Details & Bank Information (Bottom Box)
  y = Math.max(y + 4, 210);

  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 34, 2, 2, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 34, 2, 2, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(37, 99, 235);
  doc.text('PAYMENT DETAILS & BANK TRANSFER', margin + 6, y + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);

  const bankY = y + 13;
  doc.text(`Bank Name: ${settings.bankName || 'HDFC Bank'}`, margin + 6, bankY);
  doc.text(`Account No: ${settings.accountNumber || '502000XXXXXXX'}`, margin + 6, bankY + 5);
  doc.text(`IFSC Code: ${settings.ifscCode || 'HDFC0000XXX'}`, margin + 6, bankY + 10);
  doc.text(`UPI ID: ${settings.upiId || 'webtechnoz@upi'}`, margin + 6, bankY + 15);

  // Signatory Box on Right
  const signX = pageWidth - margin - 55;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`For ${settings.companyName || 'WebTechnoz'}`, signX, y + 10);

  doc.setDrawColor(203, 213, 225);
  doc.line(signX, y + 26, signX + 45, y + 26);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Authorized Signatory', signX + 8, y + 30);

  // Terms and conditions footer
  y += 38;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  const termsText = invoice.terms || settings.invoiceTerms || 'Thank you for your business. Payment is due by the due date. For queries contact support@webtechnoz.com.';
  doc.text(termsText, margin, y);

  return doc;
}

export function generateInvoicePdfBlob(invoice: Invoice, settings?: CompanySettings): Blob {
  const doc = generateInvoicePDF(invoice, settings);
  return doc.output('blob');
}

export function downloadInvoicePDF(invoice: Invoice, settings?: CompanySettings) {
  const doc = generateInvoicePDF(invoice, settings);
  const filename = `${invoice.invoiceNumber || 'Invoice'}_WebTechnoz.pdf`;
  doc.save(filename);
}
