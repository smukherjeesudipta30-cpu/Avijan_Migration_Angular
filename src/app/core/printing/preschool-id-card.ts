import { PreSchoolStudentDetail } from '../models/preschool-student.model';
import { downloadCanvasPdf, downloadCardSheetsPdf, pdfFileName } from './pdf-download';

/**
 * The Avijan PreSchool guardian ID card: portrait, the size of an ATM card
 * (54 × 85.6 mm, ISO CR80), front and back.
 *
 * Always two pages: the front and the back of one card. Front: the guardian's
 * photo, name, relation and mobile (both guardians side by side when there is
 * a second), and whose guardian they are. Back: the child's details, for the
 * teacher handing the child over.
 *
 * Drawn straight onto a canvas (as the certificate is) rather than rendered from
 * HTML, so it comes out the same on a phone as on a computer.
 */

const W_MM = 54;
const H_MM = 85.6;
/** Pixels per millimetre: 12 is about 300 dpi, sharp enough for card printing. */
const S = 12;
const W = Math.round(W_MM * S);   // 648
const H = Math.round(H_MM * S);   // 1027

const INK = '#1f2937';
const MUTED = '#6b7280';
const BLUE = '#1e40af';
const PURPLE = '#7c3aed';
const FONT = `Arial, Helvetica, sans-serif`;

/** The "Avijan Preschool" wordmark, cut from the receipt header (no franchise badge). */
const HEADER = '/images/preschool/receipt-header.png';
const WORDMARK = { x: 130, y: 12, w: 1040, h: 205 };

export interface GuardianCardSchool {
  address?: string | null;
  phone?: string | null;
  officePhone?: string | null;
}

export interface GuardianCardPhotos {
  child: string | null;
  guardian1: string | null;
  guardian2: string | null;
}

interface Guardian {
  name: string;
  relation: string;
  phone: string | null;
  photo: string | null;
}

/** Makes and saves the PDF: one card, front and back. */
export async function downloadGuardianIdCards(
  s: PreSchoolStudentDetail,
  photos: GuardianCardPhotos,
  school: GuardianCardSchool
): Promise<void> {
  const guardians: Guardian[] = [{
    name: s.parentName,
    relation: s.guardianRelation || 'Guardian',
    phone: s.phone,
    photo: photos.guardian1
  }];
  if (s.guardian2Name?.trim()) {
    guardians.push({
      name: s.guardian2Name.trim(),
      relation: s.guardian2Relation || 'Guardian',
      phone: s.guardian2Phone || null,
      photo: photos.guardian2
    });
  }

  const header = await optionalImage(HEADER);
  const child = await optionalImage(photos.child);
  const faces = await Promise.all(guardians.map(g => optionalImage(g.photo)));
  const pages = [drawFront(s, guardians, faces, header, school), drawBack(s, child, header, school)];
  await downloadCanvasPdf(pages, pdfFileName('GuardianIDCard', s.admissionCode, s.childName), [W_MM, H_MM]);
}

/* ---------------------------------------------------------------- front */

function drawFront(
  s: PreSchoolStudentDetail, guardians: Guardian[], photos: (HTMLImageElement | null)[],
  header: HTMLImageElement | null, school: GuardianCardSchool
): HTMLCanvasElement {
  const { canvas, ctx } = newCard();

  // Header band with the wordmark on a white tab.
  band(ctx, 0, 0, W, 250);
  roundRect(ctx, 24, 22, W - 48, 136, 22);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  drawWordmark(ctx, header, 40, 30, W - 80, 120);
  text(ctx, 'GUARDIAN ID CARD', W / 2, 212, { size: 34, weight: 'bold', color: '#ffffff', spacing: 3 });

  if (guardians.length === 1) {
    // One guardian: a large photo.
    const g = guardians[0];
    framedPhoto(ctx, photos[0], (W - 290) / 2, 272, 290, 350, 'Guardian photo');
    fitText(ctx, g.name.toUpperCase(), W / 2, 686, W - 60, 40, 'bold', INK);
    pill(ctx, g.relation.toUpperCase(), W / 2, 724);
    if (g.phone) text(ctx, `Mobile: ${g.phone}`, W / 2, 800, { size: 28, weight: 'bold', color: INK });
  } else {
    // Two guardians side by side, each with photo, name, relation and mobile.
    guardians.slice(0, 2).forEach((g, i) => {
      const cx = i === 0 ? W / 4 + 6 : (W * 3) / 4 - 6;
      framedPhoto(ctx, photos[i], cx - 125, 280, 250, 300, 'Photo');
      fitText(ctx, g.name.toUpperCase(), cx, 640, W / 2 - 30, 28, 'bold', INK);
      pill(ctx, g.relation.toUpperCase(), cx, 660);
      if (g.phone) fitText(ctx, g.phone, cx, 744, W / 2 - 30, 25, 'bold', INK);
    });
  }

  // Whose guardian.
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(60, 830, W - 120, 2);
  text(ctx, 'Guardian of', W / 2, 866, { size: 22, color: MUTED });
  fitText(ctx, s.childName, W / 2, 904, W - 60, 32, 'bold', BLUE);
  const cls = [s.className, s.section].filter(Boolean).join(' - ');
  text(ctx, `${s.admissionCode}${cls ? '  ·  ' + cls : ''}`, W / 2, 940, { size: 23, color: INK });

  footer(ctx, contactLine(school));
  return canvas;
}

/* ----------------------------------------------------------------- back */

function drawBack(
  s: PreSchoolStudentDetail, photo: HTMLImageElement | null,
  header: HTMLImageElement | null, school: GuardianCardSchool
): HTMLCanvasElement {
  const { canvas, ctx } = newCard();

  band(ctx, 0, 0, W, 112);
  text(ctx, 'STUDENT DETAILS', W / 2, 62, { size: 36, weight: 'bold', color: '#ffffff', spacing: 3 });
  text(ctx, 'Avijan PreSchool', W / 2, 96, { size: 21, color: '#ffffff' });

  // Faint wordmark behind the details.
  if (header) {
    ctx.save();
    ctx.globalAlpha = 0.07;
    drawWordmark(ctx, header, 40, 560, W - 80, 130);
    ctx.restore();
  }

  framedPhoto(ctx, photo, (W - 190) / 2, 136, 190, 228, 'Child photo');
  fitText(ctx, s.childName.toUpperCase(), W / 2, 410, W - 60, 34, 'bold', INK);

  const cls = [s.className, s.section].filter(Boolean).join(' - ');
  const rows: [string, string | null | undefined][] = [
    ['Admission No', s.admissionCode],
    ['Class', cls],
    ['Date of Birth', longDate(s.dateOfBirth)],
    ['Blood Group', s.bloodGroup],
    ['Father', s.fatherName],
    ['Mother', s.motherName],
    ['Emergency', s.emergencyPhone || s.phone],
    ['Address', s.address]
  ];

  let y = 458;
  const labelX = 36;
  const valueX = 226;
  const valueW = W - valueX - 30;
  for (const [label, value] of rows) {
    if (y > 830) break;
    ctx.textAlign = 'left';
    ctx.fillStyle = MUTED;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(label, labelX, y);
    ctx.fillStyle = INK;
    ctx.font = `22px ${FONT}`;
    const lines = wrap(ctx, value?.toString().trim() || '—', valueW).slice(0, label === 'Address' ? 3 : 1);
    lines.forEach((l, i) => ctx.fillText(l, valueX, y + i * 28));
    ctx.fillStyle = '#eef0f3';
    ctx.fillRect(labelX, y + 12 + (lines.length - 1) * 28, W - labelX * 2, 1.5);
    y += 44 + (lines.length - 1) * 28;
  }

  // The rule the card is for, and the signature.
  ctx.fillStyle = MUTED;
  ctx.font = `italic 18px ${FONT}`;
  ctx.textAlign = 'center';
  wrap(ctx, 'The child is handed over only to the holder of this card. If found, please return it to the school.', W - 70)
    .slice(0, 2).forEach((l, i) => ctx.fillText(l, W / 2, 864 + i * 24));
  ctx.fillStyle = INK;
  ctx.fillRect(W - 250, 928, 210, 2);
  text(ctx, 'Principal', W - 145, 952, { size: 19, color: INK });

  footer(ctx, school.address?.trim() || 'Champahati, South 24 Parganas');
  return canvas;
}

/* --------------------------------------------------------- student card */

/** CR80, the bank-card size, held upright like the guardian card. */
const STUDENT_SIZE: [number, number] = [53.98, 85.6];
/** One PDF's worth: four A4 sheets of nine, small enough for a phone to save (10 MB). */
export const MAX_STUDENT_CARDS = 36;

/** One child's ID card as a two-page PDF at card size: front, then back. */
export async function downloadStudentIdCard(
  s: PreSchoolStudentDetail, childPhoto: string | null, school: GuardianCardSchool
): Promise<void> {
  const header = await optionalImage(HEADER);
  const photo = await optionalImage(childPhoto);
  await downloadCanvasPdf([drawStudentFront(s, photo, header, school), drawStudentBack(s, header, school)],
    pdfFileName('StudentIDCard', s.admissionCode, s.childName), STUDENT_SIZE);
}

/** Many children's ID cards on A4, nine to a sheet with cut marks, backs behind fronts. */
export async function downloadStudentIdSheets(
  children: { student: PreSchoolStudentDetail; photo: string | null }[], school: GuardianCardSchool
): Promise<void> {
  const header = await optionalImage(HEADER);
  const cards: { front: string; back: string }[] = [];
  // One at a time, kept as JPEG: a phone cannot hold ninety open canvases.
  for (const c of children) {
    const photo = await optionalImage(c.photo);
    cards.push({
      front: toJpeg(drawStudentFront(c.student, photo, header, school)),
      back: toJpeg(drawStudentBack(c.student, header, school))
    });
  }
  const only = children.length === 1 ? children[0].student : null;
  await downloadCardSheetsPdf(cards,
    only ? pdfFileName('StudentIDCard_A4', only.admissionCode, only.childName) : pdfFileName('StudentIDCards_A4', children.length),
    STUDENT_SIZE);
}

function toJpeg(canvas: HTMLCanvasElement): string {
  const url = canvas.toDataURL('image/jpeg', 0.92);
  canvas.width = canvas.height = 0;
  return url;
}

function drawStudentFront(
  s: PreSchoolStudentDetail, photo: HTMLImageElement | null,
  header: HTMLImageElement | null, school: GuardianCardSchool
): HTMLCanvasElement {
  const { canvas, ctx } = newCard();
  band(ctx, 0, 0, W, 250);
  roundRect(ctx, 24, 22, W - 48, 136, 22);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  drawWordmark(ctx, header, 40, 30, W - 80, 120);
  text(ctx, 'STUDENT ID CARD', W / 2, 212, { size: 34, weight: 'bold', color: '#ffffff', spacing: 3 });

  framedPhoto(ctx, photo, (W - 290) / 2, 272, 290, 350, 'Student photo');
  fitText(ctx, s.childName.toUpperCase(), W / 2, 686, W - 60, 40, 'bold', INK);
  pill(ctx, [s.className, s.section].filter(Boolean).join(' - ').toUpperCase(), W / 2, 706);

  detailRows(ctx, [
    ['Admission No', s.admissionCode],
    ['Date of Birth', longDate(s.dateOfBirth)],
    ['Blood Group', s.bloodGroup],
    ['Emergency', s.emergencyPhone || s.phone]
  ], 794);

  footer(ctx, contactLine(school));
  return canvas;
}

function drawStudentBack(
  s: PreSchoolStudentDetail, header: HTMLImageElement | null, school: GuardianCardSchool
): HTMLCanvasElement {
  const { canvas, ctx } = newCard();
  band(ctx, 0, 0, W, 112);
  text(ctx, 'PARENT & CONTACT', W / 2, 62, { size: 36, weight: 'bold', color: '#ffffff', spacing: 3 });
  text(ctx, 'Avijan PreSchool', W / 2, 96, { size: 21, color: '#ffffff' });

  if (header) {
    ctx.save();
    ctx.globalAlpha = 0.07;
    drawWordmark(ctx, header, 40, 490, W - 80, 130);
    ctx.restore();
  }

  detailRows(ctx, [
    ['Student', s.childName],
    ['Father', s.fatherName],
    ['Mother', s.motherName],
    ['Guardian', [s.parentName, s.guardianRelation ? `(${s.guardianRelation})` : ''].filter(Boolean).join(' ')],
    ['Mobile', s.phone],
    ['Address', s.address]
  ], 172);

  ctx.fillStyle = '#f5f3ff';
  roundRect(ctx, 36, 635, W - 72, 210, 18);
  ctx.fill();
  text(ctx, 'If found, please return to', W / 2, 675, { size: 22, weight: 'bold', color: PURPLE });
  ctx.font = `21px ${FONT}`;
  wrap(ctx, `Avijan PreSchool, ${school.address?.trim() || 'Champahati, South 24 Parganas'}`, W - 120).slice(0, 5)
    .forEach((l, i) => text(ctx, l, W / 2, 709 + i * 28, { size: 21, color: INK }));

  ctx.fillStyle = INK;
  ctx.fillRect(W - 250, 912, 210, 2);
  text(ctx, 'Principal', W - 145, 940, { size: 19, color: INK });

  footer(ctx, contactLine(school));
  return canvas;
}

/** Label and value lines; a name gets two lines and an address four before it is cut. */
function detailRows(ctx: CanvasRenderingContext2D, rows: [string, string | null | undefined][], y: number): void {
  for (const [label, value] of rows) {
    ctx.textAlign = 'left';
    ctx.fillStyle = MUTED;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(label, 36, y);
    ctx.fillStyle = INK;
    ctx.font = `bold 22px ${FONT}`;
    const lines = wrap(ctx, value?.trim() || '—', W - 256).slice(0, label === 'Address' ? 4 : 2);
    lines.forEach((l, i) => ctx.fillText(l, 226, y + i * 28));
    y += (lines.length - 1) * 28;
    ctx.fillStyle = '#eef0f3';
    ctx.fillRect(36, y + 12, W - 72, 1.5);
    y += 44;
  }
}

/* -------------------------------------------------------------- helpers */

function newCard(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  return { canvas, ctx };
}

function band(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, BLUE);
  grad.addColorStop(1, PURPLE);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
}

function footer(ctx: CanvasRenderingContext2D, line: string): void {
  band(ctx, 0, H - 62, W, 62);
  fitText(ctx, line, W / 2, H - 23, W - 40, 21, 'bold', '#ffffff');
}

function contactLine(school: GuardianCardSchool): string {
  const phones = [school.officePhone, school.phone].map(p => p?.trim()).filter(Boolean);
  return phones.length ? `Avijan PreSchool  ·  ${phones.join(' / ')}` : 'Avijan PreSchool, Champahati';
}

function drawWordmark(
  ctx: CanvasRenderingContext2D, header: HTMLImageElement | null,
  x: number, y: number, w: number, h: number
): void {
  if (!header) {
    text(ctx, 'Avijan PreSchool', x + w / 2, y + h / 2 + 16, { size: 46, weight: 'bold', color: BLUE });
    return;
  }
  const scale = Math.min(w / WORDMARK.w, h / WORDMARK.h);
  const dw = WORDMARK.w * scale;
  const dh = WORDMARK.h * scale;
  ctx.drawImage(header, WORDMARK.x, WORDMARK.y, WORDMARK.w, WORDMARK.h, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

/** The photo cropped to fill the frame (centre-cropped), with a white mat and a coloured edge. */
function framedPhoto(
  ctx: CanvasRenderingContext2D, img: HTMLImageElement | null,
  x: number, y: number, w: number, h: number, placeholder: string
): void {
  roundRect(ctx, x - 8, y - 8, w + 16, h + 16, 20);
  ctx.fillStyle = PURPLE;
  ctx.fill();
  roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 16);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  ctx.save();
  roundRect(ctx, x, y, w, h, 14);
  ctx.clip();
  if (img) {
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const sw = w / scale;
    const sh = h / scale;
    ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
  } else {
    ctx.fillStyle = '#f3f4f6';
    ctx.fillRect(x, y, w, h);
    text(ctx, placeholder, x + w / 2, y + h / 2 + 8, { size: 22, color: MUTED });
  }
  ctx.restore();
}

function pill(ctx: CanvasRenderingContext2D, label: string, cx: number, y: number): void {
  ctx.font = `bold 22px ${FONT}`;
  const w = Math.min(W - 80, ctx.measureText(label).width + 44);
  roundRect(ctx, cx - w / 2, y, w, 40, 20);
  ctx.fillStyle = '#fef3c7';
  ctx.fill();
  text(ctx, label, cx, y + 28, { size: 22, weight: 'bold', color: '#92400e', spacing: 1 });
}

function text(
  ctx: CanvasRenderingContext2D, value: string, x: number, y: number,
  o: { size: number; weight?: string; color: string; spacing?: number }
): void {
  ctx.font = `${o.weight ?? 'normal'} ${o.size}px ${FONT}`;
  ctx.fillStyle = o.color;
  ctx.textAlign = 'center';
  const c = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
  if ('letterSpacing' in c) c.letterSpacing = `${o.spacing ?? 0}px`;
  ctx.fillText(value, x, y);
  if ('letterSpacing' in c) c.letterSpacing = '0px';
}

/** Centred text, made smaller (down to 16px) until it fits the width. */
function fitText(
  ctx: CanvasRenderingContext2D, value: string, x: number, y: number,
  maxW: number, size: number, weight: string, color: string
): void {
  let px = size;
  ctx.font = `${weight} ${px}px ${FONT}`;
  while (px > 16 && ctx.measureText(value).width > maxW) {
    px -= 1;
    ctx.font = `${weight} ${px}px ${FONT}`;
  }
  text(ctx, value, x, y, { size: px, weight, color });
}

function wrap(ctx: CanvasRenderingContext2D, value: string, maxW: number): string[] {
  const words = value.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > maxW && line) {
      lines.push(line);
      line = w;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function longDate(value?: string | null): string {
  if (!value) return '';
  const d = new Date(value);
  return isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:')) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
}

async function optionalImage(src?: string | null): Promise<HTMLImageElement | null> {
  if (!src) return null;
  try { return await loadImage(src); } catch { return null; }
}
