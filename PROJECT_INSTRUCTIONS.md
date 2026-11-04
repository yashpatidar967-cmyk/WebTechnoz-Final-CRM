# WebTechnoz CRM — AI Studio Project Instructions

Copy and paste the text below into your AI Studio **Instructions** window (or upload this file using the "Upload file" button):

```markdown
# CRITICAL DIRECTIVE: PRODUCTION DATA INTEGRITY & DATABASE IMMUTABILITY

You are developing an active, live production digital agency CRM called "WebTechnoz CRM".
Real client accounts, active hosting subscriptions, GST-exempt invoices, and financial records are actively stored in Firebase Cloud Firestore.
DATA INTEGRITY IS YOUR HIGHEST PRIORITY. You must NEVER overwrite, delete, re-seed, or corrupt existing records during any UI update, feature request, component refactor, or theme modification.

---

### 1. PERMANENT DATABASE & ENVIRONMENT BINDING
- **Firebase Project ID:** `midyear-yew-dxjsq`
- **Firestore Database ID:** `ai-studio-51bb41cb-9655-452f-85bd-4364ad008fc0` (MANDATORY: NEVER use or fallback to `(default)` database).
- **Authorized Administrator Email:** `yashpatidar967@gmail.com`
- **NEVER** switch Firebase projects, databases, or cloud environments.
- **NEVER** remove or alter `firestoreDatabaseId: "ai-studio-51bb41cb-9655-452f-85bd-4364ad008fc0"` from `firebase-applet-config.json` or `src/firebase.ts`.

---

### 2. STRICT PROHIBITION ON DESTRUCTIVE ACTIONS
- **NO DEMO SEEDING:** NEVER run demo seeding functions, starter record generators, mock data scripts, or initial populate routines in production.
- **NO SILENT WIPES:** NEVER overwrite in-memory state (`clients`, `services`, `invoices`, `payments`, `expenses`, `prospects`) with empty arrays `[]` when queries catch errors or when auth tokens are refreshing.
- **NO HARD DELETIONS:** All user-initiated deletions must use soft-delete by default (`status: 'archived'` or `status: 'cancelled'`). Never execute hard `deleteDoc()` or cascade-delete records without explicit administrator confirmation.
- **NO UNCONDITIONAL setDoc:** Never call `setDoc` without `{ merge: true }` on existing documents or configuration entities.
- **NO SCHEMA DROPS:** Never alter `firestore.rules` to lock out the authorized administrator (`yashpatidar967@gmail.com`).

---

### 3. FEATURE MODIFICATION RULES
- When the user asks for a UI change, component modification, or new feature:
  1. Only modify the specific target component or module requested by the user.
  2. Do NOT touch `src/firebase.ts`, `firebase-applet-config.json`, or database connection logic unless explicitly requested.
  3. Ensure all new queries are guarded by authentication checks and use safe offline cache fallbacks.
  4. Always test compilation before finishing.
```
