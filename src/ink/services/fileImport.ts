import { extractSvgFromAiPostscript, extractSvgFromPdfBuffer } from './vectorExtract';

export interface VectorImportResult {
  svg: string;
  shapeCount: number;
  skipped: string[];
  source: 'pdf' | 'ai';
}

/**
 * Try to pull REAL editable vectors out of a .pdf / .ai file.
 * Returns null when the file has no extractable vector content
 * (or it is too dense), so the caller falls back to the flattened image.
 */
export async function tryVectorDocumentImport(file: File): Promise<VectorImportResult | null> {
  const lower = file.name.toLowerCase();
  try {
    if (lower.endsWith('.ai') || lower.endsWith('.eps')) {
      const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
      const isPdf = head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46;
      if (!isPdf) {
        const text = await file.text();
        const res = extractSvgFromAiPostscript(text);
        if (res.svg) return { svg: res.svg, shapeCount: res.shapeCount, skipped: res.skipped, source: 'ai' };
        return null;
      }
    }
    if (lower.endsWith('.pdf') || lower.endsWith('.ai')) {
      const res = await extractSvgFromPdfBuffer(await file.arrayBuffer());
      if (res.svg) return { svg: res.svg, shapeCount: res.shapeCount, skipped: res.skipped, source: 'pdf' };
    }
  } catch {
    return null;
  }
  return null;
}

// Document import: .pdf, .ai (PDF-compatible), .psd -> flattened image data URL.
// pdf.js and ag-psd load on demand so the main bundle stays lean.

export interface ImportedDocument {
  dataUrl: string;
  name: string;
  width: number;
  height: number;
  source: 'pdf' | 'ai' | 'psd';
  pages?: number;
}

const MAX_DIM = 1400;

async function renderPdfBuffer(buf: ArrayBuffer, name: string, source: 'pdf' | 'ai'): Promise<ImportedDocument> {
  const pdfjs = await import('pdfjs-dist');
  const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
  const page = await doc.getPage(1);
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(3, MAX_DIM / Math.max(base.width, base.height));
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  return {
    dataUrl: canvas.toDataURL('image/png'),
    name,
    width: canvas.width,
    height: canvas.height,
    source,
    pages: doc.numPages,
  };
}

export async function importDocumentFile(file: File): Promise<ImportedDocument> {
  const buf = await file.arrayBuffer();
  const lower = file.name.toLowerCase();
  const bare = file.name.replace(/\.[^.]+$/, '') || 'Document';
  if (lower.endsWith('.psd')) {
    const agpsd = await import('ag-psd');
    agpsd.initializeCanvas((w, h) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return c;
    });
    const psd = agpsd.readPsd(buf);
    if (!psd.canvas) {
      throw new Error('This PSD has no composite preview. Save it from Photoshop with Maximize Compatibility on, then bring it back.');
    }
    return {
      dataUrl: psd.canvas.toDataURL('image/png'),
      name: bare,
      width: psd.width || psd.canvas.width,
      height: psd.height || psd.canvas.height,
      source: 'psd',
    };
  }
  try {
    return await renderPdfBuffer(buf, bare, lower.endsWith('.ai') ? 'ai' : 'pdf');
  } catch (err) {
    if (lower.endsWith('.ai')) {
      throw new Error('Only Illustrator files saved with PDF compatibility open here. This one is the older PostScript format: re-save it from Illustrator with "Create PDF Compatible File" checked, or bring the exported SVG.');
    }
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Couldn't read this document: ${msg}`);
  }
}
