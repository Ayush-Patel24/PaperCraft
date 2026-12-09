import * as pdfjsLib from 'pdfjs-dist';
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PDFDocument } from 'pdf-lib';
import type { CompressionPreset, LoadedPdfFile } from '../types/pdf';
import type { ProgressCallback } from './pdfEngine';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;

export interface PdfMetadataInfo {
  title?: string;
  author?: string;
  subject?: string;
  creator?: string;
  producer?: string;
  pageDimensions: string;
}

export async function getPdfMetadata(bytes: Uint8Array): Promise<PdfMetadataInfo> {
  try {
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const pages = doc.getPages();
    let pageDimensions = 'Unknown';
    if (pages.length > 0) {
      const { width, height } = pages[0].getSize();
      const wIn = (width / 72).toFixed(1);
      const hIn = (height / 72).toFixed(1);
      pageDimensions = `${Math.round(width)} × ${Math.round(height)} pt (${wIn}" × ${hIn}")`;
    }
    return {
      title: doc.getTitle() || undefined,
      author: doc.getAuthor() || undefined,
      subject: doc.getSubject() || undefined,
      creator: doc.getCreator() || undefined,
      producer: doc.getProducer() || undefined,
      pageDimensions,
    };
  } catch {
    return { pageDimensions: 'Unknown' };
  }
}

export async function openPdfJsDocument(
  bytes: Uint8Array
): Promise<pdfjsLib.PDFDocumentProxy> {
  // Always clone bytes so pdf.js worker transfer cannot detach caller's buffer
  const copy = bytes.slice();
  const loadingTask = pdfjsLib.getDocument({
    data: copy,
    useSystemFonts: true,
  });
  return loadingTask.promise;
}

export async function renderPageToDataUrl(
  pdfDoc: pdfjsLib.PDFDocumentProxy,
  pageNumber1Based: number,
  targetWidth = 240
): Promise<{ dataUrl: string; width: number; height: number }> {
  const page = await pdfDoc.getPage(pageNumber1Based);
  const unscaled = page.getViewport({ scale: 1 });
  const scale = Math.max(0.15, Math.min(2.5, targetWidth / unscaled.width));
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable.');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvasContext: ctx,
    viewport,
    canvas,
  }).promise;

  const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
  // Release canvas memory promptly
  canvas.width = 0;
  canvas.height = 0;

  return {
    dataUrl,
    width: unscaled.width,
    height: unscaled.height,
  };
}

export async function renderPageToCanvas(
  pdfDoc: pdfjsLib.PDFDocumentProxy,
  pageNumber1Based: number,
  canvas: HTMLCanvasElement,
  scale = 1.35,
  extraRotation = 0
): Promise<{ width: number; height: number }> {
  const page = await pdfDoc.getPage(pageNumber1Based);
  const baseRotation = page.rotate ?? 0;
  const viewport = page.getViewport({
    scale,
    rotation: (((baseRotation + extraRotation) % 360) + 360) % 360,
  });

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.floor(viewport.width * dpr));
  canvas.height = Math.max(1, Math.floor(viewport.height * dpr));
  canvas.style.width = `${Math.floor(viewport.width)}px`;
  canvas.style.height = `${Math.floor(viewport.height)}px`;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable.');
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, viewport.width, viewport.height);

  await page.render({
    canvasContext: ctx,
    viewport,
    canvas,
  }).promise;

  return {
    width: viewport.width,
    height: viewport.height,
  };
}

export async function compressPdfRasterized(
  pdf: LoadedPdfFile,
  preset: Exclude<CompressionPreset, 'lossless'>,
  onProgress?: ProgressCallback
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  const settings =
    preset === 'high'
      ? { scale: 1.5, quality: 0.78 }
      : preset === 'medium'
        ? { scale: 1.15, quality: 0.58 }
        : { scale: 0.85, quality: 0.38 };

  const pdfJsDoc = await openPdfJsDocument(pdf.bytes);
  const outDoc = await PDFDocument.create();

  try {
    const total = pdfJsDoc.numPages;
    for (let i = 1; i <= total; i++) {
      const page = await pdfJsDoc.getPage(i);
      const baseViewport = page.getViewport({ scale: 1 });
      const renderViewport = page.getViewport({ scale: settings.scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(renderViewport.width));
      canvas.height = Math.max(1, Math.floor(renderViewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable.');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvasContext: ctx,
        viewport: renderViewport,
        canvas,
      }).promise;

      const jpegBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => {
            if (b) resolve(b);
            else reject(new Error('Failed to encode compressed page image.'));
          },
          'image/jpeg',
          settings.quality
        );
      });

      canvas.width = 0;
      canvas.height = 0;

      const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
      const embedded = await outDoc.embedJpg(jpegBytes);
      const outPage = outDoc.addPage([baseViewport.width, baseViewport.height]);
      outPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: baseViewport.width,
        height: baseViewport.height,
      });

      onProgress?.(10 + Math.round((i / total) * 82));
    }

    const bytes = await outDoc.save({ useObjectStreams: true });
    onProgress?.(100);
    return { bytes, pageCount: outDoc.getPageCount() };
  } finally {
    await pdfJsDoc.destroy();
  }
}
