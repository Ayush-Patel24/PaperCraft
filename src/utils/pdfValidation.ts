import { PDFDocument } from 'pdf-lib';
import type { LoadedPdfFile } from '../types/pdf';
import { generateId } from './format';

export const MAX_RECOMMENDED_PDF_BYTES = 100 * 1024 * 1024; // 100 MB soft warning
export const MAX_HARD_PDF_BYTES = 250 * 1024 * 1024; // 250 MB hard cap to avoid browser OOM

export const SUPPORTED_IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/bmp',
  'image/gif',
]);

export function hasPdfMagicBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 5) return false;
  // Look for "%PDF-" within first 1024 bytes (some PDFs have leading whitespace/BOM)
  const searchLen = Math.min(bytes.length - 4, 1024);
  for (let i = 0; i <= searchLen; i++) {
    if (
      bytes[i] === 0x25 && // %
      bytes[i + 1] === 0x50 && // P
      bytes[i + 2] === 0x44 && // D
      bytes[i + 3] === 0x46 && // F
      bytes[i + 4] === 0x2d // -
    ) {
      return true;
    }
  }
  return false;
}

export async function validateAndLoadPdf(
  file: File
): Promise<{ pdf: LoadedPdfFile; warning?: string }> {
  if (!file) {
    throw new Error('No file provided.');
  }

  const isPdfName = file.name.toLowerCase().endsWith('.pdf');
  const isPdfMime = file.type === 'application/pdf' || file.type === '';
  if (!isPdfName && !isPdfMime) {
    throw new Error(`"${file.name}" is not a PDF file.`);
  }

  if (file.size === 0) {
    throw new Error(`"${file.name}" is empty (0 bytes).`);
  }

  if (file.size > MAX_HARD_PDF_BYTES) {
    throw new Error(
      `"${file.name}" exceeds the 250 MB browser memory limit.`
    );
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  if (!hasPdfMagicBytes(bytes)) {
    throw new Error(
      `"${file.name}" does not appear to be a valid PDF document.`
    );
  }

  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.toLowerCase().includes('encrypt')) {
      throw new Error(
        `"${file.name}" is password-protected or encrypted. Please unlock it before editing.`
      );
    }
    throw new Error(
      `"${file.name}" could not be parsed. It may be corrupted.`
    );
  }

  const pageCount = doc.getPageCount();
  if (pageCount === 0) {
    throw new Error(`"${file.name}" contains zero pages.`);
  }

  let warning: string | undefined;
  if (file.size > MAX_RECOMMENDED_PDF_BYTES || pageCount > 150) {
    warning = `Large document (${pageCount} pages). Processing happens locally and may take a moment.`;
  }

  return {
    pdf: {
      id: generateId(),
      name: file.name,
      size: file.size,
      pageCount,
      bytes,
      createdAt: Date.now(),
    },
    warning,
  };
}

export function isSupportedImageFile(file: File): boolean {
  if (SUPPORTED_IMAGE_TYPES.has(file.type.toLowerCase())) return true;
  return /\.(png|jpe?g|webp|bmp|gif)$/i.test(file.name);
}

export async function validateAndReadImage(file: File): Promise<{
  bytes: Uint8Array;
  mimeType: string;
  width: number;
  height: number;
  previewUrl: string;
}> {
  if (!isSupportedImageFile(file)) {
    throw new Error(`"${file.name}" is not a supported image format (PNG, JPG, WebP, GIF, BMP).`);
  }
  if (file.size === 0) {
    throw new Error(`"${file.name}" is empty.`);
  }
  if (file.size > 50 * 1024 * 1024) {
    throw new Error(`"${file.name}" is larger than 50 MB.`);
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const mimeType = file.type || (file.name.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg');
  const blob = new Blob([bytes as BlobPart], { type: mimeType });
  const previewUrl = URL.createObjectURL(blob);

  const dims = await new Promise<{ width: number; height: number }>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => {
      URL.revokeObjectURL(previewUrl);
      reject(new Error(`Could not decode image "${file.name}".`));
    };
    img.src = previewUrl;
  });

  return {
    bytes,
    mimeType,
    width: dims.width,
    height: dims.height,
    previewUrl,
  };
}
