import { describe, expect, it } from 'vitest';
import { PDFDocument, rgb } from 'pdf-lib';
import {
  addPageNumbers,
  addTextAnnotations,
  applyWatermark,
  buildPdfFromImages,
  compressPdfLossless,
  createZipFromPdfs,
  deletePages,
  extractPages,
  mergePdfs,
  reorderPages,
  rotatePages,
  splitPdf,
} from '../pdfEngine';
import { parsePageRange, parseSplitGroups } from '../format';
import { hasPdfMagicBytes } from '../pdfValidation';
import type { LoadedPdfFile } from '../../types/pdf';

async function makeSamplePdf(name: string, pages: number): Promise<LoadedPdfFile> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) {
    const page = doc.addPage([600, 800]);
    page.drawText(`${name} - Page ${i + 1}`, {
      x: 50,
      y: 720,
      size: 20,
      color: rgb(0.1, 0.1, 0.1),
    });
  }
  const bytes = await doc.save();
  return {
    id: name,
    name,
    size: bytes.byteLength,
    pageCount: pages,
    bytes,
    createdAt: Date.now(),
  };
}

// Minimal valid 1x1 PNG
const TINY_PNG_BYTES = new Uint8Array([
  137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0,
  0, 0, 1, 8, 6, 0, 0, 0, 31, 21, 196, 137, 0, 0, 0, 13, 73, 68, 65, 84, 120,
  156, 99, 248, 207, 192, 240, 31, 0, 5, 0, 1, 255, 137, 153, 61, 29, 0, 0, 0,
  0, 73, 69, 78, 68, 174, 66, 96, 130,
]);

describe('format & range helpers', () => {
  it('parses single pages, ranges, and all', () => {
    expect(parsePageRange('1, 3-5', 6)).toEqual([0, 2, 3, 4]);
    expect(parsePageRange('all', 3)).toEqual([0, 1, 2]);
    expect(() => parsePageRange('0', 3)).toThrow();
    expect(() => parsePageRange('4-2', 5)).toThrow();
  });

  it('parses split range groups', () => {
    const groups = parseSplitGroups('1-2, 3, 4-5', 5);
    expect(groups).toHaveLength(3);
    expect(groups[0].indices).toEqual([0, 1]);
    expect(groups[1].indices).toEqual([2]);
    expect(groups[2].indices).toEqual([3, 4]);
  });

  it('validates PDF magic bytes', async () => {
    const pdf = await makeSamplePdf('sample.pdf', 1);
    expect(hasPdfMagicBytes(pdf.bytes)).toBe(true);
    expect(hasPdfMagicBytes(new Uint8Array([1, 2, 3, 4, 5]))).toBe(false);
  });
});

describe('pdfEngine operations', () => {
  it('merges multiple PDFs preserving total page count', async () => {
    const a = await makeSamplePdf('a.pdf', 2);
    const b = await makeSamplePdf('b.pdf', 3);
    const res = await mergePdfs([a, b]);
    expect(res.pageCount).toBe(5);
    const loaded = await PDFDocument.load(res.bytes);
    expect(loaded.getPageCount()).toBe(5);
  });

  it('splits PDF in all, interval, and custom range modes + zips output', async () => {
    const pdf = await makeSamplePdf('report.pdf', 5);

    const allParts = await splitPdf(pdf, 'all', {});
    expect(allParts).toHaveLength(5);

    const intervalParts = await splitPdf(pdf, 'interval', { interval: 2 });
    expect(intervalParts.map((p) => p.pageCount)).toEqual([2, 2, 1]);

    const rangeParts = await splitPdf(pdf, 'ranges', { rangesText: '1-3, 4-5' });
    expect(rangeParts.map((p) => p.pageCount)).toEqual([3, 2]);

    const zipBytes = await createZipFromPdfs(rangeParts);
    expect(zipBytes.byteLength).toBeGreaterThan(100);
  });

  it('extracts selected pages', async () => {
    const pdf = await makeSamplePdf('doc.pdf', 4);
    const res = await extractPages(pdf, [0, 2, 3]);
    expect(res.pageCount).toBe(3);
  });

  it('deletes selected pages and prevents deleting all pages', async () => {
    const pdf = await makeSamplePdf('doc.pdf', 4);
    const res = await deletePages(pdf, [1, 3]);
    expect(res.pageCount).toBe(2);
    await expect(deletePages(pdf, [0, 1, 2, 3])).rejects.toThrow();
  });

  it('reorders pages according to custom sequence', async () => {
    const pdf = await makeSamplePdf('doc.pdf', 3);
    const res = await reorderPages(pdf, [2, 0, 1]);
    expect(res.pageCount).toBe(3);
  });

  it('rotates individual pages accurately', async () => {
    const pdf = await makeSamplePdf('doc.pdf', 3);
    const res = await rotatePages(pdf, { 0: 90, 2: 180 });
    const loaded = await PDFDocument.load(res.bytes);
    expect(loaded.getPage(0).getRotation().angle).toBe(90);
    expect(loaded.getPage(1).getRotation().angle).toBe(0);
    expect(loaded.getPage(2).getRotation().angle).toBe(180);
  });

  it('applies text and image watermarks', async () => {
    const pdf = await makeSamplePdf('doc.pdf', 2);
    const textWm = await applyWatermark(pdf, {
      mode: 'text',
      text: 'CONFIDENTIAL',
      fontSize: 40,
      color: '#4F46E5',
      opacity: 0.25,
      rotation: 45,
      position: 'diagonal',
      pageRange: 'all',
    });
    expect(textWm.pageCount).toBe(2);

    const imgWm = await applyWatermark(pdf, {
      mode: 'image',
      imageBytes: TINY_PNG_BYTES,
      imageMime: 'image/png',
      imageName: 'logo.png',
      scale: 0.25,
      opacity: 0.4,
      rotation: 0,
      position: 'bottom-right',
      pageRange: '1-2',
    });
    expect(imgWm.pageCount).toBe(2);
  });

  it('adds page numbers and custom text annotations', async () => {
    const pdf = await makeSamplePdf('doc.pdf', 3);
    const numbered = await addPageNumbers(pdf, {
      position: 'bottom-center',
      format: 'page-n-of-total',
      startNumber: 1,
      fontSize: 11,
      margin: 24,
      color: '#334155',
      skipFirstPage: true,
    });
    expect(numbered.pageCount).toBe(3);

    const annotated = await addTextAnnotations(pdf, [
      {
        id: 't1',
        pageIndex: 0,
        text: 'Approved by Legal',
        xRatio: 0.2,
        yRatio: 0.3,
        fontSize: 16,
        color: '#1E293B',
        fontFamily: 'Helvetica',
        bold: true,
        italic: false,
        opacity: 1,
      },
    ]);
    expect(annotated.pageCount).toBe(3);
  });

  it('performs lossless compression and builds PDF from images', async () => {
    const pdf = await makeSamplePdf('doc.pdf', 2);
    const compressed = await compressPdfLossless(pdf);
    expect(compressed.pageCount).toBe(2);
    expect(compressed.bytes.byteLength).toBeGreaterThan(100);

    const fromImgs = await buildPdfFromImages(
      [
        { bytes: TINY_PNG_BYTES, mimeType: 'image/png', width: 100, height: 100 },
        { bytes: TINY_PNG_BYTES, mimeType: 'image/png', width: 200, height: 100 },
      ],
      { pageSize: 'a4', orientation: 'auto', margin: 'small' }
    );
    expect(fromImgs.pageCount).toBe(2);
  });
});
