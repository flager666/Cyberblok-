export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number | null;
  modifiedTime: string | null;
  parents?: string[];
}

export interface DriveFolderItem {
  id: string;
  name: string;
  modifiedTime: string | null;
}

export class DriveAuthExpiredError extends Error {
  constructor(message = 'Sesja Dysku Google wygasła. Zaloguj się ponownie.') {
    super(message);
    this.name = 'DriveAuthExpiredError';
  }
}

const DRIVE_FILES_ENDPOINT = 'https://www.googleapis.com/drive/v3/files';

function escapeDriveQueryValue(input: string): string {
  return input.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

async function driveJsonFetch<T>(url: string, accessToken: string): Promise<T> {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });

  if (res.status === 401 || res.status === 403) {
    throw new DriveAuthExpiredError(
      res.status === 401
        ? 'Token dostępu do Dysku Google wygasł. Kliknij „Zaloguj się przez Google”, aby odnowić dostęp.'
        : 'Brak uprawnień do odczytu plików z Dysku Google (403). Zaloguj się ponownie i nadaj uprawnienia Dysku.'
    );
  }

  if (!res.ok) {
    let detail = '';
    try {
      const errBody = (await res.json()) as { error?: { message?: string } };
      detail = errBody?.error?.message ?? '';
    } catch {
      // ignore non-json error body
    }
    throw new Error(
      detail
        ? `Błąd Google Drive API (${res.status}): ${detail}`
        : `Błąd Google Drive API (${res.status}).`
    );
  }

  return (await res.json()) as T;
}

/**
 * Finds the user's "3d model" folder (case-insensitive) on Google Drive,
 * returning the best matching folder first (exact "3d model" match prioritized).
 */
export async function find3DModelFolders(accessToken: string): Promise<DriveFolderItem[]> {
  const q =
    "mimeType = 'application/vnd.google-apps.folder' and trashed = false and (name contains '3d model' or name contains '3D model' or name contains '3D Model' or name contains '3d')";
  const params = new URLSearchParams({
    q,
    fields: 'files(id,name,modifiedTime)',
    orderBy: 'modifiedTime desc',
    pageSize: '25',
    includeItemsFromAllDrives: 'true',
    supportsAllDrives: 'true',
  });

  const data = await driveJsonFetch<{
    files?: Array<{ id: string; name: string; modifiedTime?: string }>;
  }>(`${DRIVE_FILES_ENDPOINT}?${params.toString()}`, accessToken);

  const folders = (data.files ?? []).map((f) => ({
    id: f.id,
    name: f.name,
    modifiedTime: f.modifiedTime ?? null,
  }));

  // Prioritize exact match "3d model", then startsWith "3d model", then contains "3d model"
  folders.sort((a, b) => {
    const score = (name: string) => {
      const lower = name.trim().toLowerCase();
      if (lower === '3d model') return 0;
      if (lower === '3d models') return 1;
      if (lower.includes('3d model')) return 2;
      return 3;
    };
    return score(a.name) - score(b.name);
  });

  return folders;
}

/**
 * Lists .glb and .gltf 3D model files either inside a specific folder
 * or across the entire Google Drive, with optional filename search.
 */
export async function listDrive3DModels(
  accessToken: string,
  options: {
    folderId?: string | null;
    searchQuery?: string;
    includeAllFilesInFolder?: boolean;
  } = {}
): Promise<DriveFileItem[]> {
  const clauses: string[] = ['trashed = false', "mimeType != 'application/vnd.google-apps.folder'"];

  if (options.folderId) {
    clauses.push(`'${escapeDriveQueryValue(options.folderId)}' in parents`);
  }

  if (!options.includeAllFilesInFolder) {
    clauses.push(
      "(name contains '.glb' or name contains '.GLB' or name contains '.gltf' or name contains '.GLTF' or mimeType = 'model/gltf-binary' or mimeType = 'model/gltf+json')"
    );
  }

  const trimmedSearch = options.searchQuery?.trim();
  if (trimmedSearch) {
    clauses.push(`name contains '${escapeDriveQueryValue(trimmedSearch)}'`);
  }

  const params = new URLSearchParams({
    q: clauses.join(' and '),
    fields: 'files(id,name,mimeType,size,modifiedTime,parents)',
    orderBy: 'modifiedTime desc',
    pageSize: '60',
    includeItemsFromAllDrives: 'true',
    supportsAllDrives: 'true',
  });

  const data = await driveJsonFetch<{
    files?: Array<{
      id: string;
      name: string;
      mimeType: string;
      size?: string;
      modifiedTime?: string;
      parents?: string[];
    }>;
  }>(`${DRIVE_FILES_ENDPOINT}?${params.toString()}`, accessToken);

  return (data.files ?? [])
    .filter((f) => {
      if (options.includeAllFilesInFolder) {
        const lower = f.name.toLowerCase();
        return (
          lower.endsWith('.glb') ||
          lower.endsWith('.gltf') ||
          f.mimeType === 'model/gltf-binary' ||
          f.mimeType === 'model/gltf+json'
        );
      }
      return true;
    })
    .map((f) => ({
      id: f.id,
      name: f.name,
      mimeType: f.mimeType,
      sizeBytes: f.size ? Number(f.size) : null,
      modifiedTime: f.modifiedTime ?? null,
      parents: f.parents,
    }));
}

/**
 * Downloads the raw binary bytes of a .glb / .gltf file from Google Drive.
 */
export async function downloadDriveModelBuffer(
  accessToken: string,
  fileId: string
): Promise<ArrayBuffer> {
  const url = `${DRIVE_FILES_ENDPOINT}/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (res.status === 401 || res.status === 403) {
    throw new DriveAuthExpiredError(
      'Sesja Dysku Google wygasła lub brak dostępu do pliku. Zaloguj się ponownie.'
    );
  }

  if (!res.ok) {
    throw new Error(`Nie udało się pobrać pliku z Dysku Google (kod HTTP ${res.status}).`);
  }

  return await res.arrayBuffer();
}

export function formatDriveFileSize(sizeBytes: number | null): string {
  if (sizeBytes === null || !Number.isFinite(sizeBytes)) return '—';
  if (sizeBytes < 1024) return `${sizeBytes} B`;
  if (sizeBytes < 1024 * 1024) return `${(sizeBytes / 1024).toFixed(1)} KB`;
  return `${(sizeBytes / (1024 * 1024)).toFixed(2)} MB`;
}
