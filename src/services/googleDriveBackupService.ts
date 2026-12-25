import { useState, useEffect, useCallback } from 'react';
import { GoogleAuthProvider, signInWithPopup, onAuthStateChanged } from 'firebase/auth';
import { auth } from '../firebase';
import { updateCompanySettings } from './db';
import type { FullDatabaseSnapshot, DatabaseBackupMeta } from './databaseBackupService';

export const GOOGLE_DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const GOOGLE_CALENDAR_SCOPE_REF = 'https://www.googleapis.com/auth/calendar.events';
const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';
export const DRIVE_BACKUP_FOLDER_NAME = 'WebTechnoz CRM Backups';
const CRM_DRIVE_SOURCE = 'webtechnoz_crm_backup';

// ============================================================================
// STRICTLY IN-MEMORY OAUTH ACCESS TOKEN STORE
// Per security policy, Google OAuth access tokens are NEVER persisted in
// localStorage or sessionStorage and are automatically cleared on sign-out.
// ============================================================================
let inMemoryDriveToken: string | null = null;
let inMemoryDriveEmail: string | null = null;
const driveListeners = new Set<() => void>();

function notifyDriveListeners() {
  driveListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore subscriber errors
    }
  });
}

try {
  onAuthStateChanged(auth, (user) => {
    if (!user && inMemoryDriveToken) {
      inMemoryDriveToken = null;
      inMemoryDriveEmail = null;
      notifyDriveListeners();
    }
  });
} catch {
  // Ignore if auth listener cannot attach
}

export function setInMemoryDriveToken(token: string | null, email?: string | null): void {
  inMemoryDriveToken = token || null;
  if (token) {
    inMemoryDriveEmail = email || auth.currentUser?.email || inMemoryDriveEmail;
  } else {
    inMemoryDriveEmail = null;
  }
  notifyDriveListeners();
}

export function getInMemoryDriveToken(): string | null {
  return inMemoryDriveToken;
}

export function getInMemoryDriveEmail(): string | null {
  return inMemoryDriveEmail;
}

export function isGoogleDriveConnected(): boolean {
  return Boolean(inMemoryDriveToken);
}

export function disconnectGoogleDriveMemory(): void {
  inMemoryDriveToken = null;
  inMemoryDriveEmail = null;
  notifyDriveListeners();
}

export function subscribeGoogleDriveAuth(listener: () => void): () => void {
  driveListeners.add(listener);
  return () => {
    driveListeners.delete(listener);
  };
}

export interface DriveBackupFileItem {
  id: string;
  name: string;
  sizeBytes: number;
  createdTime: string;
  modifiedTime?: string;
  webViewLink?: string;
  dateKey?: string;
  backupType?: 'auto' | 'manual' | 'pre_restore';
  backupId?: string;
}

function formatDriveError(status: number, bodyText: string): Error {
  if (status === 401) {
    disconnectGoogleDriveMemory();
    return new Error('Google Drive session expired. Please reconnect Google Drive to continue.');
  }
  if (status === 403) {
    return new Error('Google Drive permission denied. Please reconnect and allow Drive file access.');
  }
  try {
    const parsed = JSON.parse(bodyText);
    const msg = parsed?.error?.message;
    if (msg) return new Error(`Google Drive error: ${msg}`);
  } catch {
    // ignore JSON parse error
  }
  return new Error(`Google Drive request failed (HTTP ${status}).`);
}

/**
 * Connects Google Drive (preserving Calendar scope so both features share one sign-in).
 * Token is kept strictly in memory only.
 */
export async function connectGoogleDriveBackup(options?: {
  loginHint?: string;
  forceAccountPicker?: boolean;
  onCalendarToken?: (token: string, email: string | null) => void;
}): Promise<{ accessToken: string; email: string | null; folderId: string }> {
  const provider = new GoogleAuthProvider();
  provider.addScope(GOOGLE_CALENDAR_SCOPE_REF);
  provider.addScope(GOOGLE_DRIVE_FILE_SCOPE);

  const customParams: Record<string, string> = {};
  if (options?.loginHint && !options?.forceAccountPicker) {
    customParams.login_hint = options.loginHint;
  } else {
    customParams.prompt = 'select_account';
  }
  provider.setCustomParameters(customParams);

  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken;

  if (!accessToken) {
    throw new Error('Google Drive permission was not granted. Please allow Drive access and try again.');
  }

  const email = result.user?.email || options?.loginHint || null;
  setInMemoryDriveToken(accessToken, email);
  if (options?.onCalendarToken) {
    options.onCalendarToken(accessToken, email);
  }

  // Ensure backup folder exists right away
  const folderId = await ensureDriveBackupFolder(accessToken);

  // Persist ONLY non-sensitive folder ID & linked email (never tokens)
  await updateCompanySettings({
    googleDriveBackupFolderId: folderId,
    googleDriveBackupEmail: email || '',
    googleDriveBackupLinkedAt: new Date().toISOString(),
  }).catch(() => {});

  return { accessToken, email, folderId };
}

export async function unlinkGoogleDriveBackup(): Promise<void> {
  disconnectGoogleDriveMemory();
  await updateCompanySettings({
    googleDriveBackupEmail: '',
    googleDriveBackupLinkedAt: '',
  }).catch(() => {});
}

export function useGoogleDriveBackupAuth() {
  const [, setVersion] = useState(0);
  const [connecting, setConnecting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    return subscribeGoogleDriveAuth(() => {
      setVersion((v) => v + 1);
    });
  }, []);

  const connect = useCallback(
    async (options?: {
      loginHint?: string;
      forceAccountPicker?: boolean;
      onCalendarToken?: (token: string, email: string | null) => void;
    }): Promise<boolean> => {
      setConnecting(true);
      setAuthError(null);
      try {
        await connectGoogleDriveBackup(options);
        return true;
      } catch (err: any) {
        const code = err?.code || '';
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
          setAuthError('Sign-in popup was closed before completing Google Drive connection.');
        } else if (code === 'auth/popup-blocked') {
          setAuthError('Browser blocked the Google sign-in popup. Please allow popups and try again.');
        } else {
          setAuthError(err?.message || 'Unable to connect Google Drive. Please try again.');
        }
        return false;
      } finally {
        setConnecting(false);
      }
    },
    []
  );

  const disconnect = useCallback(async () => {
    setAuthError(null);
    await unlinkGoogleDriveBackup();
  }, []);

  return {
    isConnected: isGoogleDriveConnected(),
    accountEmail: getInMemoryDriveEmail(),
    connecting,
    authError,
    clearError: () => setAuthError(null),
    connect,
    disconnect,
  };
}

/**
 * Finds or creates the dedicated "WebTechnoz CRM Backups" folder inside Google Drive.
 */
export async function ensureDriveBackupFolder(
  accessToken: string,
  preferredFolderId?: string
): Promise<string> {
  if (preferredFolderId) {
    const checkRes = await fetch(
      `${DRIVE_API_BASE}/files/${encodeURIComponent(preferredFolderId)}?fields=id,name,trashed,mimeType`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (checkRes.ok) {
      const folder = await checkRes.json();
      if (folder?.id && !folder.trashed && folder.mimeType === 'application/vnd.google-apps.folder') {
        return folder.id;
      }
    } else if (checkRes.status === 401) {
      throw formatDriveError(401, await checkRes.text());
    }
  }

  const query = encodeURIComponent(
    `name = '${DRIVE_BACKUP_FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  const searchRes = await fetch(
    `${DRIVE_API_BASE}/files?q=${query}&fields=files(id,name)&pageSize=10`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!searchRes.ok) {
    throw formatDriveError(searchRes.status, await searchRes.text());
  }
  const searchData = await searchRes.json();
  if (Array.isArray(searchData.files) && searchData.files.length > 0 && searchData.files[0].id) {
    return searchData.files[0].id;
  }

  // Create dedicated backup folder
  const createRes = await fetch(`${DRIVE_API_BASE}/files?fields=id,name`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: DRIVE_BACKUP_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
      appProperties: {
        source: CRM_DRIVE_SOURCE,
      },
    }),
  });
  if (!createRes.ok) {
    throw formatDriveError(createRes.status, await createRes.text());
  }
  const created = await createRes.json();
  if (!created?.id) {
    throw new Error('Failed to create Google Drive backup folder.');
  }
  return created.id;
}

/**
 * Uploads a full JSON snapshot backup file to Google Drive inside the dedicated backup folder.
 */
export async function uploadBackupToGoogleDrive(
  snapshot: FullDatabaseSnapshot,
  meta: Pick<DatabaseBackupMeta, 'id' | 'dateKey' | 'backupType'>,
  options?: {
    accessToken?: string;
    preferredFolderId?: string;
  }
): Promise<{
  driveFileId: string;
  driveFileName: string;
  driveWebViewLink: string;
  driveUploadedAt: string;
  folderId: string;
}> {
  const token = options?.accessToken || getInMemoryDriveToken();
  if (!token) {
    throw new Error('Google Drive is not connected in this session.');
  }

  const folderId = await ensureDriveBackupFolder(token, options?.preferredFolderId);
  const typeTag =
    meta.backupType === 'auto'
      ? 'Daily'
      : meta.backupType === 'pre_restore'
      ? 'PreRestore'
      : 'Manual';
  const timeStampPart = new Date().toISOString().replace(/[:.]/g, '-').slice(11, 19);
  const fileName =
    meta.backupType === 'auto'
      ? `WebTechnoz_CRM_Backup_${meta.dateKey}_${typeTag}.json`
      : `WebTechnoz_CRM_Backup_${meta.dateKey}_${typeTag}_${timeStampPart}.json`;

  const metadata = {
    name: fileName,
    mimeType: 'application/json',
    parents: [folderId],
    appProperties: {
      source: CRM_DRIVE_SOURCE,
      backupId: meta.id,
      dateKey: meta.dateKey,
      backupType: meta.backupType,
    },
  };

  const jsonBody = JSON.stringify(snapshot);
  const boundary = `wt_crm_backup_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${jsonBody}\r\n` +
    `--${boundary}--`;

  const uploadRes = await fetch(
    `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,size,createdTime,webViewLink`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );

  if (!uploadRes.ok) {
    throw formatDriveError(uploadRes.status, await uploadRes.text());
  }

  const uploaded = await uploadRes.json();
  return {
    driveFileId: uploaded.id,
    driveFileName: uploaded.name || fileName,
    driveWebViewLink:
      uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
    driveUploadedAt: new Date().toISOString(),
    folderId,
  };
}

/**
 * Lists all WebTechnoz CRM backup JSON files stored inside the Google Drive backup folder.
 */
export async function listDriveBackups(options?: {
  accessToken?: string;
  preferredFolderId?: string;
}): Promise<{ folderId: string; files: DriveBackupFileItem[] }> {
  const token = options?.accessToken || getInMemoryDriveToken();
  if (!token) {
    throw new Error('Google Drive is not connected in this session.');
  }

  const folderId = await ensureDriveBackupFolder(token, options?.preferredFolderId);
  const query = encodeURIComponent(
    `'${folderId}' in parents and trashed = false and mimeType = 'application/json'`
  );
  const fields = encodeURIComponent(
    'files(id,name,size,createdTime,modifiedTime,webViewLink,appProperties)'
  );
  const res = await fetch(
    `${DRIVE_API_BASE}/files?q=${query}&orderBy=createdTime%20desc&pageSize=100&fields=${fields}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok) {
    throw formatDriveError(res.status, await res.text());
  }
  const data = await res.json();
  const files: DriveBackupFileItem[] = (Array.isArray(data.files) ? data.files : []).map(
    (f: any) => {
      const dateMatch = typeof f.name === 'string' ? f.name.match(/(\d{4}-\d{2}-\d{2})/) : null;
      return {
        id: f.id,
        name: f.name,
        sizeBytes: Number(f.size || 0),
        createdTime: f.createdTime || f.modifiedTime || new Date().toISOString(),
        modifiedTime: f.modifiedTime,
        webViewLink: f.webViewLink || `https://drive.google.com/file/d/${f.id}/view`,
        dateKey: f.appProperties?.dateKey || (dateMatch ? dateMatch[1] : undefined),
        backupType: f.appProperties?.backupType as DriveBackupFileItem['backupType'],
        backupId: f.appProperties?.backupId,
      };
    }
  );
  return { folderId, files };
}

/**
 * Downloads and parses a backup JSON file from Google Drive.
 */
export async function downloadBackupFromGoogleDrive(
  fileId: string,
  accessToken?: string
): Promise<FullDatabaseSnapshot> {
  const token = accessToken || getInMemoryDriveToken();
  if (!token) {
    throw new Error('Google Drive is not connected in this session.');
  }

  const res = await fetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw formatDriveError(res.status, await res.text());
  }
  const text = await res.text();
  const parsed = JSON.parse(text);
  if (!parsed || !parsed.collections) {
    throw new Error('The selected Google Drive file is not a valid CRM backup snapshot.');
  }
  return parsed;
}

/**
 * Deletes a single backup file from Google Drive.
 * Caller MUST present an explicit user confirmation dialog before invoking!
 */
export async function deleteDriveBackupFile(
  fileId: string,
  accessToken?: string
): Promise<void> {
  const token = accessToken || getInMemoryDriveToken();
  if (!token) {
    throw new Error('Google Drive is not connected in this session.');
  }

  const res = await fetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok && res.status !== 204 && res.status !== 404) {
    throw formatDriveError(res.status, await res.text());
  }
}
