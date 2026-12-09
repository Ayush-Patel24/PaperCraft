export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(2)} MB`;
  const gb = mb / 1024;
  return `${gb.toFixed(2)} GB`;
}

export function formatRelativeTime(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 10) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}h ago`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function stripPdfExtension(filename: string): string {
  return filename.replace(/\.pdf$/i, '');
}

export function ensurePdfExtension(filename: string): string {
  const clean = filename.trim() || 'document';
  return clean.toLowerCase().endsWith('.pdf') ? clean : `${clean}.pdf`;
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Parses a page range string like "1, 3, 5-8" into sorted unique 0-based page indices.
 * Throws descriptive error on invalid input or out-of-range page numbers.
 */
export function parsePageRange(input: string, maxPages: number): number[] {
  const trimmed = input.trim();
  if (!trimmed || trimmed.toLowerCase() === 'all') {
    return Array.from({ length: maxPages }, (_, i) => i);
  }

  const parts = trimmed
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length === 0) {
    throw new Error('Enter at least one page number or range (e.g., 1, 3-5).');
  }

  const selected = new Set<number>();

  for (const part of parts) {
    if (part.includes('-')) {
      const bounds = part.split('-').map((b) => b.trim());
      if (bounds.length !== 2 || !bounds[0] || !bounds[1]) {
        throw new Error(`Invalid page range "${part}". Use format like 2-5.`);
      }
      const start = Number(bounds[0]);
      const end = Number(bounds[1]);
      if (!Number.isInteger(start) || !Number.isInteger(end)) {
        throw new Error(`Invalid numbers in range "${part}".`);
      }
      if (start < 1 || end < 1 || start > maxPages || end > maxPages) {
        throw new Error(`Range "${part}" is outside document bounds (1–${maxPages}).`);
      }
      if (start > end) {
        throw new Error(`Start page cannot exceed end page in "${part}".`);
      }
      for (let p = start; p <= end; p++) {
        selected.add(p - 1);
      }
    } else {
      const pageNum = Number(part);
      if (!Number.isInteger(pageNum)) {
        throw new Error(`Invalid page number "${part}".`);
      }
      if (pageNum < 1 || pageNum > maxPages) {
        throw new Error(`Page ${pageNum} is outside document bounds (1–${maxPages}).`);
      }
      selected.add(pageNum - 1);
    }
  }

  return Array.from(selected).sort((a, b) => a - b);
}

/**
 * Parses split range groups separated by semicolons or commas, e.g. "1-3, 4-6, 7"
 */
export function parseSplitGroups(input: string, maxPages: number): { label: string; indices: number[] }[] {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('Enter page ranges separated by commas (e.g., 1-3, 4-6, 7).');
  }

  const tokens = trimmed
    .split(/[;,]/)
    .map((t) => t.trim())
    .filter(Boolean);

  if (tokens.length === 0) {
    throw new Error('Enter at least one page range.');
  }

  return tokens.map((token) => {
    const indices = parsePageRange(token, maxPages);
    return {
      label: token.replace(/\s+/g, ''),
      indices,
    };
  });
}

export function hexToRgbNormalized(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return { r: 0.2, g: 0.2, b: 0.2 };
  }
  const num = parseInt(full, 16);
  return {
    r: ((num >> 16) & 255) / 255,
    g: ((num >> 8) & 255) / 255,
    b: (num & 255) / 255,
  };
}

export function downloadBlob(bytes: Uint8Array, filename: string, mimeType = 'application/pdf'): void {
  const blob = new Blob([bytes as BlobPart], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
