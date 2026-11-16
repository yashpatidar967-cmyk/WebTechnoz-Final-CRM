import QRCode from 'qrcode';
import { Invoice } from '../types';

export interface UpiPaymentUriParams {
  upiId: string;
  payeeName: string;
  amount: number;
  invoiceNumber: string;
  note?: string;
}

export function isValidUpiId(upiId?: string | null): boolean {
  if (!upiId) return false;
  const trimmed = upiId.trim();
  return /^[^\s@]{2,}@[a-zA-Z0-9.-]{2,}$/.test(trimmed);
}

export function getDefaultUpiAmount(
  invoice: Pick<Invoice, 'total' | 'balanceDue' | 'status'>
): number {
  if (invoice.status === 'paid' || invoice.status === 'cancelled') {
    return 0;
  }
  const balance = Number(invoice.balanceDue);
  if (!Number.isNaN(balance) && balance > 0) {
    return Math.round(balance * 100) / 100;
  }
  const total = Number(invoice.total);
  if (!Number.isNaN(total) && total > 0) {
    return Math.round(total * 100) / 100;
  }
  return 0;
}

export function buildUpiPaymentUri({
  upiId,
  payeeName,
  amount,
  invoiceNumber,
  note,
}: UpiPaymentUriParams): string {
  const cleanUpiId = upiId.trim();
  const cleanPayee = (payeeName || 'WebTechnoz').trim().slice(0, 50);
  const cleanRef = (invoiceNumber || 'INV').replace(/[^a-zA-Z0-9\-_]/g, '').slice(0, 35);
  const cleanNote = (note || `Payment for Invoice ${invoiceNumber}`).trim().slice(0, 50);
  const formattedAmount = Math.max(0, Number(amount) || 0).toFixed(2);

  const queryParts = [
    `pa=${encodeURIComponent(cleanUpiId)}`,
    `pn=${encodeURIComponent(cleanPayee)}`,
    `tr=${encodeURIComponent(cleanRef)}`,
    `tn=${encodeURIComponent(cleanNote)}`,
    `am=${encodeURIComponent(formattedAmount)}`,
    `cu=INR`,
  ];

  return `upi://pay?${queryParts.join('&')}`;
}

export async function generateUpiQrDataUrl(uri: string, size = 320): Promise<string> {
  return QRCode.toDataURL(uri, {
    width: size,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#111111',
      light: '#FFFFFF',
    },
  });
}

export async function generateBrandedUpiQrPngDataUrl(params: {
  uri: string;
  payeeName: string;
  upiId: string;
  invoiceNumber: string;
  clientName?: string;
  amount: number;
}): Promise<string> {
  const qrDataUrl = await generateUpiQrDataUrl(params.uri, 420);

  if (typeof document === 'undefined') {
    return qrDataUrl;
  }

  try {
    const canvas = document.createElement('canvas');
    const width = 640;
    const height = 820;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return qrDataUrl;

    // White card background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    // Subtle outer border
    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, width - 4, height - 4);

    // Top WebTechnoz brand strip (orange + charcoal)
    ctx.fillStyle = '#111111';
    ctx.fillRect(0, 0, width, 12);
    ctx.fillStyle = '#F59315';
    ctx.fillRect(0, 0, Math.round(width * 0.36), 12);

    ctx.textAlign = 'center';

    // Payee title
    ctx.fillStyle = '#111111';
    ctx.font = '700 28px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(params.payeeName || 'WebTechnoz', width / 2, 74);

    // Invoice subtitle
    ctx.fillStyle = '#6B7280';
    ctx.font = '500 18px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
    const subtitle = params.clientName
      ? `Invoice #${params.invoiceNumber} · ${params.clientName}`
      : `Invoice #${params.invoiceNumber}`;
    ctx.fillText(subtitle.slice(0, 48), width / 2, 108);

    // Amount highlight box
    const amountText = `₹${params.amount.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
    ctx.fillStyle = '#FFF7ED';
    ctx.strokeStyle = '#FED7AA';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(140, 134, 360, 68, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#111111';
    ctx.font = '800 32px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(amountText, width / 2, 179);

    // QR Code image
    const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Failed to load QR image'));
      img.src = qrDataUrl;
    });

    const qrBoxSize = 420;
    const qrX = (width - qrBoxSize) / 2;
    const qrY = 232;

    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(qrX - 16, qrY - 16, qrBoxSize + 32, qrBoxSize + 32, 16);
    ctx.stroke();

    ctx.drawImage(qrImg, qrX, qrY, qrBoxSize, qrBoxSize);

    // UPI ID
    ctx.fillStyle = '#111111';
    ctx.font = '600 20px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(`UPI ID: ${params.upiId}`, width / 2, 718);

    // Supported apps caption
    ctx.fillStyle = '#6B7280';
    ctx.font = '500 16px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText('Scan with GPay · PhonePe · Paytm · BHIM · Any UPI App', width / 2, 756);

    return canvas.toDataURL('image/png');
  } catch {
    return qrDataUrl;
  }
}
