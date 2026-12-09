export type ToolCategory = 'overview' | 'manage' | 'edit' | 'utilities';

export type ToolId =
  | 'dashboard'
  | 'merge'
  | 'split'
  | 'extract'
  | 'delete'
  | 'reorder'
  | 'rotate'
  | 'watermark'
  | 'page-numbers'
  | 'add-text'
  | 'compress'
  | 'images-to-pdf'
  | 'preview';

export interface ToolDefinition {
  id: Exclude<ToolId, 'dashboard'>;
  name: string;
  shortName: string;
  description: string;
  category: Exclude<ToolCategory, 'overview'>;
  keywords: string[];
  accentColor: string;
  accepts: 'pdf' | 'pdfs' | 'images';
}

export interface LoadedPdfFile {
  id: string;
  name: string;
  size: number;
  pageCount: number;
  bytes: Uint8Array;
  createdAt: number;
}

export interface RecentFileRecord {
  id: string;
  name: string;
  size: number;
  pageCount: number;
  toolId: Exclude<ToolId, 'dashboard'>;
  toolName: string;
  processedAt: number;
  mimeType: string;
  bytes: Uint8Array;
}

export interface ProcessedOutput {
  id: string;
  name: string;
  bytes: Uint8Array;
  mimeType: string;
  pageCount: number;
  size: number;
  originalSize?: number;
  toolId: Exclude<ToolId, 'dashboard'>;
  toolName: string;
  summary?: string;
}

export type WatermarkPosition =
  | 'center'
  | 'diagonal'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'tile';

export interface TextWatermarkOptions {
  mode: 'text';
  text: string;
  fontSize: number;
  color: string;
  opacity: number;
  rotation: number;
  position: WatermarkPosition;
  pageRange: string; // e.g. "all" or "1-3,5"
}

export interface ImageWatermarkOptions {
  mode: 'image';
  imageBytes: Uint8Array;
  imageMime: string;
  imageName: string;
  scale: number; // 0.1 to 1.0 relative to page width
  opacity: number;
  rotation: number;
  position: WatermarkPosition;
  pageRange: string;
}

export type WatermarkOptions = TextWatermarkOptions | ImageWatermarkOptions;

export type PageNumberPosition =
  | 'bottom-center'
  | 'bottom-left'
  | 'bottom-right'
  | 'top-center'
  | 'top-left'
  | 'top-right';

export type PageNumberFormat = 'n' | 'n-of-total' | 'page-n' | 'page-n-of-total';

export interface PageNumberOptions {
  position: PageNumberPosition;
  format: PageNumberFormat;
  startNumber: number;
  fontSize: number;
  margin: number;
  color: string;
  skipFirstPage: boolean;
}

export type PdfFontChoice = 'Helvetica' | 'TimesRoman' | 'Courier';

export interface TextAnnotation {
  id: string;
  pageIndex: number; // 0-based
  text: string;
  /** Normalized 0..1 from top-left of page */
  xRatio: number;
  /** Normalized 0..1 from top-left of page */
  yRatio: number;
  fontSize: number;
  color: string;
  fontFamily: PdfFontChoice;
  bold: boolean;
  italic: boolean;
  opacity: number;
}

export type CompressionPreset = 'lossless' | 'high' | 'medium' | 'low';

export type ImagePageSize = 'fit' | 'a4' | 'letter';
export type ImageOrientation = 'auto' | 'portrait' | 'landscape';
export type ImageMargin = 'none' | 'small' | 'medium';

export interface ImageItem {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  bytes: Uint8Array;
  previewUrl: string;
  width: number;
  height: number;
}

export type SplitMode = 'all' | 'interval' | 'ranges';
