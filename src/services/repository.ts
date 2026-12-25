import { ICRMRepository, CRMDataMode } from '../types/repository';
import { DemoDataAdapter } from '../adapters/demoAdapter';
import { FirebaseAdapter } from '../adapters/firebaseAdapter';
import { auth } from '../firebase';

const DATA_MODE_STORAGE_KEY = 'webtechnoz_crm_data_mode';

// Singleton instances
const demoAdapterInstance = new DemoDataAdapter();
let firebaseAdapterInstance: FirebaseAdapter | null = null;
let repositoryOverride: ICRMRepository | null = null;

function getFirebaseAdapter(): FirebaseAdapter {
  if (!firebaseAdapterInstance) {
    firebaseAdapterInstance = new FirebaseAdapter();
  }
  return firebaseAdapterInstance;
}

export function setActiveRepositoryOverride(repo: ICRMRepository | null): void {
  repositoryOverride = repo;
}

/**
 * Data Repository Layer
 * Routes demo sessions strictly to DemoDataAdapter and authenticated sessions to FirebaseAdapter.
 */
let currentMode: CRMDataMode = 'firebase';

export function getStoredDataMode(): CRMDataMode {
  return currentMode;
}

export function setStoredDataMode(mode: CRMDataMode): void {
  currentMode = mode === 'demo' ? 'demo' : 'firebase';
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(DATA_MODE_STORAGE_KEY, currentMode);
  }
}

export function getActiveRepository(): ICRMRepository {
  return currentMode === 'demo' ? demoAdapterInstance : getFirebaseAdapter();
}

export function switchDataMode(mode: CRMDataMode): ICRMRepository {
  setStoredDataMode(mode);
  return getActiveRepository();
}

export function isDemoMode(): boolean {
  return currentMode === 'demo';
}

export function isFirebaseMode(): boolean {
  return currentMode === 'firebase';
}

export function isFirebaseConfigured(): boolean {
  return true;
}

export { demoAdapterInstance };

