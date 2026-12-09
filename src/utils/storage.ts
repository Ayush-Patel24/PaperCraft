import type { RecentFileRecord, ToolId } from '../types/pdf';

const DB_NAME = 'papercraft_workspace_db';
const DB_VERSION = 1;
const STORE_RECENTS = 'recent_files';
const MAX_RECENT_FILES = 15;

const THEME_STORAGE_KEY = 'papercraft_theme';
const TOOL_USAGE_STORAGE_KEY = 'papercraft_tool_usage';

export type ThemeMode = 'light' | 'dark';

export function getSavedTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // ignore storage errors
  }
  return 'light';
}

export function saveTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ignore
  }
}

export function getToolUsageCounts(): Record<string, number> {
  try {
    const raw = localStorage.getItem(TOOL_USAGE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

export function incrementToolUsage(toolId: Exclude<ToolId, 'dashboard'>): Record<string, number> {
  const current = getToolUsageCounts();
  const next = {
    ...current,
    [toolId]: (current[toolId] ?? 0) + 1,
  };
  try {
    localStorage.setItem(TOOL_USAGE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_RECENTS)) {
        const store = db.createObjectStore(STORE_RECENTS, { keyPath: 'id' });
        store.createIndex('processedAt', 'processedAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function loadRecentFiles(): Promise<RecentFileRecord[]> {
  try {
    const db = await openDb();
    return await new Promise<RecentFileRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_RECENTS, 'readonly');
      const store = tx.objectStore(STORE_RECENTS);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as RecentFileRecord[]) ?? [];
        items.sort((a, b) => b.processedAt - a.processedAt);
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveRecentFile(record: RecentFileRecord): Promise<void> {
  // Skip persisting massive >60MB blobs in IndexedDB to respect browser quotas
  if (record.bytes.byteLength > 60 * 1024 * 1024) return;
  try {
    const db = await openDb();
    const existing = await loadRecentFiles();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_RECENTS, 'readwrite');
      const store = tx.objectStore(STORE_RECENTS);
      store.put(record);

      // Trim older records beyond MAX_RECENT_FILES
      const merged = [record, ...existing.filter((r) => r.id !== record.id)].sort(
        (a, b) => b.processedAt - a.processedAt
      );
      for (const overflow of merged.slice(MAX_RECENT_FILES)) {
        store.delete(overflow.id);
      }

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Gracefully ignore storage quota issues
  }
}

export async function deleteRecentFile(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_RECENTS, 'readwrite');
      tx.objectStore(STORE_RECENTS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function clearAllRecentFiles(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_RECENTS, 'readwrite');
      tx.objectStore(STORE_RECENTS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}
