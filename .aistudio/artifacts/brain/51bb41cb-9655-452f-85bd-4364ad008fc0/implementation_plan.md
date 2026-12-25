# WebTechnoz CRM — Minimal Prospect Management & Sidebar Reorganization

Reorganize the left sidebar into collapsible categories and add a clean, minimal **Prospects** page with robust tracking, activity timeline, resource sharing, and client conversion.

## User Review & Critical Decisions

> [!IMPORTANT]
> The following preferences have been confirmed by the user:
> - **Sidebar Behavior**: All categories expanded by default for quick access.
> - **Client Conversion**: Clicking "Convert to Client" opens the prefilled Add Client modal for final review before saving.

- **Open Question / Choice**: None. Proceeding with clean WebTechnoz CRM design system rules (`#2563EB`, `#0F172A`, `#64748B`, `#E2E8F0`, `#FFFFFF`).

---

## 1. Overview & Core Concept

- **What It Does**: 
  1. Reorganizes navigation items into clean, collapsible groups: Dashboard, Prospect Management, Client Management, Invoice Management, Finance Management, and System.
  2. Introduces a single unified **Prospects** module featuring status filtering, follow-up counters (Today, Overdue, Active), an Add Prospect modal, a detail drawer with an immutable activity timeline, resource sharing tracking, and seamless conversion into the existing Client module.
- **Key Value**: Streamlines lead management without complex sales funnels or bloated CRM software, while preserving all existing CRM functionality and Firebase data.

---

## 2. Component Architecture & UX Flow

```
┌────────────────────────────────────────────────────────┐
│                        App.tsx                         │
│  (State: clients, services, invoices, payments,        │
│   expenses, prospects, prospectActivities, etc.)       │
└────────┬───────────────────────────────┬───────────────┘
         │                               │
         ▼                               ▼
┌─────────────────┐             ┌────────────────────────┐
│   Sidebar.tsx   │             │  ProspectsModule.tsx   │
│  (Collapsible   │             │  - Summary Counters    │
│   Categories)   │             │  - Filter & Search     │
│                 │             │  - Prospect Table      │
└─────────────────┘             └────────┬───────────────┘
                                         │
                                         ├──► Add Prospect Modal
                                         └──► Prospect Detail Drawer
                                               ├── Quick Actions (Call, WhatsApp)
                                               ├── Activity Timeline
                                               ├── Add Activity Form (w/ Resources)
                                               └── Convert to Client
```

---

## 3. Data Model & Firestore Collections

New Firestore collections:
1. **`prospects`**:
   - `id`: string
   - `name`: string
   - `phone`: string
   - `companyName`?: string
   - `requirement`: string (Service category)
   - `notes`?: string
   - `status`: 'new' | 'contacted' | 'interested' | 'follow-up-required' | 'not-now' | 'meeting-scheduled' | 'converted' | 'closed'
   - `nextFollowupDate`?: string (YYYY-MM-DD)
   - `createdAt`: string
   - `updatedAt`: string
   - `convertedClientId`?: string

2. **`prospectActivities`**:
   - `id`: string
   - `prospectId`: string
   - `activityType`: 'call' | 'whatsapp' | 'meeting' | 'resource-shared' | 'follow-up' | 'note'
   - `discussionNote`: string
   - `resourceType`?: string ('portfolio' | 'company-profile' | 'quotation' | 'website-references' | 'pricing-details' | 'other')
   - `status`?: string
   - `nextFollowupDate`?: string
   - `timestamp`: string

---

## 4. Verification Plan

1. **Sidebar Navigation**:
   - Verify sidebar categories (Dashboard, Prospect Management, Client Management, Invoice Management, Finance Management, System) expand and collapse smoothly.
   - Verify all existing modules (Dashboard, Clients, Services, Reminders, Invoices, Profit & Loss, Settings) remain fully functional.
2. **Prospect Management**:
   - Create a new prospect and verify it persists in Firestore (`prospects` collection).
   - Test search, status filter, and follow-up filters (Today, Overdue, Upcoming, Closed).
   - Test Call (`tel:`) and WhatsApp (`https://wa.me/...`) links.
   - Open prospect drawer, add an activity with resource sharing and follow-up scheduling, and verify timeline updates.
   - Test converting a prospect to a client (opens prefilled Add Client modal, saves client, links prospect, updates status to converted).
3. **Data Integrity**:
   - Verify existing clients, services, invoices, payments, and expenses remain unaltered.
