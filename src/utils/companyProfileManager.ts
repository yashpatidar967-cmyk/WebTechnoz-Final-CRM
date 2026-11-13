/**
 * Company Profile Manager
 * Manages the default 10-page WebTechnoz company profile PDF and allows
 * users to preview, download, and change/replace the profile document down the line.
 */

export interface CompanyProfileInfo {
  fileName: string;
  fileSize: number;
  fileSizeFormatted: string;
  url: string;
  isCustom: boolean;
  pageCount: number;
  lastUpdated?: string;
}

const DEFAULT_PROFILE_FILENAME = 'Company_Profile_-_WebTechnoz.pdf';
const DEFAULT_PROFILE_URL = '/Company_Profile_-_WebTechnoz.pdf';
const DEFAULT_PROFILE_SIZE = 1278416; // ~1.22 MB

const STORAGE_KEY_CUSTOM_PROFILE = 'crm_custom_company_profile';

/**
 * Retrieves the currently active company profile (either the custom uploaded one or default WebTechnoz profile).
 */
export function getActiveCompanyProfile(): CompanyProfileInfo {
  try {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(STORAGE_KEY_CUSTOM_PROFILE);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && parsed.fileName && (parsed.url || parsed.dataUrl)) {
          return {
            fileName: parsed.fileName,
            fileSize: parsed.fileSize || DEFAULT_PROFILE_SIZE,
            fileSizeFormatted: formatFileSize(parsed.fileSize || DEFAULT_PROFILE_SIZE),
            url: parsed.dataUrl || parsed.url || DEFAULT_PROFILE_URL,
            isCustom: true,
            pageCount: parsed.pageCount || 10,
            lastUpdated: parsed.lastUpdated,
          };
        }
      }
    }
  } catch (err) {
    console.warn('Failed to parse custom company profile from storage', err);
  }

  return {
    fileName: DEFAULT_PROFILE_FILENAME,
    fileSize: DEFAULT_PROFILE_SIZE,
    fileSizeFormatted: '1.2 MB',
    url: DEFAULT_PROFILE_URL,
    isCustom: false,
    pageCount: 10,
  };
}

/**
 * Saves a new custom company profile file uploaded by the user.
 */
export async function saveCustomCompanyProfile(
  file: File
): Promise<CompanyProfileInfo> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const dataUrl = reader.result as string;
        const profileInfo: CompanyProfileInfo = {
          fileName: file.name,
          fileSize: file.size,
          fileSizeFormatted: formatFileSize(file.size),
          url: dataUrl,
          isCustom: true,
          pageCount: 10,
          lastUpdated: new Date().toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          }),
        };

        if (typeof window !== 'undefined') {
          // If the file is very large for localStorage, we store metadata and attempt dataUrl
          try {
            localStorage.setItem(
              STORAGE_KEY_CUSTOM_PROFILE,
              JSON.stringify({
                fileName: file.name,
                fileSize: file.size,
                dataUrl,
                lastUpdated: profileInfo.lastUpdated,
              })
            );
          } catch (storageErr) {
            console.warn('Local storage quota reached for full PDF data, storing basic ref', storageErr);
            localStorage.setItem(
              STORAGE_KEY_CUSTOM_PROFILE,
              JSON.stringify({
                fileName: file.name,
                fileSize: file.size,
                url: DEFAULT_PROFILE_URL,
                lastUpdated: profileInfo.lastUpdated,
              })
            );
          }
        }

        resolve(profileInfo);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = (error) => reject(error);
    reader.readAsDataURL(file);
  });
}

/**
 * Resets the company profile back to the default 10-page WebTechnoz profile.
 */
export function resetCompanyProfileToDefault(): CompanyProfileInfo {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(STORAGE_KEY_CUSTOM_PROFILE);
  }
  return getActiveCompanyProfile();
}

/**
 * Fetches the active company profile as a binary Blob suitable for downloads and attachment operations.
 */
export async function getCompanyProfileBlob(): Promise<{ blob: Blob; fileName: string }> {
  const profile = getActiveCompanyProfile();

  // If dataUrl
  if (profile.url.startsWith('data:')) {
    const response = await fetch(profile.url);
    const blob = await response.blob();
    return { blob, fileName: profile.fileName };
  }

  // Fetch from static asset path
  try {
    const response = await fetch(profile.url);
    if (!response.ok) {
      throw new Error(`Failed to fetch profile: ${response.statusText}`);
    }
    const blob = await response.blob();
    return { blob, fileName: profile.fileName };
  } catch (err) {
    console.warn('Fetch from url failed, trying direct public path', err);
    const fallbackResponse = await fetch(DEFAULT_PROFILE_URL);
    const blob = await fallbackResponse.blob();
    return { blob, fileName: DEFAULT_PROFILE_FILENAME };
  }
}

/**
 * Immediately downloads the company profile PDF into the user's browser download shelf
 * synchronously so it is never blocked by popup or gesture blockers.
 */
export function downloadCompanyProfilePdf(): string {
  const profile = getActiveCompanyProfile();
  try {
    const a = document.createElement('a');
    a.href = profile.url || DEFAULT_PROFILE_URL;
    a.download = profile.fileName || DEFAULT_PROFILE_FILENAME;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return profile.fileName;
  } catch (err) {
    console.warn('Direct synchronous download failed, falling back to blob', err);
    // Fallback: trigger async blob download
    getCompanyProfileBlob().then(({ blob, fileName }) => {
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
    });
    return profile.fileName;
  }
}

/**
 * Returns a File object representing the company profile PDF for Web Share API.
 */
export async function getCompanyProfileFile(): Promise<File> {
  const { blob, fileName } = await getCompanyProfileBlob();
  return new File([blob], fileName, { type: 'application/pdf' });
}


/**
 * Formats byte size into human readable string.
 */
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
