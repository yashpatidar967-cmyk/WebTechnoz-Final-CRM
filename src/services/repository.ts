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
 * Exclusively connected to Google Firebase (Firestore) for persistent cloud data.
 * All dummy and demo modes have been completely decommissioned.
 */
export function getStoredDataMode(): CRMDataMode {
  return 'firebase';
}

export function setStoredDataMode(_mode: CRMDataMode): void {
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(DATA_MODE_STORAGE_KEY, 'firebase');
  }
}

let currentMode: CRMDataMode = 'firebase';

export function getActiveRepository(): ICRMRepository {
  return repositoryOverride || getFirebaseAdapter();
}

export function switchDataMode(_mode: CRMDataMode): ICRMRepository {
  currentMode = 'firebase';
  setStoredDataMode('firebase');
  return getFirebaseAdapter();
}

export function isDemoMode(): boolean {
  return false;
}

export function isFirebaseMode(): boolean {
  return true;
}

export function isFirebaseConfigured(): boolean {
  return true;
}

export { demoAdapterInstance };

