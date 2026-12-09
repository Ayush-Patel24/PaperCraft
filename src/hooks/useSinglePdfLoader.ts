import { useCallback, useEffect, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { LoadedPdfFile } from '../types/pdf';
import { validateAndLoadPdf } from '../utils/pdfValidation';
import { openPdfJsDocument } from '../utils/pdfRenderer';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';

export function useSinglePdfLoader() {
  const { notify } = useToast();
  const { consumePreloadedPdf } = useWorkspace();

  const [file, setFile] = useState<LoadedPdfFile | null>(null);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);

  // Consume any file sent from Dashboard / Preview / ResultCard on mount
  useEffect(() => {
    const pre = consumePreloadedPdf();
    if (pre) {
      setFile(pre);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Manage PDF.js proxy lifecycle cleanly
  useEffect(() => {
    if (!file) {
      setPdfDoc(null);
      return;
    }
    let cancelled = false;
    let currentDoc: PDFDocumentProxy | null = null;

    openPdfJsDocument(file.bytes)
      .then((doc) => {
        if (cancelled) {
          void doc.destroy();
          return;
        }
        currentDoc = doc;
        setPdfDoc(doc);
      })
      .catch((err) => {
        if (!cancelled) {
          notify({
            variant: 'error',
            title: 'Preview renderer failed',
            description: err instanceof Error ? err.message : 'Unable to render PDF pages.',
          });
        }
      });

    return () => {
      cancelled = true;
      if (currentDoc) void currentDoc.destroy();
    };
  }, [file, notify]);

  const handleFilesSelected = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      setLoadingFile(true);
      try {
        const { pdf, warning } = await validateAndLoadPdf(files[0]);
        setFile(pdf);
        if (warning) {
          notify({ variant: 'warning', title: pdf.name, description: warning });
        }
      } catch (err) {
        notify({
          variant: 'error',
          title: 'Invalid PDF file',
          description: err instanceof Error ? err.message : 'Could not load PDF.',
        });
      } finally {
        setLoadingFile(false);
      }
    },
    [notify]
  );

  const resetFile = useCallback(() => {
    setFile(null);
  }, []);

  return {
    file,
    setFile,
    pdfDoc,
    loadingFile,
    handleFilesSelected,
    resetFile,
  };
}
