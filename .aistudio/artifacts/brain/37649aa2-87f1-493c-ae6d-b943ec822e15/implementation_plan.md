# Invoice UPI Payment QR Code Generator

Generate instant, scannable NPCI-compliant UPI payment QR codes directly from any invoice so clients can pay exact outstanding amounts in one scan from Google Pay, PhonePe, Paytm, or BHIM. The QR experience integrates seamlessly across invoice row actions, the Invoice Preview, Record Payment, and exported A4 PDFs.

## User Review & Critical Decisions

> [!IMPORTANT]
> Because the clarification questions were skipped, the plan adopts the recommended defaults below. Confirm or adjust these before proceeding:
> - **Placement**: Accessible from a dedicated **UPI QR** action in invoice rows, embedded inside the **Invoice Preview**, available inside **Record Payment** for live customer collection, and printed directly on **downloaded A4 PDFs** for unpaid/partially paid invoices.
> - **Prefilled Amount**: Defaults to the invoice's **Remaining Balance Due** (falling back to the Grand Total when unpaid), with an optional custom override inside the dedicated QR modal for partial payments.
> - **Quick Actions**: Includes one-click **Copy UPI ID**, **Copy Payment Link**, **Download QR PNG** (high-resolution branded card or clean QR), and **Open UPI App** on mobile devices.

---

## 1. Overview & Core Concept

- **What It Does**: Converts the business UPI ID configured in Company Settings together with an invoice's payee name, invoice number reference, and payable INR amount into a standard `upi://pay` deep link and crisp scannable QR code image.
- **Target Audience / Persona**: WebTechnoz billing administrators and account managers collecting payments in person, over WhatsApp/Gmail, or via emailed A4 invoice PDFs.
- **Key Value**: Eliminates manual VPA typing and amount entry errors for clients, accelerates invoice settlement, and ensures every unpaid PDF invoice is immediately actionable on mobile banking apps.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Quick UPI QR Modal (From Invoice Table Row)**:
   - On any unpaid, draft, sent, partially paid, or overdue invoice row, clicking the **UPI QR** action opens a focused payment dialog.
   - Displays a high-contrast scannable QR code on a guaranteed pure-white quiet zone (`#FFFFFF`), even when the CRM is in dark mode.
   - Shows the Invoice Number, Client Name, Merchant VPA (`upiId`), and a **Payable Amount** field prefilled with `balanceDue` (with a quick toggle/input to adjust for partial payment, dynamically regenerating the QR code in real time).
   - Provides functional actions: **Download QR PNG**, **Copy UPI ID**, and **Copy UPI Link** with crisp inline feedback (`Copied` state settling within 200ms).
2. **Embedded QR in Invoice Preview & Downloaded A4 PDF**:
   - In the bottom **Payment Details & Bank Transfer** band of both the Invoice Preview and generated A4 PDF, when `settings.upiId` is configured and `balanceDue > 0` (and status is not `paid` or `cancelled`), a compact **Scan to Pay via UPI** block appears next to Bank Transfer details showing the QR code, payable amount, and UPI ID.
   - Paid or cancelled invoices automatically omit the payment QR to avoid accidental duplicate payments.
3. **Live Collection Inside Record Payment Modal**:
   - When opening **Record Payment** for an invoice with UPI selected, a collapsible or compact inline **Show Client UPI QR** toggle reflects the currently entered `Payment Amount` in real time so clients paying live scan the exact partial or full installment.
4. **Missing UPI ID Guard & Empty State**:
   - If `Company Settings` does not yet have a `upiId` configured, the QR panel renders a clear setup prompt explaining why no QR was generated instead of a broken or invalid code.

### Visual Identity & Theme

- **Aesthetic Direction**: Clean financial precision matching WebTechnoz CRM's existing light/dark workspace and the WebTechnoz brand palette (`#F59315` primary orange, `#111111` charcoal, crisp neutral borders) for invoice presentation.
- **Color Palette & Surface Contrast**:
  - CRM modals respect light/dark tokens (`--bg-card`, `--text-primary`, `--border-color`), while the QR canvas itself always sits on an unstyled `#FFFFFF` padding frame (`p-3`) with dark `#111111` QR modules for 100% camera scan reliability.
  - 60% neutral background, 30% structural hairline surfaces (`border`), 10% WebTechnoz orange (`#F59315`) and CRM blue (`#2563EB`) strictly at interactive actions and amount emphasis.
  - Avoids thick left accent bars, nested card clutter, and pill badge sandwiches; uses clean hairline dividers and typographic separators (`·`).
- **Typography & Tabular Discipline**:
  - Financial amounts, invoice numbers, and VPA strings use `tabular-nums` (or `font-mono`) so digits align cleanly without layout jitter when the amount changes.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Client-Side QR Generation vs. External QR Image APIs**
  - *Chosen Approach*: Generate deterministic SVG / PNG Data URLs locally in the browser using the standard `qrcode` library.
  - *Why*: Works completely offline, protects sensitive client/invoice payment data from leaving the browser to third-party servers, guarantees instant synchronous/microsecond rendering inside exported A4 PDFs with zero CORS or network failures, and produces crisp 2x/high-DPI PNG downloads.
  - *Alternatives Considered*: Calling external REST QR endpoints (rejected due to privacy exposure, broken image risk in offline/restricted environments, and PDF canvas tainting).
- **Decision 2: NPCI UPI URI Specification & Validation**
  - *Chosen Approach*: Construct standards-compliant URIs (`upi://pay?pa=<upiId>&pn=<companyName>&tr=<invoiceNumber>&tn=Payment%20for%20<invoiceNumber>&am=<amountFixed2>&cu=INR`) with proper URL encoding and two-decimal fixed formatting (`toFixed(2)`), validating that `upiId` contains `@` and `amount > 0`.
  - *Why*: Banking apps like Google Pay, PhonePe, and Paytm reject malformed URIs or non-numeric amounts; omitting `am` or formatting with commas breaks instant amount prefill.
- **Decision 3: Amount Selection Default**
  - *Chosen Approach*: Default to `balanceDue` (or `total` if `balanceDue` is unset on unpaid invoices), while allowing an editable custom amount inside the QR modal and syncing with the `Payment Amount` input in Record Payment.
  - *Why*: Ensures partially paid invoices never overcharge the client when scanned, while still supporting custom installment collection.

---

## 4. Technical Architecture & Data Strategy

### Architecture & Component Flow

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    Company Settings (upiId, companyName)                │
│                                    +                                    │
│         Invoice Record (invoiceNumber, total, balanceDue, status)       │
└────────────────────────────────────┬────────────────────────────────────┘
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                       UPI Payment QR Utility Layer                      │
│  • Validate UPI VPA & positive numeric amount                           │
│  • Build NPCI-compliant `upi://pay` URI (2-decimal amount, INR)         │
│  • Generate crisp Data URL (PNG) for UI display, PNG download & A4 PDF  │
└──────┬──────────────────────┬───────────────────────┬───────────────────┘
       │                      │                       │
       ▼                      ▼                       ▼
┌──────────────┐     ┌──────────────────┐    ┌───────────────────────────┐
│ Quick UPI QR │     │ Invoice Preview  │    │   A4 Invoice PDF Engine   │
│ Modal & Pay  │     │  Payment Band    │    │   (html-to-image + PDF)   │
│ Flow Modal   │     │                  │    │                           │
│ • Amount     │     │ • Embedded QR    │    │ • Embedded Data URL QR    │
│   override   │     │ • VPA & Amount   │    │ • Auto-hidden when PAID   │
│ • Copy link  │     │   summary        │    │   or CANCELLED            │
│ • Save PNG   │     │                  │    │                           │
└──────────────┘     └──────────────────┘    └───────────────────────────┘
```

### Data Model & State

- **Existing Persisted Data (No Schema Breaking Changes)**: Reuses `CompanySettings.upiId`, `CompanySettings.companyName`, and `Invoice` fields (`invoiceNumber`, `total`, `balanceDue`, `status`). No Firestore schema or security rule changes are required.
- **Transient UI State**:
  - Selected invoice for the standalone **UPI QR Modal**, editable `qrAmount` input, generated PNG `qrDataUrl`, and brief copy confirmation state (`copiedType`).
  - Toggle state inside **Record Payment** for displaying a live QR matched to the typed installment amount.
  - Async QR Data URL resolution in both the **Invoice Preview** and **A4 PDF Generator** whenever `upiId` is valid and `balanceDue > 0`.

### Interactive Component & State Mapping

- **Invoice Table Row Action (`UPI QR`)**: Opens the UPI QR Modal initialized with `amount = invoice.balanceDue > 0 ? invoice.balanceDue : invoice.total`. Disabled or hidden only when balance is `0` / cancelled, with clear paid indicator when settled.
- **Amount Input & Quick Presets (`Full Balance` / custom)**: Updating the amount validates `> 0`, clears validation errors, and regenerates the QR Data URL immediately.
- **Download QR PNG**: Triggers a clean client-side download named `<InvoiceNumber>_UPI_QR.png` directly from a high-resolution rendered QR card/image.
- **Copy UPI ID / Copy UPI Link**: Uses `navigator.clipboard.writeText` with safe feedback toast/badge (`Copied`) and error fallback if clipboard permission is blocked.
- **A4 PDF Generation**: Pre-computes the PNG Data URL in parallel with font and logo embedding so the QR image is guaranteed loaded before `toJpeg` capture, preventing blank image frames in downloaded or emailed PDFs.
