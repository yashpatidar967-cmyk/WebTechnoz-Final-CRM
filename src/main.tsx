import { installConsoleErrorFilter } from './utils/consoleFilter';

// Intercept and sanitize internal Firebase reachability notices so offline mode operates cleanly
if (typeof window !== 'undefined') {
  installConsoleErrorFilter();

  // Suppress harmless Vite HMR WebSocket unhandledrejection events in iframe sandbox
  window.addEventListener('unhandledrejection', (event) => {
    const reasonMsg = event.reason?.message || String(event.reason || '');
    if (
      reasonMsg.includes('WebSocket closed without opened') ||
      reasonMsg.includes('WebSocket')
    ) {
      event.preventDefault();
    }
  });

  // Ensure data mode is locked to Firebase and purge all residual demo and operational caches
  try {
    localStorage.setItem('webtechnoz_crm_data_mode', 'firebase');
    const keysToPurge = [
      'demo_clients',
      'demo_services',
      'demo_invoices',
      'demo_payments',
      'demo_expenses',
      'demo_prospects',
      'demo_proposals',
      'demo_activity_logs',
      'wt_demo_authenticated',
      'wt_cache_clients',
      'wt_cache_services',
      'wt_cache_invoices',
      'wt_cache_payments',
      'wt_cache_expenses',
      'wt_cache_prospects',
      'wt_cache_proposals',
      'wt_cache_activityLogs',
    ];
    keysToPurge.forEach((k) => localStorage.removeItem(k));
    if (typeof window !== 'undefined' && window.indexedDB && window.indexedDB.deleteDatabase) {
      window.indexedDB.deleteDatabase('webtechnoz_crm_demo_db');
    }
  } catch {}
}

import {createRoot} from 'react-dom/client';
import '@fontsource/inter/300.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);
