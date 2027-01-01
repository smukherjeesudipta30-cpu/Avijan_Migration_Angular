import { StudentCertificate } from '../models/report.model';
import { qrSvg, verifyUrl } from './legacy-documents';

/**
 * The certificate drawn straight onto a canvas: the artwork, then every detail
 * written at its place — the same layout as certificateHtml (the print window).
 *
 * Why not photograph the HTML page (html2canvas) as before: on phones that went
 * wrong for some students. The page is laid out in a hidden 1122px frame, and a
 * phone browser lays that out its own way — it enlarges ("boosts") text in wide
 * frames, it has no Lucida Handwriting or Segoe Script and swaps in a wider
 * font, and it may not have painted the artwork yet — so details were pushed
 * off their lines or did not come out at all. Drawing it directly gives the same
 * picture on every phone and computer, and a long value (a long course name) is
 * shrunk to fit instead of running off the certificate.
 */

/** The artwork's own size; everything below is placed on it as certificateHtml places it. */
const W = 1122;
const H = 794;

/** The details block: 150px in from either side, starting 280px down, one 26px row each. */
const LEFT = 150;
const RIGHT = W - 150;
const TOP = 280;
const ROW = 26;
const PAD = 6;
const FONT_SIZE = 16;
const HAND = `'Lucida Handwriting', 'Segoe Script', 'Dancing Script', cursive`;

const ADDRESS_FONT = `'Trebuchet MS', Arial, Helvetica, sans-serif`;

const ARTWORK = '/images/SAVE_20191128_212413.jpeg';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => (img.decode ? img.decode().then(() => resolve(img), () => resolve(img)) : resolve(img));
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
}

/** A picture that may be missing (signature, stamp): drawn when it loads, skipped when it does not. */
async function optionalImage(src?: string | null): Promise<HTMLImageElement | null> {
  if (!src) return null;
  try { return await loadImage(src); } catch { return null; }
}

function svgImage(svg: string): Promise<HTMLImageElement> {
  return loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
}

/** "01 Nov 2025", as the printed certificate shows dates. */
function shortDate(value?: string | null): string {
  if (!value) return '';
  const d = new Date(value);
  return isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

/** The largest size (down to 9px) at which the text fits the width. */
function fitFont(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, family: string, size = FONT_SIZE): number {
  for (let s = size; s > 9; s -= 0.5) {
    ctx.font = `${s}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) return s;
  }
  return 9;
}

/** Draws an image inside a box, scaled down to fit and keeping its shape. */
function drawContained(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number,
  align: 'center' | 'bottom' = 'center'): void {
  const ratio = Math.min(w / img.naturalWidth, h / img.naturalHeight, 1);
  const dw = img.naturalWidth * ratio;
  const dh = img.naturalHeight * ratio;
  const dy = align === 'bottom' ? y + h - dh : y + (h - dh) / 2;
  ctx.drawImage(img, x + (w - dw) / 2, dy, dw, dh);
}

/**
 * The certificate as a canvas, `scale` times the artwork's size (2 by default,
 * sharp enough for an A4 print).
 */
export async function drawCertificateCanvas(c: StudentCertificate, scale = 2): Promise<HTMLCanvasElement> {
  // The handwriting font, if the device has a web font for it; otherwise its own cursive.
  try { await (document as Document & { fonts?: FontFaceSet }).fonts?.ready; } catch { /* draw with what there is */ }

  const [artwork, signature, stamp, qr] = await Promise.all([
    loadImage(ARTWORK),
    optionalImage(c.signatureDataUrl),
    optionalImage(c.stampDataUrl),
    c.verifyCode ? svgImage(qrSvg(verifyUrl(c.verifyCode))).catch(() => null) : Promise.resolve(null)
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(artwork, 0, 0, W, H);

  /* ---- another branch's address, over the Rajpur one in the artwork ---- */
  const address = c.branchAddress?.trim();
  if (address) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(320, 187, 476, 22);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#231f20';
    ctx.font = `${fitFont(ctx, address, 760, ADDRESS_FONT, 15)}px ${ADDRESS_FONT}`;
    ctx.fillText(address, 557, 198);
    ctx.textAlign = 'left';
  }

  /* ---- the details, label then value, one row each ---- */
  const rows: { label: string; value: string; gradeSuffix?: boolean }[] = [
    { label: 'This is certify that', value: c.studentName ?? '' },
    { label: 'son/daughter/wife of', value: c.guardianName ?? '' },
    { label: 'Reg No.', value: c.registrationId ?? '' },
    { label: 'Residing of', value: 'Avijan' },
    { label: 'Appeared from', value: 'Avijan' },
    { label: 'Successfully completed the course', value: c.courseName ?? '' },
    { label: 'for', value: c.courseDuration ? `${c.courseDuration} Months` : '' },
    { label: 'from date', value: shortDate(c.dateOfJoining) },
    { label: 'to date', value: shortDate(c.examDate) },
    { label: 'with', value: c.grade ?? '', gradeSuffix: true }
  ];

  ctx.textBaseline = 'middle';
  ctx.font = `${FONT_SIZE}px ${HAND}`;
  // The value column starts after the widest label, measured in this device's font.
  const labelWidth = Math.max(...rows.map(r => ctx.measureText(r.label).width));
  const labelX = LEFT + PAD;
  const valueX = Math.min(LEFT + PAD + labelWidth + 2 * PAD, LEFT + 340);
  const labelMax = valueX - labelX - 2 * PAD;
  const valueMax = RIGHT - valueX;

  rows.forEach((r, i) => {
    const y = TOP + i * ROW + ROW / 2;

    ctx.fillStyle = '#003399';
    ctx.font = `${fitFont(ctx, r.label, labelMax, HAND)}px ${HAND}`;
    ctx.fillText(r.label, labelX, y);

    if (!r.value) return;
    const suffix = r.gradeSuffix ? ' Grade' : '';
    const size = fitFont(ctx, r.value + suffix, valueMax, HAND);
    ctx.fillStyle = '#111';

    // Too long for one readable line (a long course name): two lines in the same row.
    if (size < 12.5 && !suffix && r.value.includes(' ')) {
      const words = r.value.split(' ');
      let best = 1;
      let bestGap = Infinity;
      for (let k = 1; k < words.length; k++) {
        const gap = Math.abs(words.slice(0, k).join(' ').length - words.slice(k).join(' ').length);
        if (gap < bestGap) { bestGap = gap; best = k; }
      }
      const first = words.slice(0, best).join(' ');
      const second = words.slice(best).join(' ');
      const two = Math.min(fitFont(ctx, first, valueMax, HAND, 12), fitFont(ctx, second, valueMax, HAND, 12));
      ctx.font = `${two}px ${HAND}`;
      ctx.fillText(first, valueX, y - two * 0.55);
      ctx.fillText(second, valueX, y + two * 0.55);
      return;
    }

    ctx.font = `${size}px ${HAND}`;
    ctx.fillText(r.value, valueX, y);
    if (suffix) {
      ctx.fillStyle = '#003399';
      ctx.fillText(suffix, valueX + ctx.measureText(r.value).width, y);
    }
  });

  /* ---- a duplicate's copy number, in the corner ---- */
  if (c.isDuplicate) {
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#be1e2d';
    ctx.font = 'bold 13px Arial, Helvetica, sans-serif';
    ctx.fillText(`DUPLICATE COPY — No. ${c.issueNo}`, W - 26, 18);
    ctx.font = '11px Arial, Helvetica, sans-serif';
    ctx.fillText(`Copy ${c.issueNo} of ${c.issueNo} issued to date`, W - 26, 38);
    if (c.originalIssuedOn) ctx.fillText(`Original issued ${shortDate(c.originalIssuedOn)}`, W - 26, 54);
    ctx.textAlign = 'left';
  }

  /* ---- signature above the dotted line, the stamp beside it, the QR code ---- */
  if (signature) drawContained(ctx, signature, 727 + (252 - 230) / 2, 534, 230, 70, 'bottom');
  if (stamp) {
    ctx.globalAlpha = 0.9;
    drawContained(ctx, stamp, 620, 540, 96, 96);
    ctx.globalAlpha = 1;
  }
  if (qr) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(150, 584, 76, 76);
    ctx.drawImage(qr, 150, 584, 76, 76);
  }

  return canvas;
}
