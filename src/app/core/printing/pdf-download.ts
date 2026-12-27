import { downloadBlob, downloadDataUrl, isPhoneBrowser } from './download-file';
import { drawCertificateCanvas } from './certificate-canvas';
import { AdmitCard } from '../models/exam.model';
import { StudentCertificate } from '../models/report.model';
import { admitCardHtml } from './legacy-documents';

/**
 * Turns one of the legacy print documents (certificate, admit card) into a
 * real PDF file, so it is actually saved rather than depending on a popup and
 * a print dialog.
 *
 * The markup is rendered in an off-screen iframe - the same HTML the print
 * window shows, so the PDF and the printout never drift apart - rasterised
 * with html2canvas and placed on one A4 page, and the file downloads straight
 * away.
 */
export function downloadDocumentPdf(
  html: string,
  fileName: string,
  options: { width: number; landscape?: boolean }
): Promise<void> {
  return downloadPagesPdf([{ html, ...options }], fileName);
}

/** Several documents as one PDF, one A4 page each, each in its own orientation. */
export async function downloadPagesPdf(
  pages: { html: string; width: number; landscape?: boolean }[],
  fileName: string
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  let pdf: InstanceType<typeof jsPDF> | null = null;

  for (const page of pages) {
    const canvas = await renderToCanvas(page.html, page.width);
    const orientation = page.landscape ? 'landscape' : 'portrait';
    if (pdf) pdf.addPage('a4', orientation);
    else pdf = new jsPDF({ orientation, unit: 'mm', format: 'a4' });

    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const ratio = Math.min(pageW / canvas.width, pageH / canvas.height);
    const w = canvas.width * ratio;
    const h = canvas.height * ratio;
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', (pageW - w) / 2, 0, w, h);
  }

  if (pdf) await downloadBlob(pdf.output('blob'), fileName);
}

/**
 * One document as a PDF on a page of the given paper size, filled edge to
 * edge: the markup is drawn at exactly that page's size (A5 is 559 px wide),
 * so nothing is scaled twice. Rendered at 3× for sharp print.
 */
export async function downloadSizedPdf(
  html: string | string[],
  fileName: string,
  options: { width: number; format: 'a4' | 'a5'; landscape?: boolean }
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const orientation = options.landscape ? 'landscape' : 'portrait';
  const pdf = new jsPDF({ orientation, unit: 'mm', format: options.format });
  const pages = Array.isArray(html) ? html : [html];
  for (let i = 0; i < pages.length; i++) {
    // The on-screen gap and shadow around each sheet do not belong on the paper.
    const flat = pages[i].replace('</style>', '.sheet{margin:0!important;box-shadow:none!important}</style>');
    const canvas = await renderToCanvas(flat, options.width, 3);
    if (i > 0) pdf.addPage(options.format, orientation);
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const ratio = Math.min(pageW / canvas.width, pageH / canvas.height);
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG',
      (pageW - canvas.width * ratio) / 2, (pageH - canvas.height * ratio) / 2, canvas.width * ratio, canvas.height * ratio);
  }
  await downloadBlob(pdf.output('blob'), fileName);
}

/**
 * Pictures already drawn on canvases (an ID card's front and back) as one PDF,
 * each page exactly the given size in millimetres, filled edge to edge. No
 * html2canvas, so it works the same on a phone.
 */
export async function downloadCanvasPdf(
  canvases: HTMLCanvasElement[],
  fileName: string,
  sizeMm: [number, number]
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const [w, h] = sizeMm;
  const orientation = w > h ? 'landscape' : 'portrait';
  const pdf = new jsPDF({ orientation, unit: 'mm', format: [w, h] });
  canvases.forEach((c, i) => {
    if (i > 0) pdf.addPage([w, h], orientation);
    pdf.addImage(c.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, w, h);
  });
  await downloadBlob(pdf.output('blob'), fileName);
}

/** How many portrait ATM-size cards fit on one A4 sheet: 3 across, 3 down. */
export const CARDS_PER_A4 = 9;

/**
 * Two-sided ID cards laid out on A4 for printing and cutting. Each sheet of up
 * to nine fronts is followed by its backs, mirrored left to right, so printing
 * both sides (flip on the long edge) puts every back behind its own front.
 * Cards are placed at their real size, with cut marks in the white space
 * around them, never on them. Pictures are JPEG data URLs.
 */
export async function downloadCardSheetsPdf(
  cards: { front: string; back: string }[],
  fileName: string,
  sizeMm: [number, number]
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const [w, h] = sizeMm;
  const gap = 6;
  const left = (210 - (3 * w + 2 * gap)) / 2;
  const top = (297 - (3 * h + 2 * gap)) / 2;

  for (let start = 0; start < cards.length; start += CARDS_PER_A4) {
    const group = cards.slice(start, start + CARDS_PER_A4);
    for (const side of ['front', 'back'] as const) {
      if (start > 0 || side === 'back') pdf.addPage('a4', 'portrait');
      group.forEach((card, i) => {
        const col = side === 'front' ? i % 3 : 2 - (i % 3);
        const x = left + col * (w + gap);
        const y = top + Math.floor(i / 3) * (h + gap);
        pdf.addImage(card[side], 'JPEG', x, y, w, h);
        cutMarks(x, y);
      });
      pdf.setFontSize(7);
      pdf.setTextColor(120);
      pdf.text(`${side === 'front' ? 'FRONT' : 'BACK'} · Print on A4 at 100% (Actual size), both sides, flip on long edge`, 105, 292, { align: 'center' });
    }
  }

  /** Two short lines at each corner, 1 mm clear of the card. */
  function cutMarks(x: number, y: number): void {
    pdf.setDrawColor(90);
    pdf.setLineWidth(0.15);
    for (const [cx, dx] of [[x, -1], [x + w, 1]]) {
      for (const [cy, dy] of [[y, -1], [y + h, 1]]) {
        pdf.line(cx + dx, cy, cx + dx * 2.8, cy);
        pdf.line(cx, cy + dy, cx, cy + dy * 2.8);
      }
    }
  }

  await downloadBlob(pdf.output('blob'), fileName);
}

async function renderToCanvas(html: string, width: number, scale = 2): Promise<HTMLCanvasElement> {
  const { default: html2canvas } = await import('html2canvas');
  const options = { width };

  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText =
    `position:fixed;left:-10000px;top:0;width:${options.width}px;height:1200px;border:0;visibility:hidden;`;
  document.body.appendChild(frame);

  try {
    const doc = frame.contentDocument!;
    // Without the auto-print script and the on-screen print button: neither
    // belongs in a saved file.
    doc.open();
    doc.write(html.replace(/<script[\s\S]*?<\/script>/gi, ''));
    doc.close();
    doc.querySelectorAll('.print-btn, .print-link').forEach(el => el.remove());
    doc.body.style.background = '#fff';

    await waitForImages(doc);

    // Shrink-wrap the frame to the document so the page is not padded with
    // blank space below it (which would also scale the artwork down).
    frame.style.height = '10px';
    const height = Math.max(doc.documentElement.scrollHeight, doc.body.scrollHeight);
    frame.style.height = `${height}px`;

    return await html2canvas(doc.body, {
      scale,
      useCORS: true,
      backgroundColor: '#ffffff',
      width: options.width,
      height,
      windowWidth: options.width,
      windowHeight: height
    });
  } finally {
    frame.remove();
  }
}

/**
 * Resolves once every image has loaded (or failed) and been decoded, and the
 * fonts are ready - capped, so a dead image cannot hang the download.
 *
 * The cap is generous on purpose. The certificate artwork is a ~300 KB photo:
 * on a first visit over a phone connection it can take several seconds, and a
 * short cap captured the certificate before it arrived - which is why the
 * first download came out wrong and a second one (from the cache) came out
 * right. Decoding matters too: an image can report "loaded" before it is ready
 * to paint, and html2canvas then draws it blank.
 */
function waitForImages(doc: Document): Promise<void> {
  const images = Array.from(doc.images);
  const loaded = Promise.all(
    images.map(img => {
      const arrived = img.complete
        ? Promise.resolve()
        : new Promise<void>(resolve => {
            img.addEventListener('load', () => resolve(), { once: true });
            img.addEventListener('error', () => resolve(), { once: true });
          });
      return arrived.then(() => (img.naturalWidth ? img.decode().catch(() => undefined) : undefined));
    })
  );
  const fonts = (doc as Document & { fonts?: FontFaceSet }).fonts?.ready.catch(() => undefined);
  const settled = Promise.all([loaded, fonts])
    // One more frame, so the decoded images are laid out before the capture.
    .then(() => new Promise<void>(r => requestAnimationFrame(() => r())));
  return Promise.race([settled, new Promise<void>(r => setTimeout(r, 20000))]);
}

/** A file name safe on Windows and Android alike. */
export function pdfFileName(prefix: string, ...parts: (string | number | null | undefined)[]): string {
  const tail = parts
    .filter(p => p !== null && p !== undefined && `${p}`.trim() !== '')
    .map(p => `${p}`.trim().replace(/[^A-Za-z0-9-]+/g, '_'))
    .join('_');
  return `${prefix}${tail ? '_' + tail : ''}.pdf`;
}

/** Always false on the website; the app's copy of this file says otherwise. */
export function isNativeApp(): boolean {
  return false;
}

/**
 * The certificate as a PDF (A4 landscape, like the printed one) and the same
 * picture as a JPEG — both from one issue, since every download is a new
 * issue and a second one would come out marked DUPLICATE COPY.
 */
export async function saveCertificateFiles(c: StudentCertificate): Promise<{ jpegPending: boolean }> {
  const copy = c.issueNo > 1 ? `copy${c.issueNo}` : null;
  const pdfName = pdfFileName('Certificate', c.registrationId, copy);
  const jpgName = pdfName.replace(/\.pdf$/, '.jpg');

  const { jsPDF } = await import('jspdf');
  // Drawn directly (see certificate-canvas.ts), not photographed from the page:
  // a phone laid the hidden page out its own way and some details did not come out.
  const canvas = await drawCertificateCanvas(c, 2);
  const jpegData = canvas.toDataURL('image/jpeg', 0.92);

  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const ratio = Math.min(pageW / canvas.width, pageH / canvas.height);
  pdf.addImage(jpegData, 'JPEG', (pageW - canvas.width * ratio) / 2, 0, canvas.width * ratio, canvas.height * ratio);

  await downloadBlob(pdf.output('blob'), pdfName);

  // A phone browser takes one download per tap: a second one started on its own
  // (the JPEG, straight after the PDF) is dropped or blocked. So on a phone the
  // JPEG waits for its own tap - saveCertificateJpeg - and is the same issue, so
  // it is never marked as another copy.
  if (isPhoneBrowser()) {
    pendingJpeg = { data: jpegData, name: jpgName };
    return { jpegPending: true };
  }
  await new Promise(resolve => setTimeout(resolve, 1500));
  await downloadDataUrl(jpegData, jpgName);
  return { jpegPending: false };
}

/** The certificate picture waiting for its own tap on a phone (see saveCertificateFiles). */
let pendingJpeg: { data: string; name: string } | null = null;

/** Saves the certificate's JPEG on a phone, from its own tap. False when there is none waiting. */
export async function saveCertificateJpeg(): Promise<boolean> {
  if (!pendingJpeg) return false;
  await downloadDataUrl(pendingJpeg.data, pendingJpeg.name);
  return true;
}

/** The admit card as a saved PDF - A4 portrait. */
export function saveAdmitCardPdf(card: AdmitCard): Promise<void> {
  return downloadDocumentPdf(
    admitCardHtml(card), pdfFileName('AdmitCard', card.registrationId, card.courseName), { width: 900 });
}

/**
 * The same page-sized PDF as downloadSizedPdf, returned as base64 instead of
 * saved — for emailing a receipt to a parent. Drawn at 2× to keep the file small.
 */
export async function sizedPdfBase64(
  html: string,
  options: { width: number; format: 'a4' | 'a5'; landscape?: boolean }
): Promise<string> {
  const { jsPDF } = await import('jspdf');
  const orientation = options.landscape ? 'landscape' : 'portrait';
  const pdf = new jsPDF({ orientation, unit: 'mm', format: options.format });
  const flat = html.replace('</style>', '.sheet{margin:0!important;box-shadow:none!important}</style>');
  const canvas = await renderToCanvas(flat, options.width, 2);
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const ratio = Math.min(pageW / canvas.width, pageH / canvas.height);
  pdf.addImage(canvas.toDataURL('image/jpeg', 0.88), 'JPEG',
    (pageW - canvas.width * ratio) / 2, (pageH - canvas.height * ratio) / 2, canvas.width * ratio, canvas.height * ratio);
  return pdf.output('datauristring').split(',')[1];
}
