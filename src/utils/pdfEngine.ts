import {
  PDFDocument,
  StandardFonts,
  degrees,
  rgb,
  type PDFFont,
  type PDFImage,
} from 'pdf-lib';
import JSZip from 'jszip';
import type {
  ImageMargin,
  ImageOrientation,
  ImagePageSize,
  LoadedPdfFile,
  PageNumberOptions,
  PdfFontChoice,
  SplitMode,
  TextAnnotation,
  WatermarkOptions,
  WatermarkPosition,
} from '../types/pdf';
import {
  hexToRgbNormalized,
  parsePageRange,
  parseSplitGroups,
  stripPdfExtension,
} from './format';

export type ProgressCallback = (percent: number) => void;

async function convertImageBytesToPng(
  bytes: Uint8Array,
  mimeType: string
): Promise<Uint8Array> {
  if (typeof document === 'undefined') {
    throw new Error('Unsupported image format outside browser environment.');
  }
  const blob = new Blob([bytes as BlobPart], { type: mimeType });
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode image for PDF embedding.'));
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');
    ctx.drawImage(img, 0, 0);
    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => {
        if (b) resolve(b);
        else reject(new Error('Failed to convert image to PNG.'));
      }, 'image/png');
    });
    return new Uint8Array(await pngBlob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function embedImageInPdf(
  doc: PDFDocument,
  bytes: Uint8Array,
  mimeType: string
): Promise<PDFImage> {
  const lower = mimeType.toLowerCase();
  if (lower === 'image/png') {
    return doc.embedPng(bytes);
  }
  if (lower === 'image/jpeg' || lower === 'image/jpg') {
    return doc.embedJpg(bytes);
  }
  const pngBytes = await convertImageBytesToPng(bytes, mimeType);
  return doc.embedPng(pngBytes);
}

async function embedStandardFont(
  doc: PDFDocument,
  family: PdfFontChoice,
  bold = false,
  italic = false
): Promise<PDFFont> {
  if (family === 'TimesRoman') {
    if (bold && italic) return doc.embedFont(StandardFonts.TimesRomanBoldItalic);
    if (bold) return doc.embedFont(StandardFonts.TimesRomanBold);
    if (italic) return doc.embedFont(StandardFonts.TimesRomanItalic);
    return doc.embedFont(StandardFonts.TimesRoman);
  }
  if (family === 'Courier') {
    if (bold && italic) return doc.embedFont(StandardFonts.CourierBoldOblique);
    if (bold) return doc.embedFont(StandardFonts.CourierBold);
    if (italic) return doc.embedFont(StandardFonts.CourierOblique);
    return doc.embedFont(StandardFonts.Courier);
  }
  if (bold && italic) return doc.embedFont(StandardFonts.HelveticaBoldOblique);
  if (bold) return doc.embedFont(StandardFonts.HelveticaBold);
  if (italic) return doc.embedFont(StandardFonts.HelveticaOblique);
  return doc.embedFont(StandardFonts.Helvetica);
}

export async function mergePdfs(
  pdfs: LoadedPdfFile[],
  onProgress?: ProgressCallback
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  if (pdfs.length < 2) {
    throw new Error('Select at least 2 PDF files to merge.');
  }
  onProgress?.(5);
  const merged = await PDFDocument.create();

  for (let i = 0; i < pdfs.length; i++) {
    const src = await PDFDocument.load(pdfs[i].bytes);
    const copied = await merged.copyPages(src, src.getPageIndices());
    for (const page of copied) {
      merged.addPage(page);
    }
    onProgress?.(10 + Math.round(((i + 1) / pdfs.length) * 80));
  }

  const bytes = await merged.save({ useObjectStreams: true });
  onProgress?.(100);
  return { bytes, pageCount: merged.getPageCount() };
}

export async function splitPdf(
  pdf: LoadedPdfFile,
  mode: SplitMode,
  options: { interval?: number; rangesText?: string },
  onProgress?: ProgressCallback
): Promise<Array<{ name: string; bytes: Uint8Array; pageCount: number }>> {
  const src = await PDFDocument.load(pdf.bytes);
  const total = src.getPageCount();
  const baseName = stripPdfExtension(pdf.name);

  let groups: Array<{ label: string; indices: number[] }> = [];

  if (mode === 'all') {
    groups = Array.from({ length: total }, (_, i) => ({
      label: `page_${i + 1}`,
      indices: [i],
    }));
  } else if (mode === 'interval') {
    const interval = Math.max(1, Math.floor(options.interval ?? 1));
    if (interval >= total) {
      throw new Error(`Interval must be smaller than total pages (${total}).`);
    }
    for (let start = 0; start < total; start += interval) {
      const end = Math.min(start + interval, total);
      const indices: number[] = [];
      for (let i = start; i < end; i++) indices.push(i);
      groups.push({
        label: start + 1 === end ? `page_${start + 1}` : `pages_${start + 1}-${end}`,
        indices,
      });
    }
  } else {
    groups = parseSplitGroups(options.rangesText ?? '', total).map((g, idx) => ({
      label: `part_${idx + 1}_(${g.label})`,
      indices: g.indices,
    }));
  }

  const outputs: Array<{ name: string; bytes: Uint8Array; pageCount: number }> = [];
  for (let i = 0; i < groups.length; i++) {
    const group = groups[i];
    const out = await PDFDocument.create();
    const copied = await out.copyPages(src, group.indices);
    for (const p of copied) out.addPage(p);
    const bytes = await out.save({ useObjectStreams: true });
    outputs.push({
      name: `${baseName}_${group.label}.pdf`,
      bytes,
      pageCount: out.getPageCount(),
    });
    onProgress?.(Math.round(((i + 1) / groups.length) * 100));
  }

  return outputs;
}

export async function createZipFromPdfs(
  files: Array<{ name: string; bytes: Uint8Array }>
): Promise<Uint8Array> {
  const zip = new JSZip();
  const usedNames = new Set<string>();
  for (const file of files) {
    let candidate = file.name;
    let counter = 2;
    while (usedNames.has(candidate)) {
      candidate = file.name.replace(/\.pdf$/i, `_${counter}.pdf`);
      counter++;
    }
    usedNames.add(candidate);
    zip.file(candidate, file.bytes);
  }
  return zip.generateAsync({ type: 'uint8array' });
}

export async function extractPages(
  pdf: LoadedPdfFile,
  pageIndices: number[],
  onProgress?: ProgressCallback
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  if (pageIndices.length === 0) {
    throw new Error('Select at least one page to extract.');
  }
  onProgress?.(20);
  const src = await PDFDocument.load(pdf.bytes);
  const total = src.getPageCount();
  for (const idx of pageIndices) {
    if (idx < 0 || idx >= total) {
      throw new Error(`Page ${idx + 1} is out of bounds.`);
    }
  }
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, pageIndices);
  for (const p of copied) out.addPage(p);
  onProgress?.(85);
  const bytes = await out.save({ useObjectStreams: true });
  onProgress?.(100);
  return { bytes, pageCount: out.getPageCount() };
}

export async function deletePages(
  pdf: LoadedPdfFile,
  indicesToDelete: number[],
  onProgress?: ProgressCallback
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  const deleteSet = new Set(indicesToDelete);
  if (deleteSet.size === 0) {
    throw new Error('Select at least one page to delete.');
  }
  const src = await PDFDocument.load(pdf.bytes);
  const total = src.getPageCount();
  const keepIndices = Array.from({ length: total }, (_, i) => i).filter(
    (i) => !deleteSet.has(i)
  );
  if (keepIndices.length === 0) {
    throw new Error('Cannot delete every page. At least 1 page must remain.');
  }
  onProgress?.(35);
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, keepIndices);
  for (const p of copied) out.addPage(p);
  onProgress?.(85);
  const bytes = await out.save({ useObjectStreams: true });
  onProgress?.(100);
  return { bytes, pageCount: out.getPageCount() };
}

export async function reorderPages(
  pdf: LoadedPdfFile,
  newOrderIndices: number[],
  onProgress?: ProgressCallback
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  if (newOrderIndices.length === 0) {
    throw new Error('No pages to reorder.');
  }
  onProgress?.(25);
  const src = await PDFDocument.load(pdf.bytes);
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, newOrderIndices);
  for (const p of copied) out.addPage(p);
  onProgress?.(85);
  const bytes = await out.save({ useObjectStreams: true });
  onProgress?.(100);
  return { bytes, pageCount: out.getPageCount() };
}

export async function rotatePages(
  pdf: LoadedPdfFile,
  rotationsByPage: Record<number, number>,
  onProgress?: ProgressCallback
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  onProgress?.(20);
  const doc = await PDFDocument.load(pdf.bytes);
  const pages = doc.getPages();
  pages.forEach((page, idx) => {
    const delta = rotationsByPage[idx] ?? 0;
    if (delta !== 0) {
      const current = page.getRotation().angle;
      const nextAngle = (((current + delta) % 360) + 360) % 360;
      page.setRotation(degrees(nextAngle));
    }
  });
  onProgress?.(85);
  const bytes = await doc.save({ useObjectStreams: true });
  onProgress?.(100);
  return { bytes, pageCount: doc.getPageCount() };
}

function getWatermarkCoordinates(
  position: WatermarkPosition,
  pageWidth: number,
  pageHeight: number,
  itemWidth: number,
  itemHeight: number,
  margin = 36
): Array<{ x: number; y: number }> {
  switch (position) {
    case 'top-left':
      return [{ x: margin, y: pageHeight - margin - itemHeight }];
    case 'top-right':
      return [{ x: Math.max(margin, pageWidth - margin - itemWidth), y: pageHeight - margin - itemHeight }];
    case 'bottom-left':
      return [{ x: margin, y: margin }];
    case 'bottom-right':
      return [{ x: Math.max(margin, pageWidth - margin - itemWidth), y: margin }];
    case 'tile': {
      const coords: Array<{ x: number; y: number }> = [];
      const stepX = Math.max(itemWidth + 80, pageWidth / 3);
      const stepY = Math.max(itemHeight + 80, pageHeight / 4);
      for (let x = 40; x < pageWidth; x += stepX) {
        for (let y = 40; y < pageHeight; y += stepY) {
          coords.push({ x, y });
        }
      }
      return coords.length ? coords : [{ x: pageWidth / 2 - itemWidth / 2, y: pageHeight / 2 - itemHeight / 2 }];
    }
    case 'diagonal':
    case 'center':
    default:
      return [{ x: pageWidth / 2 - itemWidth / 2, y: pageHeight / 2 - itemHeight / 2 }];
  }
}

export async function applyWatermark(
  pdf: LoadedPdfFile,
  options: WatermarkOptions,
  onProgress?: ProgressCallback
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  onProgress?.(10);
  const doc = await PDFDocument.load(pdf.bytes);
  const pages = doc.getPages();
  const targetIndices = parsePageRange(options.pageRange || 'all', pages.length);

  if (options.mode === 'text') {
    const text = options.text.trim();
    if (!text) {
      throw new Error('Enter watermark text before applying.');
    }
    const font = await doc.embedFont(StandardFonts.HelveticaBold);
    const { r, g, b } = hexToRgbNormalized(options.color);
    const angle = options.position === 'diagonal' ? 45 : options.rotation;
    const textWidth = font.widthOfTextAtSize(text, options.fontSize);
    const textHeight = font.heightAtSize(options.fontSize);

    for (let i = 0; i < targetIndices.length; i++) {
      const page = pages[targetIndices[i]];
      const { width, height } = page.getSize();
      const rad = (angle * Math.PI) / 180;
      const positions = getWatermarkCoordinates(
        options.position,
        width,
        height,
        textWidth,
        textHeight
      );

      for (const pos of positions) {
        // Rotate around center of watermark box for center/diagonal
        let drawX = pos.x;
        let drawY = pos.y;
        if (options.position === 'center' || options.position === 'diagonal') {
          const cx = width / 2;
          const cy = height / 2;
          drawX = cx - (textWidth / 2) * Math.cos(rad) + (textHeight / 3) * Math.sin(rad);
          drawY = cy - (textWidth / 2) * Math.sin(rad) - (textHeight / 3) * Math.cos(rad);
        }
        page.drawText(text, {
          x: drawX,
          y: drawY,
          size: options.fontSize,
          font,
          color: rgb(r, g, b),
          opacity: options.opacity,
          rotate: degrees(angle),
        });
      }
      onProgress?.(15 + Math.round(((i + 1) / targetIndices.length) * 75));
    }
  } else {
    const embedded = await embedImageInPdf(doc, options.imageBytes, options.imageMime);
    const dims = embedded.scale(1);
    const angle = options.position === 'diagonal' ? 35 : options.rotation;

    for (let i = 0; i < targetIndices.length; i++) {
      const page = pages[targetIndices[i]];
      const { width, height } = page.getSize();
      const targetW = width * options.scale;
      const targetH = targetW * (dims.height / dims.width);

      const positions = getWatermarkCoordinates(
        options.position,
        width,
        height,
        targetW,
        targetH
      );

      for (const pos of positions) {
        page.drawImage(embedded, {
          x: pos.x,
          y: pos.y,
          width: targetW,
          height: targetH,
          opacity: options.opacity,
          rotate: degrees(angle),
        });
      }
      onProgress?.(15 + Math.round(((i + 1) / targetIndices.length) * 75));
    }
  }

  const bytes = await doc.save({ useObjectStreams: true });
  onProgress?.(100);
  return { bytes, pageCount: doc.getPageCount() };
}

export async function addPageNumbers(
  pdf: LoadedPdfFile,
  options: PageNumberOptions,
  onProgress?: ProgressCallback
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  onProgress?.(10);
  const doc = await PDFDocument.load(pdf.bytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const total = pages.length;
  const { r, g, b } = hexToRgbNormalized(options.color);

  pages.forEach((page, index) => {
    if (options.skipFirstPage && index === 0) return;
    const displayNum = options.startNumber + (options.skipFirstPage ? index - 1 : index);
    const displayTotal = options.startNumber + total - 1 - (options.skipFirstPage ? 1 : 0);

    let label: string;
    switch (options.format) {
      case 'n-of-total':
        label = `${displayNum} / ${displayTotal}`;
        break;
      case 'page-n':
        label = `Page ${displayNum}`;
        break;
      case 'page-n-of-total':
        label = `Page ${displayNum} of ${displayTotal}`;
        break;
      case 'n':
      default:
        label = `${displayNum}`;
    }

    const { width, height } = page.getSize();
    const textWidth = font.widthOfTextAtSize(label, options.fontSize);
    const margin = options.margin;

    let x = width / 2 - textWidth / 2;
    if (options.position.endsWith('left')) x = margin;
    if (options.position.endsWith('right')) x = Math.max(margin, width - margin - textWidth);

    const y = options.position.startsWith('top')
      ? height - margin - options.fontSize
      : margin;

    page.drawText(label, {
      x,
      y,
      size: options.fontSize,
      font,
      color: rgb(r, g, b),
    });
    onProgress?.(15 + Math.round(((index + 1) / total) * 75));
  });

  const bytes = await doc.save({ useObjectStreams: true });
  onProgress?.(100);
  return { bytes, pageCount: total };
}

export async function addTextAnnotations(
  pdf: LoadedPdfFile,
  annotations: TextAnnotation[],
  onProgress?: ProgressCallback
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  if (annotations.length === 0) {
    throw new Error('Add at least one text element to the PDF.');
  }
  onProgress?.(15);
  const doc = await PDFDocument.load(pdf.bytes);
  const pages = doc.getPages();
  const fontCache = new Map<string, PDFFont>();

  for (let i = 0; i < annotations.length; i++) {
    const ann = annotations[i];
    if (!ann.text.trim()) continue;
    const page = pages[ann.pageIndex];
    if (!page) continue;

    const fontKey = `${ann.fontFamily}-${ann.bold}-${ann.italic}`;
    let font = fontCache.get(fontKey);
    if (!font) {
      font = await embedStandardFont(doc, ann.fontFamily, ann.bold, ann.italic);
      fontCache.set(fontKey, font);
    }

    const { width, height } = page.getSize();
    const { r, g, b } = hexToRgbNormalized(ann.color);
    const lines = ann.text.split(/\r?\n/);
    const lineHeight = ann.fontSize * 1.2;

    const startX = Math.max(8, Math.min(width - 20, ann.xRatio * width));
    // PDF y=0 is bottom; top-left yRatio converts to baseline y from bottom
    const startY = Math.max(
      ann.fontSize,
      Math.min(height - ann.fontSize, height - ann.yRatio * height - ann.fontSize * 0.85)
    );

    lines.forEach((line, lineIdx) => {
      if (!line) return;
      page.drawText(line, {
        x: startX,
        y: Math.max(6, startY - lineIdx * lineHeight),
        size: ann.fontSize,
        font,
        color: rgb(r, g, b),
        opacity: ann.opacity,
      });
    });

    onProgress?.(20 + Math.round(((i + 1) / annotations.length) * 70));
  }

  const bytes = await doc.save({ useObjectStreams: true });
  onProgress?.(100);
  return { bytes, pageCount: pages.length };
}

export async function compressPdfLossless(
  pdf: LoadedPdfFile,
  onProgress?: ProgressCallback
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  onProgress?.(20);
  const src = await PDFDocument.load(pdf.bytes);
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, src.getPageIndices());
  for (const page of copied) {
    out.addPage(page);
  }
  onProgress?.(70);
  const bytes = await out.save({
    useObjectStreams: true,
    addDefaultPage: false,
    objectsPerTick: 100,
  });
  onProgress?.(100);
  return { bytes, pageCount: out.getPageCount() };
}

export async function buildPdfFromImages(
  images: Array<{
    bytes: Uint8Array;
    mimeType: string;
    width: number;
    height: number;
  }>,
  options: {
    pageSize: ImagePageSize;
    orientation: ImageOrientation;
    margin: ImageMargin;
  },
  onProgress?: ProgressCallback
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  if (images.length === 0) {
    throw new Error('Add at least one image to convert.');
  }
  const doc = await PDFDocument.create();
  const marginPt =
    options.margin === 'none' ? 0 : options.margin === 'small' ? 24 : 48;

  for (let i = 0; i < images.length; i++) {
    const item = images[i];
    const embedded = await embedImageInPdf(doc, item.bytes, item.mimeType);
    const imgW = embedded.width;
    const imgH = embedded.height;

    let pageW: number;
    let pageH: number;

    if (options.pageSize === 'fit') {
      pageW = imgW + marginPt * 2;
      pageH = imgH + marginPt * 2;
    } else {
      // Standard PDF points (72 dpi): A4 = 595.28 x 841.89, Letter = 612 x 792
      const baseW = options.pageSize === 'a4' ? 595.28 : 612;
      const baseH = options.pageSize === 'a4' ? 841.89 : 792;
      const isLandscape =
        options.orientation === 'landscape' ||
        (options.orientation === 'auto' && imgW > imgH);
      pageW = isLandscape ? baseH : baseW;
      pageH = isLandscape ? baseW : baseH;
    }

    const page = doc.addPage([pageW, pageH]);
    const availW = Math.max(10, pageW - marginPt * 2);
    const availH = Math.max(10, pageH - marginPt * 2);
    const scale = Math.min(availW / imgW, availH / imgH);
    const drawW = imgW * scale;
    const drawH = imgH * scale;
    const drawX = (pageW - drawW) / 2;
    const drawY = (pageH - drawH) / 2;

    page.drawImage(embedded, {
      x: drawX,
      y: drawY,
      width: drawW,
      height: drawH,
    });
    onProgress?.(10 + Math.round(((i + 1) / images.length) * 80));
  }

  const bytes = await doc.save({ useObjectStreams: true });
  onProgress?.(100);
  return { bytes, pageCount: doc.getPageCount() };
}
