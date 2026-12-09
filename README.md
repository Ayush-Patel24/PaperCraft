# PaperCraft – All-in-One PDF Workspace

A privacy-first, client-side PDF studio built with React, TypeScript, Vite, Tailwind CSS, PDF.js, and pdf-lib. All document processing runs 100% locally in your browser—zero server uploads, zero external APIs.

## Features

### PDF Management
- **Merge PDF** – Combine multiple PDF files and drag-and-drop to set sequence.
- **Split PDF** – Split every page, split by fixed intervals, or split by custom ranges with ZIP download.
- **Extract Pages** – Visual thumbnail picker and range parser (`1, 3-6`) to export selected pages.
- **Delete Pages** – Mark unwanted pages with confirmation before saving a trimmed PDF.
- **Reorder Pages** – Drag-and-drop or arrow-key reordering with live page thumbnails.
- **Rotate Pages** – Rotate individual pages or the entire document 90° left/right.

### PDF Editing
- **Add Watermark** – Stamp text or image watermarks (PNG, JPG, WebP) with opacity, angle, tiling, and live preview.
- **Page Numbers** – Insert formatted headers/footers (`Page 1 of N`, etc.) with custom start numbers and cover skip.
- **Add Text** – Click anywhere on a PDF page to place and drag custom text annotations.

### PDF Utilities
- **Compress PDF** – Lossless object-stream optimization and 3-tier smart raster compression with size savings comparison.
- **Images to PDF** – Convert PNG, JPG, WebP, GIF, and BMP images with A4/Letter/Fit sizing and margins.
- **PDF Reader & Inspector** – Thumbnail sidebar, zoomable canvas viewer, metadata & dimensions inspector, and one-click tool handoff.

### Workspace Experience
- Light and Dark themes persisted locally.
- Recent processed files persisted locally via IndexedDB for instant re-download or further editing.
- Global tool search (`Ctrl+K`) and smart dashboard dropzone.

## Tech Stack
- **React 19 + TypeScript**
- **Vite 6 + Tailwind CSS v4**
- **pdf-lib** for PDF creation and manipulation
- **pdfjs-dist** for Web Worker-powered PDF rendering
- **JSZip** for multi-file Split PDF archive downloads
- **Lucide React** for iconography
- **Vitest** for automated unit tests

## Getting Started

```bash
npm install
npm run dev
```

### Build & Test

```bash
npm run test
npm run build
```
