import { jsPDF } from 'jspdf';
import {
  ACCENT_PALETTES,
  COVER_BANNER_SRC,
  COVER_EMBLEM_SRC,
  formatStudentCreditLine,
} from '../data/defaultReport';
import { JobCardData, ReportData } from '../types/report';
import { sanitizeFilename, waitForFontsWithTimeout } from './reportHelpers';

export interface GeneratedPdfResult {
  blob: Blob;
  blobUrl: string;
  filename: string;
  pageCount: number;
  fileSizeKb: number;
}

const PAGE_W = 1240; // A4 portrait at ~150 DPI (210mm)
const PAGE_H = 1754; // A4 portrait at ~150 DPI (297mm)
const PAD_X = 76;
const CONTENT_W = PAGE_W - PAD_X * 2;

const THEME_EXTRAS = {
  rose: '#BE4B62',
  roseDeep: '#8B2D41',
  roseSoft: '#FCEEF1',
  roseBorder: '#EBC2CB',
  gold: '#C68B13',
  goldDeep: '#7A5406',
  goldSoft: '#FEF7E0',
  goldBorder: '#ECD48A',
  emerald: '#187A56',
  emeraldDeep: '#0F5239',
  emeraldSoft: '#E9F6F0',
  emeraldBorder: '#B3DECB',
  royal: '#26599C',
  royalDeep: '#183B6A',
  royalSoft: '#EBF2FB',
  royalBorder: '#B9D0EC',
};

const FONT_DISPLAY = '"Amiri", "Traditional Arabic", Georgia, serif';
const FONT_BODY = '"IBM Plex Sans Arabic", "Noto Sans Arabic", "Segoe UI", Tahoma, sans-serif';

function loadImageSafe(src: string, timeoutMs = 4000): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    const timer = window.setTimeout(() => finish(null), timeoutMs);
    const img = new Image();
    if (/^https?:\/\//i.test(src) && !src.startsWith(window.location.origin)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      window.clearTimeout(timer);
      finish(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      finish(null);
    };
    img.src = src;
  });
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function roundTopRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = String(text || '').split('\n');
  const result: string[] = [];
  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      result.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width > maxWidth && current) {
        result.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) result.push(current);
  }
  return result.length ? result : [''];
}

function drawRtlParagraph(
  ctx: CanvasRenderingContext2D,
  text: string,
  rightX: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  maxLines?: number
): number {
  const lines = wrapLines(ctx, text, maxWidth);
  const count = maxLines ? Math.min(lines.length, maxLines) : lines.length;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  for (let i = 0; i < count; i++) {
    ctx.fillText(lines[i], rightX, startY + i * lineHeight);
  }
  return startY + count * lineHeight;
}

function drawCenteredLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  centerY: number,
  maxWidth: number,
  lineHeight: number
): void {
  const lines = wrapLines(ctx, text, maxWidth);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const startY = centerY - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, idx) => ctx.fillText(line, centerX, startY + idx * lineHeight));
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxRatio = w / Math.max(1, h);
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = (img.naturalHeight - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function drawImageContain(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const scale = Math.min(w / Math.max(1, img.naturalWidth), h / Math.max(1, img.naturalHeight));
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
}

function createPageCanvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.direction = 'rtl';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  return { canvas, ctx };
}

function drawPageChrome(
  ctx: CanvasRenderingContext2D,
  data: ReportData,
  pageNumber: number,
  totalPages: number,
  sectionLabel: string,
  ribbonColor: string
): void {
  const palette = ACCENT_PALETTES[data.accent];
  // Top rainbow gradient strip
  const stripGrad = ctx.createLinearGradient(0, 0, PAGE_W, 0);
  stripGrad.addColorStop(0, THEME_EXTRAS.gold);
  stripGrad.addColorStop(0.35, THEME_EXTRAS.rose);
  stripGrad.addColorStop(1, ribbonColor);
  ctx.fillStyle = stripGrad;
  ctx.fillRect(0, 0, PAGE_W, 20);

  // Running header
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  ctx.font = `700 18px ${FONT_BODY}`;
  ctx.fillStyle = palette.primary;
  ctx.fillText(`${data.meta.instituteName}  ·  ${data.meta.departmentName}`, PAGE_W - PAD_X, 62);

  ctx.textAlign = 'left';
  ctx.font = `600 18px ${FONT_BODY}`;
  ctx.fillStyle = ribbonColor;
  ctx.fillText(sectionLabel, PAD_X, 62);

  ctx.strokeStyle = '#DCE4E7';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAD_X, 90);
  ctx.lineTo(PAGE_W - PAD_X, 90);
  ctx.stroke();

  // Running footer
  ctx.strokeStyle = '#DCE4E7';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAD_X, PAGE_H - 92);
  ctx.lineTo(PAGE_W - PAD_X, PAGE_H - 92);
  ctx.stroke();

  ctx.textAlign = 'right';
  ctx.font = `600 17px ${FONT_BODY}`;
  ctx.fillStyle = palette.deep;
  ctx.fillText(formatStudentCreditLine(data), PAGE_W - PAD_X, PAGE_H - 54);

  roundRectPath(ctx, PAD_X, PAGE_H - 72, 92, 34, 6);
  ctx.fillStyle = ribbonColor;
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.font = `700 16px ${FONT_BODY}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(`${pageNumber} / ${totalPages}`, PAD_X + 46, PAGE_H - 55);
}

function drawChapterBanner(
  ctx: CanvasRenderingContext2D,
  y: number,
  kicker: string,
  title: string,
  colorStart: string,
  colorEnd: string
): number {
  const h = 112;
  const grad = ctx.createLinearGradient(PAGE_W - PAD_X, y, PAD_X, y + h);
  grad.addColorStop(0, colorStart);
  grad.addColorStop(1, colorEnd);
  roundRectPath(ctx, PAD_X, y, CONTENT_W, h, 18);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = `500 18px ${FONT_BODY}`;
  ctx.fillText(kicker, PAGE_W - PAD_X - 30, y + 20);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 34px ${FONT_DISPLAY}`;
  ctx.fillText(title, PAGE_W - PAD_X - 30, y + 48);

  return y + h;
}

function drawCoverPage(
  data: ReportData,
  emblemImg: HTMLImageElement | null,
  bannerImg: HTMLImageElement | null,
  pageNumber: number,
  totalPages: number
): HTMLCanvasElement {
  const palette = ACCENT_PALETTES[data.accent];
  const { canvas, ctx } = createPageCanvas();

  ctx.fillStyle = '#FBFDFE';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  // Gradient hero band
  const heroH = 440;
  const heroGrad = ctx.createLinearGradient(PAGE_W, 0, 0, heroH);
  heroGrad.addColorStop(0, palette.deep);
  heroGrad.addColorStop(0.58, palette.primary);
  heroGrad.addColorStop(1, THEME_EXTRAS.rose);
  ctx.fillStyle = heroGrad;
  ctx.fillRect(0, 0, PAGE_W, heroH);

  // Golden divider bar under hero
  const goldGrad = ctx.createLinearGradient(0, 0, PAGE_W, 0);
  goldGrad.addColorStop(0, THEME_EXTRAS.gold);
  goldGrad.addColorStop(0.5, '#F4D880');
  goldGrad.addColorStop(1, THEME_EXTRAS.gold);
  ctx.fillStyle = goldGrad;
  ctx.fillRect(0, heroH - 7, PAGE_W, 7);

  // Emblem circle
  ctx.save();
  ctx.beginPath();
  ctx.arc(PAGE_W / 2, 165, 92, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.clip();
  if (emblemImg) {
    drawImageContain(ctx, emblemImg, PAGE_W / 2 - 78, 165 - 78, 156, 156);
  }
  ctx.restore();

  // Institute title
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 32px ${FONT_BODY}`;
  ctx.fillText(data.meta.instituteName, PAGE_W / 2, 312);

  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = `500 22px ${FONT_BODY}`;
  ctx.fillText(`${data.meta.departmentName}  ·  ${data.meta.academicYear}`, PAGE_W / 2, 360);

  // Kicker
  ctx.fillStyle = THEME_EXTRAS.rose;
  ctx.font = `700 22px ${FONT_BODY}`;
  ctx.fillText(data.meta.reportKicker, PAGE_W / 2, 520);

  // Main title
  ctx.fillStyle = '#142329';
  ctx.font = `700 54px ${FONT_DISPLAY}`;
  drawCenteredLines(ctx, data.meta.reportTitle, PAGE_W / 2, 622, CONTENT_W - 60, 74);

  // Highlighted golden assignment box
  const assignY = 740;
  roundRectPath(ctx, PAD_X + 36, assignY, CONTENT_W - 72, 92, 18);
  ctx.fillStyle = THEME_EXTRAS.goldSoft;
  ctx.fill();
  ctx.strokeStyle = THEME_EXTRAS.goldBorder;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = THEME_EXTRAS.goldDeep;
  ctx.font = `700 22px ${FONT_BODY}`;
  drawCenteredLines(ctx, data.assignmentText, PAGE_W / 2, assignY + 46, CONTENT_W - 120, 32);

  // Banner image
  const bannerY = 890;
  const bannerH = 330;
  ctx.save();
  roundRectPath(ctx, PAD_X, bannerY, CONTENT_W, bannerH, 20);
  ctx.clip();
  if (bannerImg) {
    drawImageCover(ctx, bannerImg, PAD_X, bannerY, CONTENT_W, bannerH);
  } else {
    const fallbackGrad = ctx.createLinearGradient(PAD_X, bannerY, PAGE_W - PAD_X, bannerY + bannerH);
    fallbackGrad.addColorStop(0, palette.soft);
    fallbackGrad.addColorStop(1, THEME_EXTRAS.roseSoft);
    ctx.fillStyle = fallbackGrad;
    ctx.fillRect(PAD_X, bannerY, CONTENT_W, bannerH);
  }
  ctx.restore();
  roundRectPath(ctx, PAD_X, bannerY, CONTENT_W, bannerH, 20);
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Colorful 2x2 metadata card
  const gridY = 1320;
  const cellW = CONTENT_W / 2;
  const cellH = 128;
  const cells = [
    { x: PAD_X + cellW, y: gridY, bg: palette.soft, labelColor: palette.primary, valColor: palette.deep, label: 'إعداد الطالبة', value: data.meta.studentName },
    { x: PAD_X, y: gridY, bg: THEME_EXTRAS.roseSoft, labelColor: THEME_EXTRAS.rose, valColor: THEME_EXTRAS.roseDeep, label: 'التخصص والمستوى', value: `${data.meta.major} – ${data.meta.level}` },
    { x: PAD_X + cellW, y: gridY + cellH, bg: THEME_EXTRAS.emeraldSoft, labelColor: THEME_EXTRAS.emerald, valColor: THEME_EXTRAS.emeraldDeep, label: 'المادة الدراسية', value: data.meta.courseName },
    { x: PAD_X, y: gridY + cellH, bg: THEME_EXTRAS.royalSoft, labelColor: THEME_EXTRAS.royal, valColor: THEME_EXTRAS.royalDeep, label: 'بإشراف', value: data.meta.supervisorName },
  ];

  ctx.save();
  roundRectPath(ctx, PAD_X, gridY, CONTENT_W, cellH * 2, 20);
  ctx.clip();
  cells.forEach((cell) => {
    ctx.fillStyle = cell.bg;
    ctx.fillRect(cell.x, cell.y, cellW, cellH);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillStyle = cell.labelColor;
    ctx.font = `600 18px ${FONT_BODY}`;
    ctx.fillText(cell.label, cell.x + cellW - 28, cell.y + 24);
    ctx.fillStyle = cell.valColor;
    ctx.font = `700 22px ${FONT_BODY}`;
    drawRtlParagraph(ctx, cell.value, cell.x + cellW - 28, cell.y + 56, cellW - 56, 30, 2);
  });
  ctx.restore();

  roundRectPath(ctx, PAD_X, gridY, CONTENT_W, cellH * 2, 20);
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Inner grid cross lines
  ctx.beginPath();
  ctx.moveTo(PAD_X + cellW, gridY);
  ctx.lineTo(PAD_X + cellW, gridY + cellH * 2);
  ctx.moveTo(PAD_X, gridY + cellH);
  ctx.lineTo(PAD_X + CONTENT_W, gridY + cellH);
  ctx.stroke();

  // Date & page number
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#52656D';
  ctx.font = `500 19px ${FONT_BODY}`;
  ctx.fillText(data.meta.submissionDate, PAGE_W - PAD_X, 1656);

  roundRectPath(ctx, PAD_X, 1638, 92, 36, 6);
  ctx.fillStyle = palette.primary;
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 17px ${FONT_BODY}`;
  ctx.fillText(`${pageNumber} / ${totalPages}`, PAD_X + 46, 1656);

  // Bottom colorful strip
  const botGrad = ctx.createLinearGradient(0, 0, PAGE_W, 0);
  botGrad.addColorStop(0, THEME_EXTRAS.gold);
  botGrad.addColorStop(0.35, THEME_EXTRAS.rose);
  botGrad.addColorStop(1, palette.primary);
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, PAGE_H - 22, PAGE_W, 22);

  return canvas;
}

function drawImportancePage(data: ReportData, pageNumber: number, totalPages: number): HTMLCanvasElement {
  const palette = ACCENT_PALETTES[data.accent];
  const { canvas, ctx } = createPageCanvas();
  drawPageChrome(ctx, data, pageNumber, totalPages, 'المقدمة والأهمية التنظيمية', palette.primary);

  let y = drawChapterBanner(
    ctx,
    126,
    'الفصل الأول',
    'المقدمة والإطار المفاهيمي للتكليف',
    palette.deep,
    palette.primary
  );
  y += 38;

  // Introduction paragraphs
  ctx.fillStyle = '#24373E';
  ctx.font = `400 22px ${FONT_BODY}`;
  for (const para of data.introduction) {
    y = drawRtlParagraph(ctx, para, PAGE_W - PAD_X, y, CONTENT_W, 38);
    y += 18;
  }
  y += 12;

  // Golden Job Description definition box
  const defH = 152;
  roundRectPath(ctx, PAD_X, y, CONTENT_W, defH, 16);
  ctx.fillStyle = THEME_EXTRAS.goldSoft;
  ctx.fill();
  ctx.strokeStyle = THEME_EXTRAS.goldBorder;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillStyle = THEME_EXTRAS.goldDeep;
  ctx.font = `700 28px ${FONT_DISPLAY}`;
  ctx.fillText('تعريف التوصيف الوظيفي', PAGE_W - PAD_X - 28, y + 20);

  ctx.textAlign = 'left';
  ctx.fillStyle = THEME_EXTRAS.gold;
  ctx.font = `600 18px ${FONT_BODY}`;
  ctx.fillText('Job Description', PAD_X + 28, y + 28);

  ctx.fillStyle = THEME_EXTRAS.goldDeep;
  ctx.font = `500 21px ${FONT_BODY}`;
  drawRtlParagraph(ctx, `«${data.supervision.jobDescDefinition}»`, PAGE_W - PAD_X - 28, y + 68, CONTENT_W - 56, 34, 2);

  y += defH + 46;

  // Importance list helper
  const drawImportanceBlock = (
    num: string,
    title: string,
    items: string[],
    accent: string,
    deep: string,
    soft: string,
    border: string
  ) => {
    // Badge + Heading
    roundRectPath(ctx, PAGE_W - PAD_X - 38, y + 4, 38, 38, 8);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 19px ${FONT_BODY}`;
    ctx.fillText(num, PAGE_W - PAD_X - 19, y + 23);

    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillStyle = deep;
    ctx.font = `700 29px ${FONT_DISPLAY}`;
    ctx.fillText(title, PAGE_W - PAD_X - 52, y + 4);
    y += 58;

    const maxBottomY = PAGE_H - 112;
    const availableH = maxBottomY - y;
    const visibleItems = items.slice(0, 6);
    const itemH = Math.max(54, Math.min(74, Math.floor(availableH / Math.max(1, visibleItems.length))));
    const totalH = visibleItems.length * itemH;
    roundRectPath(ctx, PAD_X, y, CONTENT_W, totalH, 16);
    ctx.fillStyle = soft;
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.stroke();

    visibleItems.forEach((pt, idx) => {
      const iy = y + idx * itemH;
      if (idx > 0) {
        ctx.strokeStyle = border;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(PAD_X + 18, iy);
        ctx.lineTo(PAGE_W - PAD_X - 18, iy);
        ctx.stroke();
      }
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = accent;
      ctx.font = `700 19px ${FONT_BODY}`;
      ctx.fillText(`0${idx + 1}`, PAGE_W - PAD_X - 24, iy + itemH / 2);

      ctx.save();
      ctx.beginPath();
      ctx.rect(PAD_X + 18, iy + 4, CONTENT_W - 86, itemH - 8);
      ctx.clip();
      ctx.fillStyle = '#1D323A';
      ctx.font = `500 ${itemH < 64 ? 18 : 20}px ${FONT_BODY}`;
      const lines = wrapLines(ctx, pt, CONTENT_W - 104);
      const lh = itemH < 64 ? 24 : 28;
      const ly = iy + itemH / 2 - ((Math.min(lines.length, 2) - 1) * lh) / 2;
      lines.slice(0, 2).forEach((l, li) => ctx.fillText(l, PAGE_W - PAD_X - 72, ly + li * lh));
      ctx.restore();
    });

    y += totalH + 40;
  };

  drawImportanceBlock(
    '1',
    data.orgImportanceTitle,
    data.orgImportancePoints,
    palette.primary,
    palette.deep,
    palette.soft,
    palette.border
  );

  drawImportanceBlock(
    '2',
    data.jobCardImportanceTitle,
    data.jobCardImportancePoints,
    THEME_EXTRAS.rose,
    THEME_EXTRAS.roseDeep,
    THEME_EXTRAS.roseSoft,
    THEME_EXTRAS.roseBorder
  );

  return canvas;
}

function drawOrgChartPage(data: ReportData, pageNumber: number, totalPages: number): HTMLCanvasElement {
  const palette = ACCENT_PALETTES[data.accent];
  const { canvas, ctx } = createPageCanvas();
  drawPageChrome(ctx, data, pageNumber, totalPages, 'الهيكل التنظيمي للمنشأة الصحية', THEME_EXTRAS.royal);

  const chapterTitle =
    data.orgVariant === 'hospital'
      ? 'الهيكل التنظيمي للمستشفى وقسم القبالة والتوليد'
      : 'الهيكل التنظيمي للمركز الصحي ووحدة الأمومة والقبالة';

  let y = drawChapterBanner(
    ctx,
    126,
    'الفصل الثاني',
    chapterTitle,
    THEME_EXTRAS.royalDeep,
    palette.primary
  );
  y += 28;

  ctx.fillStyle = '#43555C';
  ctx.font = `400 20px ${FONT_BODY}`;
  y = drawRtlParagraph(
    ctx,
    `يوضح المخطط الملوّن التالي خطوط السلطة والتبعية الإدارية والفنية داخل ${
      data.orgVariant === 'hospital' ? 'المستشفى' : 'المركز الصحي'
    }، بدءاً من الإدارة العليا وصولاً إلى الكادر القابلي والأقسام المساندة.`,
    PAGE_W - PAD_X,
    y,
    CONTENT_W,
    34
  );
  y += 20;

  // Framed Diagram area (generous height with strict padding)
  const boxY = y;
  const boxH = 820;
  roundRectPath(ctx, PAD_X, boxY, CONTENT_W, boxH, 18);
  ctx.fillStyle = '#FCFDFE';
  ctx.fill();
  ctx.strokeStyle = THEME_EXTRAS.royalBorder;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const drawNode = (
    cx: number,
    cy: number,
    w: number,
    h: number,
    text: string,
    bg: string,
    border: string,
    txtColor: string,
    fontSize = 18
  ) => {
    roundRectPath(ctx, cx - w / 2, cy - h / 2, w, h, 12);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.save();
    roundRectPath(ctx, cx - w / 2 + 4, cy - h / 2 + 4, w - 8, h - 8, 8);
    ctx.clip();
    ctx.fillStyle = txtColor;
    ctx.font = `700 ${fontSize}px ${FONT_BODY}`;
    drawCenteredLines(ctx, text, cx, cy, w - 28, fontSize + 7);
    ctx.restore();
  };

  ctx.strokeStyle = '#7D9AA4';
  ctx.lineWidth = 3;

  const colLeft = PAD_X + 182;
  const colMid = PAGE_W / 2;
  const colRight = PAGE_W - PAD_X - 182;

  if (data.orgVariant === 'hospital') {
    const h = data.hospitalOrgLabels;
    drawNode(colMid, boxY + 76, 380, 74, h.topDirector, palette.primary, palette.deep, '#FFFFFF', 21);

    ctx.beginPath();
    ctx.moveTo(colMid, boxY + 113);
    ctx.lineTo(colMid, boxY + 162);
    ctx.moveTo(colLeft, boxY + 162);
    ctx.lineTo(colRight, boxY + 162);
    ctx.moveTo(colLeft, boxY + 162);
    ctx.lineTo(colLeft, boxY + 202);
    ctx.moveTo(colMid, boxY + 162);
    ctx.lineTo(colMid, boxY + 202);
    ctx.moveTo(colRight, boxY + 162);
    ctx.lineTo(colRight, boxY + 202);
    ctx.stroke();

    drawNode(colRight, boxY + 240, 294, 74, h.medicalDirector, THEME_EXTRAS.royal, THEME_EXTRAS.royalDeep, '#FFFFFF', 18);
    drawNode(colMid, boxY + 240, 304, 74, h.midwiferyHead, THEME_EXTRAS.roseSoft, THEME_EXTRAS.roseBorder, THEME_EXTRAS.roseDeep, 18);
    drawNode(colLeft, boxY + 240, 294, 74, h.adminDirector, THEME_EXTRAS.gold, '#8E6207', '#FFFFFF', 18);

    // Connectors L2 -> L3
    ctx.beginPath();
    ctx.moveTo(colRight, boxY + 277);
    ctx.lineTo(colRight, boxY + 328);
    ctx.moveTo(colMid, boxY + 277);
    ctx.lineTo(colMid, boxY + 328);
    ctx.moveTo(colLeft, boxY + 277);
    ctx.lineTo(colLeft, boxY + 328);
    ctx.stroke();

    drawNode(colRight, boxY + 368, 294, 78, h.obGynHead, THEME_EXTRAS.royalSoft, THEME_EXTRAS.royalBorder, THEME_EXTRAS.royalDeep, 17);
    drawNode(colMid, boxY + 368, 308, 80, h.laborSupervisor, THEME_EXTRAS.rose, THEME_EXTRAS.roseDeep, '#FFFFFF', 18);

    // Admin box
    roundRectPath(ctx, colLeft - 147, boxY + 328, 294, 276, 14);
    ctx.fillStyle = THEME_EXTRAS.goldSoft;
    ctx.fill();
    ctx.strokeStyle = THEME_EXTRAS.goldBorder;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = THEME_EXTRAS.goldDeep;
    ctx.font = `700 17px ${FONT_BODY}`;
    drawCenteredLines(ctx, 'الدعم الإداري واللوجستي', colLeft, boxY + 362, 260, 24);
    ctx.font = `600 16px ${FONT_BODY}`;
    ['شؤون الموظفين والجدولة', 'التموين والمستلزمات', 'التسجيل والإحصاء', 'الجودة ومكافحة العدوى'].forEach((item, i) => {
      drawCenteredLines(ctx, `• ${item}`, colLeft, boxY + 416 + i * 44, 260, 22);
    });

    // Emerald Support Depts
    ctx.strokeStyle = '#6FB094';
    ctx.beginPath();
    ctx.moveTo(colRight, boxY + 407);
    ctx.lineTo(colRight, boxY + 452);
    ctx.stroke();

    roundRectPath(ctx, colRight - 147, boxY + 452, 294, 256, 14);
    ctx.fillStyle = THEME_EXTRAS.emeraldSoft;
    ctx.fill();
    ctx.strokeStyle = THEME_EXTRAS.emeraldBorder;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = THEME_EXTRAS.emeraldDeep;
    ctx.font = `700 17px ${FONT_BODY}`;
    drawCenteredLines(ctx, 'الأقسام الطبية المساندة', colRight, boxY + 482, 260, 24);
    ctx.font = `600 15.5px ${FONT_BODY}`;
    h.supportDepts.slice(0, 4).forEach((d, i) => {
      drawCenteredLines(ctx, `• ${d}`, colRight, boxY + 534 + i * 42, 262, 22);
    });

    // Midwifery Roles
    ctx.strokeStyle = '#D99AA8';
    ctx.beginPath();
    ctx.moveTo(colMid, boxY + 408);
    ctx.lineTo(colMid, boxY + 452);
    ctx.stroke();

    roundRectPath(ctx, colMid - 156, boxY + 452, 312, 256, 14);
    ctx.fillStyle = '#FFF9FA';
    ctx.fill();
    ctx.strokeStyle = THEME_EXTRAS.roseBorder;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = THEME_EXTRAS.roseDeep;
    ctx.font = `700 17px ${FONT_BODY}`;
    drawCenteredLines(ctx, 'فريق قسم القبالة', colMid, boxY + 480, 270, 24);

    const roleColors = [
      { bg: palette.soft, bd: palette.border, tx: palette.deep },
      { bg: THEME_EXTRAS.roseSoft, bd: THEME_EXTRAS.roseBorder, tx: THEME_EXTRAS.roseDeep },
      { bg: THEME_EXTRAS.emeraldSoft, bd: THEME_EXTRAS.emeraldBorder, tx: THEME_EXTRAS.emeraldDeep },
    ];
    h.roles.slice(0, 3).forEach((role, i) => {
      const rc = roleColors[i];
      drawNode(colMid, boxY + 540 + i * 66, 276, 54, role, rc.bg, rc.bd, rc.tx, 15);
    });

    // Dashed coordination arrow
    ctx.save();
    ctx.setLineDash([7, 5]);
    ctx.strokeStyle = THEME_EXTRAS.rose;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(colRight - 148, boxY + 368);
    ctx.lineTo(colMid + 155, boxY + 368);
    ctx.stroke();
    ctx.restore();
  } else {
    const c = data.healthCenterOrgLabels;
    drawNode(colMid, boxY + 86, 380, 78, c.topDirector, palette.primary, palette.deep, '#FFFFFF', 21);

    ctx.beginPath();
    ctx.moveTo(colMid, boxY + 125);
    ctx.lineTo(colMid, boxY + 186);
    ctx.moveTo(colLeft, boxY + 186);
    ctx.lineTo(colRight, boxY + 186);
    ctx.moveTo(colLeft, boxY + 186);
    ctx.lineTo(colLeft, boxY + 234);
    ctx.moveTo(colMid, boxY + 186);
    ctx.lineTo(colMid, boxY + 234);
    ctx.moveTo(colRight, boxY + 186);
    ctx.lineTo(colRight, boxY + 234);
    ctx.stroke();

    drawNode(colRight, boxY + 278, 294, 84, c.medicalUnit, THEME_EXTRAS.royal, THEME_EXTRAS.royalDeep, '#FFFFFF', 17);
    drawNode(colMid, boxY + 278, 310, 88, c.mchSupervisor, THEME_EXTRAS.rose, THEME_EXTRAS.roseDeep, '#FFFFFF', 17);
    drawNode(colLeft, boxY + 278, 294, 84, c.adminUnit, THEME_EXTRAS.gold, '#8E6207', '#FFFFFF', 17);

    // Support units
    ctx.beginPath();
    ctx.moveTo(colRight, boxY + 320);
    ctx.lineTo(colRight, boxY + 394);
    ctx.stroke();
    roundRectPath(ctx, colRight - 147, boxY + 394, 294, 256, 14);
    ctx.fillStyle = THEME_EXTRAS.emeraldSoft;
    ctx.fill();
    ctx.strokeStyle = THEME_EXTRAS.emeraldBorder;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = THEME_EXTRAS.emeraldDeep;
    ctx.font = `700 17px ${FONT_BODY}`;
    drawCenteredLines(ctx, 'الوحدات المساندة', colRight, boxY + 428, 260, 24);
    ctx.font = `600 16px ${FONT_BODY}`;
    c.supportUnits.slice(0, 4).forEach((u, i) => drawCenteredLines(ctx, `• ${u}`, colRight, boxY + 486 + i * 48, 260, 22));

    // Midwifery roles
    ctx.beginPath();
    ctx.moveTo(colMid, boxY + 322);
    ctx.lineTo(colMid, boxY + 394);
    ctx.stroke();
    c.roles.slice(0, 2).forEach((role, i) => {
      drawNode(
        colMid,
        boxY + 452 + i * 116,
        304,
        90,
        role,
        i === 0 ? palette.soft : THEME_EXTRAS.roseSoft,
        i === 0 ? palette.border : THEME_EXTRAS.roseBorder,
        i === 0 ? palette.deep : THEME_EXTRAS.roseDeep,
        16
      );
    });

    // Admin tasks
    ctx.beginPath();
    ctx.moveTo(colLeft, boxY + 320);
    ctx.lineTo(colLeft, boxY + 394);
    ctx.stroke();
    roundRectPath(ctx, colLeft - 147, boxY + 394, 294, 256, 14);
    ctx.fillStyle = THEME_EXTRAS.goldSoft;
    ctx.fill();
    ctx.strokeStyle = THEME_EXTRAS.goldBorder;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = THEME_EXTRAS.goldDeep;
    ctx.font = `700 17px ${FONT_BODY}`;
    drawCenteredLines(ctx, 'مهام التنظيم والإسناد', colLeft, boxY + 428, 260, 24);
    ctx.font = `600 16px ${FONT_BODY}`;
    ['سجلات المواليد والمتابعة', 'الإمداد والمستلزمات', 'تنسيق الإحالة للمستشفى'].forEach((t, i) =>
      drawCenteredLines(ctx, `• ${t}`, colLeft, boxY + 486 + i * 48, 260, 22)
    );
  }

  // Color Legend strip inside diagram box
  const legendItems = [
    { label: 'الإدارة العليا', color: palette.primary },
    { label: 'القبالة والولادة', color: THEME_EXTRAS.rose },
    { label: 'الإدارة الطبية', color: THEME_EXTRAS.royal },
    { label: 'الأقسام المساندة', color: THEME_EXTRAS.emerald },
    { label: 'الشؤون الإدارية', color: THEME_EXTRAS.gold },
  ];
  const legY = boxY + boxH - 46;
  ctx.strokeStyle = '#E4EAEB';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PAD_X + 36, legY - 26);
  ctx.lineTo(PAGE_W - PAD_X - 36, legY - 26);
  ctx.stroke();

  const step = (CONTENT_W - 60) / legendItems.length;
  legendItems.forEach((it, idx) => {
    const lx = PAGE_W - PAD_X - 38 - idx * step;
    roundRectPath(ctx, lx - 16, legY - 8, 16, 16, 4);
    ctx.fillStyle = it.color;
    ctx.fill();
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#43555C';
    ctx.font = `600 15.5px ${FONT_BODY}`;
    ctx.fillText(it.label, lx - 24, legY);
  });

  // Caption
  y = boxY + boxH + 22;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = THEME_EXTRAS.royal;
  ctx.font = `600 16.5px ${FONT_BODY}`;
  ctx.fillText(
    `الشكل (1): مخطط تنظيمي ملوّن ${
      data.orgVariant === 'hospital' ? 'لمستشفى عام وقسم القبالة والولادة' : 'لمركز صحي ووحدة الأمومة والقبالة'
    }.`,
    PAGE_W / 2,
    y
  );
  y += 42;

  // Coordination table with strict column widths, clipping & line wrapping
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillStyle = THEME_EXTRAS.royalDeep;
  ctx.font = `700 20px ${FONT_BODY}`;
  ctx.fillText('آلية التنسيق والتواصل بين الأقسام', PAGE_W - PAD_X, y);
  y += 36;

  const col1W = Math.round(CONTENT_W * 0.36); // right column (path)
  const col2W = CONTENT_W - col1W; // left column (goal)
  const colDividerX = PAGE_W - PAD_X - col1W;

  const rows = [
    { path: 'الإدارة ← مشرفة القبالة', goal: 'اعتماد الجداول، متابعة الجاهزية، وتوفير المستلزمات الطبية.', bg: palette.soft, tc: palette.deep },
    { path: 'مشرفة القبالة ← القابلات', goal: 'التوجيه والإشراف المباشر، تطبيق السياسات، ودعم الحالات الحرجة.', bg: THEME_EXTRAS.roseSoft, tc: THEME_EXTRAS.roseDeep },
    { path: 'قسم القبالة ↔ الأقسام المساندة', goal: 'استجابة سريعة للطوارئ (المختبر، العمليات، الأطفال وحديثي الولادة).', bg: THEME_EXTRAS.emeraldSoft, tc: THEME_EXTRAS.emeraldDeep },
  ];

  // Header
  ctx.fillStyle = THEME_EXTRAS.royal;
  ctx.fillRect(PAD_X, y, CONTENT_W, 50);
  ctx.strokeStyle = THEME_EXTRAS.royalBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(colDividerX, y);
  ctx.lineTo(colDividerX, y + 50);
  ctx.stroke();

  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 17.5px ${FONT_BODY}`;
  ctx.fillText('المسار التنظيمي', PAGE_W - PAD_X - 20, y + 25);
  ctx.fillText('الهدف الإشرافي والسريري', colDividerX - 20, y + 25);
  y += 50;

  rows.forEach((row) => {
    const rowH = 74;
    ctx.fillStyle = row.bg;
    ctx.fillRect(PAD_X, y, CONTENT_W, rowH);
    ctx.strokeStyle = '#DCE4E7';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(PAD_X, y, CONTENT_W, rowH);
    ctx.beginPath();
    ctx.moveTo(colDividerX, y);
    ctx.lineTo(colDividerX, y + rowH);
    ctx.stroke();

    // Clipped right cell (Path)
    ctx.save();
    ctx.beginPath();
    ctx.rect(colDividerX + 8, y + 4, col1W - 16, rowH - 8);
    ctx.clip();
    ctx.textAlign = 'right';
    ctx.fillStyle = row.tc;
    ctx.font = `700 16.5px ${FONT_BODY}`;
    const pLines = wrapLines(ctx, row.path, col1W - 36);
    const pLh = 24;
    const pStartY = y + rowH / 2 - ((pLines.length - 1) * pLh) / 2;
    ctx.textBaseline = 'middle';
    pLines.forEach((l, li) => ctx.fillText(l, PAGE_W - PAD_X - 20, pStartY + li * pLh));
    ctx.restore();

    // Clipped left cell (Goal)
    ctx.save();
    ctx.beginPath();
    ctx.rect(PAD_X + 8, y + 4, col2W - 16, rowH - 8);
    ctx.clip();
    ctx.textAlign = 'right';
    ctx.fillStyle = '#233740';
    ctx.font = `500 16.5px ${FONT_BODY}`;
    const gLines = wrapLines(ctx, row.goal, col2W - 36);
    const gLh = 24;
    const gStartY = y + rowH / 2 - ((gLines.length - 1) * gLh) / 2;
    ctx.textBaseline = 'middle';
    gLines.forEach((l, li) => ctx.fillText(l, colDividerX - 20, gStartY + li * gLh));
    ctx.restore();

    y += rowH;
  });

  return canvas;
}

function drawJobCardCanvas(
  ctx: CanvasRenderingContext2D,
  card: JobCardData,
  index: number,
  x: number,
  y: number,
  w: number,
  palette: { primary: string; deep: string; soft: string; border: string },
  compact = false
): number {
  const styles = [
    { h1: palette.deep, h2: palette.primary, soft: palette.soft, border: palette.border, text: palette.deep },
    { h1: THEME_EXTRAS.royalDeep, h2: THEME_EXTRAS.royal, soft: THEME_EXTRAS.royalSoft, border: THEME_EXTRAS.royalBorder, text: THEME_EXTRAS.royalDeep },
    { h1: THEME_EXTRAS.roseDeep, h2: THEME_EXTRAS.rose, soft: THEME_EXTRAS.roseSoft, border: THEME_EXTRAS.roseBorder, text: THEME_EXTRAS.roseDeep },
  ];
  const st = styles[index % styles.length];

  const headerH = compact ? 84 : 96;
  const metaRowH = compact ? 52 : 58;
  const cardH = compact ? 690 : 880;

  // Outer card frame
  roundRectPath(ctx, x, y, w, cardH, 16);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = st.border;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Gradient Header
  const hGrad = ctx.createLinearGradient(x + w, y, x, y + headerH);
  hGrad.addColorStop(0, st.h1);
  hGrad.addColorStop(1, st.h2);
  roundTopRectPath(ctx, x, y, w, headerH, 16);
  ctx.fillStyle = hGrad;
  ctx.fill();

  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = `500 ${compact ? 14 : 15}px ${FONT_BODY}`;
  ctx.fillText(`0${index + 1}.  بطاقة وصف وظيفي  ·  ${card.gradeLevel}`, x + w - 24, y + 14);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 ${compact ? 26 : 32}px ${FONT_DISPLAY}`;
  ctx.fillText(card.roleTitle, x + w - 24, y + (compact ? 38 : 42));

  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = `600 ${compact ? 14 : 16}px ${FONT_BODY}`;
  ctx.fillText(card.englishTitle, x + 24, y + (compact ? 36 : 42));

  // Metadata 3 rows
  let cy = y + headerH;
  ctx.fillStyle = st.soft;
  ctx.fillRect(x + 1, cy, w - 2, metaRowH * 2);
  ctx.fillStyle = '#FAFBFB';
  ctx.fillRect(x + 1, cy + metaRowH * 2, w - 2, metaRowH);

  ctx.strokeStyle = st.border;
  ctx.lineWidth = 1.5;
  for (let r = 1; r <= 3; r++) {
    ctx.beginPath();
    ctx.moveTo(x, cy + metaRowH * r);
    ctx.lineTo(x + w, cy + metaRowH * r);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(x + w / 2, cy);
  ctx.lineTo(x + w / 2, cy + metaRowH * 2);
  ctx.stroke();

  const drawMetaCell = (cxRight: number, rowY: number, cellW: number, label: string, val: string) => {
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillStyle = st.h2;
    ctx.font = `600 13px ${FONT_BODY}`;
    ctx.fillText(label, cxRight - 18, rowY + 8);
    ctx.fillStyle = '#142329';
    ctx.font = `700 ${compact ? 14 : 15}px ${FONT_BODY}`;
    drawRtlParagraph(ctx, val, cxRight - 18, rowY + 26, cellW - 36, 20, 1);
  };

  drawMetaCell(x + w, cy, w / 2, 'القسم', card.department);
  drawMetaCell(x + w / 2, cy, w / 2, 'الرئيس المباشر', card.reportsTo);
  drawMetaCell(x + w, cy + metaRowH, w / 2, 'المؤهل المطلوب', card.qualification);
  drawMetaCell(x + w / 2, cy + metaRowH, w / 2, 'الخبرات', card.experience);
  drawMetaCell(x + w, cy + metaRowH * 2, w, 'المهارات الأساسية', card.skills);

  cy += metaRowH * 3 + (compact ? 18 : 24);

  // Summary
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillStyle = st.text;
  ctx.font = `700 ${compact ? 16 : 18}px ${FONT_BODY}`;
  ctx.fillText('الملخص العام للوظيفة', x + w - 24, cy);
  cy += compact ? 24 : 28;
  ctx.fillStyle = '#2D4047';
  ctx.font = `400 ${compact ? 16 : 17}px ${FONT_BODY}`;
  cy = drawRtlParagraph(ctx, card.summary, x + w - 24, cy, w - 48, compact ? 24 : 27, 2);
  cy += compact ? 14 : 20;

  // Two columns: Duties (right) & Core Responsibilities (left)
  ctx.strokeStyle = '#E5EBED';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 24, cy);
  ctx.lineTo(x + w - 24, cy);
  ctx.stroke();
  cy += 14;

  const colW = (w - 72) / 2;
  const colStartY = cy;

  ctx.fillStyle = st.text;
  ctx.font = `700 ${compact ? 15.5 : 17}px ${FONT_BODY}`;
  ctx.fillText('المهام', x + w - 24, colStartY);
  let ry = colStartY + (compact ? 24 : 30);
  ctx.fillStyle = '#233740';
  const dutyFont = compact ? 13.5 : 15;
  const dutyLineH = compact ? 19 : 24;
  const dutyGap = compact ? 4 : 9;
  ctx.font = `400 ${dutyFont}px ${FONT_BODY}`;
  const visibleResponsibilities = card.responsibilities.slice(0, compact ? 6 : 6);
  visibleResponsibilities.forEach((item, idx) => {
    ry = drawRtlParagraph(ctx, `${idx + 1}. ${item}`, x + w - 24, ry, colW, dutyLineH, 2);
    ry += dutyGap;
  });

  ctx.fillStyle = st.text;
  ctx.font = `700 ${compact ? 15.5 : 17}px ${FONT_BODY}`;
  ctx.fillText('المسؤوليات', x + colW + 24, colStartY);
  let ly = colStartY + (compact ? 24 : 30);
  ctx.fillStyle = '#233740';
  ctx.font = `400 ${dutyFont}px ${FONT_BODY}`;
  card.coreDuties.slice(0, 4).forEach((item) => {
    ly = drawRtlParagraph(ctx, `• ${item}`, x + colW + 24, ly, colW, dutyLineH, 2);
    ly += dutyGap;
  });

  cy = Math.max(ry, ly) + (compact ? 8 : 16);

  // Authorities & KPIs row (shown when space allows)
  const reserveBottom = card.note ? 112 : 36;
  if (cy < y + cardH - reserveBottom - 62) {
    ctx.strokeStyle = '#E5EBED';
    ctx.beginPath();
    ctx.moveTo(x + 24, cy);
    ctx.lineTo(x + w - 24, cy);
    ctx.stroke();
    cy += 10;

    ctx.fillStyle = st.text;
    ctx.font = `700 ${compact ? 14 : 16}px ${FONT_BODY}`;
    ctx.fillText('الصلاحيات والحدود المهنية', x + w - 24, cy);
    ctx.fillText('مؤشرات التقييم', x + colW + 24, cy);
    cy += 22;

    ctx.fillStyle = '#3B4F57';
    ctx.font = `400 ${compact ? 13 : 14.5}px ${FONT_BODY}`;
    let ay = cy;
    card.authorities.slice(0, 2).forEach((a) => {
      if (ay + 18 <= y + cardH - reserveBottom) {
        ay = drawRtlParagraph(ctx, `• ${a}`, x + w - 24, ay, colW, compact ? 18 : 22, 2);
        ay += 4;
      }
    });
    let ky = cy;
    card.kpis.slice(0, 2).forEach((k) => {
      if (ky + 18 <= y + cardH - reserveBottom) {
        ky = drawRtlParagraph(ctx, `• ${k}`, x + colW + 24, ky, colW, compact ? 18 : 22, 2);
        ky += 4;
      }
    });
  }

  // Optional golden note pinned at bottom of card
  if (card.note) {
    const noteH = 66;
    const ny = y + cardH - noteH - 18;
    roundRectPath(ctx, x + 22, ny, w - 44, noteH, 10);
    ctx.fillStyle = THEME_EXTRAS.goldSoft;
    ctx.fill();
    ctx.strokeStyle = THEME_EXTRAS.goldBorder;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = THEME_EXTRAS.goldDeep;
    ctx.font = `600 14.5px ${FONT_BODY}`;
    drawRtlParagraph(ctx, `ملاحظة: ${card.note}`, x + w - 38, ny + 14, w - 80, 22, 2);
  }

  return y + cardH;
}

function drawJobCardsPage1(data: ReportData, pageNumber: number, totalPages: number): HTMLCanvasElement {
  const palette = ACCENT_PALETTES[data.accent];
  const { canvas, ctx } = createPageCanvas();
  drawPageChrome(ctx, data, pageNumber, totalPages, 'بطاقات الوصف الوظيفي للقابلات (1)', THEME_EXTRAS.rose);

  let y = drawChapterBanner(
    ctx,
    126,
    'الفصل الثالث',
    'بطاقات الوصف الوظيفي للقابلات',
    THEME_EXTRAS.roseDeep,
    THEME_EXTRAS.gold
  );
  y += 28;

  // Colorful comparison table with strict column clipping & wrapping
  const colWidths = [245, 225, 290, CONTENT_W - (245 + 225 + 290)]; // role, dept, reportsTo, experience
  const colRightEdges = [
    PAGE_W - PAD_X,
    PAGE_W - PAD_X - colWidths[0],
    PAGE_W - PAD_X - colWidths[0] - colWidths[1],
    PAGE_W - PAD_X - colWidths[0] - colWidths[1] - colWidths[2],
  ];

  const tblGrad = ctx.createLinearGradient(PAGE_W - PAD_X, y, PAD_X, y);
  tblGrad.addColorStop(0, palette.primary);
  tblGrad.addColorStop(0.5, THEME_EXTRAS.royal);
  tblGrad.addColorStop(1, THEME_EXTRAS.rose);
  ctx.fillStyle = tblGrad;
  ctx.fillRect(PAD_X, y, CONTENT_W, 50);

  const headers = ['المسمى الوظيفي', 'القسم', 'الرئيس المباشر', 'الخبرة'];
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 15.5px ${FONT_BODY}`;
  headers.forEach((h, hi) => {
    ctx.fillText(h, colRightEdges[hi] - 14, y + 25);
    if (hi > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(colRightEdges[hi], y);
      ctx.lineTo(colRightEdges[hi], y + 50);
      ctx.stroke();
    }
  });
  y += 50;

  data.jobCards.slice(0, 3).forEach((c, idx) => {
    const rowH = 66;
    const bg = idx === 0 ? palette.soft : idx === 1 ? THEME_EXTRAS.royalSoft : THEME_EXTRAS.roseSoft;
    const tx = idx === 0 ? palette.deep : idx === 1 ? THEME_EXTRAS.royalDeep : THEME_EXTRAS.roseDeep;
    ctx.fillStyle = bg;
    ctx.fillRect(PAD_X, y, CONTENT_W, rowH);
    ctx.strokeStyle = '#DCE4E7';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(PAD_X, y, CONTENT_W, rowH);

    const values = [c.roleTitle, c.department, c.reportsTo, c.experience];
    values.forEach((val, vi) => {
      const rightEdge = colRightEdges[vi];
      const cw = colWidths[vi];
      if (vi > 0) {
        ctx.strokeStyle = '#DCE4E7';
        ctx.beginPath();
        ctx.moveTo(rightEdge, y);
        ctx.lineTo(rightEdge, y + rowH);
        ctx.stroke();
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(rightEdge - cw + 6, y + 4, cw - 12, rowH - 8);
      ctx.clip();
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = vi === 0 ? tx : '#233740';
      ctx.font = `${vi === 0 ? '700 14.5px' : '500 13.5px'} ${FONT_BODY}`;
      const lines = wrapLines(ctx, val, cw - 24).slice(0, 2);
      const lh = 20;
      const startY = y + rowH / 2 - ((lines.length - 1) * lh) / 2;
      lines.forEach((line, li) => ctx.fillText(line, rightEdge - 12, startY + li * lh));
      ctx.restore();
    });

    y += rowH;
  });

  y += 38;
  if (data.jobCards[0]) {
    drawJobCardCanvas(ctx, data.jobCards[0], 0, PAD_X, y, CONTENT_W, palette, false);
  }

  return canvas;
}

function drawJobCardsPage2(data: ReportData, pageNumber: number, totalPages: number): HTMLCanvasElement {
  const palette = ACCENT_PALETTES[data.accent];
  const { canvas, ctx } = createPageCanvas();
  drawPageChrome(ctx, data, pageNumber, totalPages, 'بطاقات الوصف الوظيفي للقابلات (2)', THEME_EXTRAS.rose);

  let y = 132;
  if (data.jobCards[1]) {
    y = drawJobCardCanvas(ctx, data.jobCards[1], 1, PAD_X, y, CONTENT_W, palette, true);
    y += 40;
  }
  if (data.jobCards[2]) {
    drawJobCardCanvas(ctx, data.jobCards[2], 2, PAD_X, y, CONTENT_W, palette, true);
  }

  return canvas;
}

function drawSupervisionPage(data: ReportData, pageNumber: number, totalPages: number): HTMLCanvasElement {
  const palette = ACCENT_PALETTES[data.accent];
  const { canvas, ctx } = createPageCanvas();
  drawPageChrome(ctx, data, pageNumber, totalPages, 'التوجيه والإشراف ومهام المشرفة', THEME_EXTRAS.emerald);

  let y = drawChapterBanner(
    ctx,
    126,
    'الفصل الرابع',
    'وظائف الإدارة الرئيسية: التوجيه والإشراف والقيادة',
    THEME_EXTRAS.emeraldDeep,
    palette.primary
  );
  y += 40;

  // Guidance card (Gold)
  const gH = 310;
  roundRectPath(ctx, PAD_X, y, CONTENT_W, gH, 16);
  ctx.fillStyle = '#FFFDF5';
  ctx.fill();
  ctx.strokeStyle = THEME_EXTRAS.goldBorder;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const gGrad = ctx.createLinearGradient(PAGE_W - PAD_X, y, PAD_X, y + 66);
  gGrad.addColorStop(0, '#A36F08');
  gGrad.addColorStop(1, THEME_EXTRAS.gold);
  roundTopRectPath(ctx, PAD_X, y, CONTENT_W, 66, 16);
  ctx.fillStyle = gGrad;
  ctx.fill();
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 28px ${FONT_DISPLAY}`;
  ctx.fillText(`1. ${data.supervision.guidanceTitle}`, PAGE_W - PAD_X - 28, y + 33);

  ctx.fillStyle = '#453108';
  ctx.font = `500 21px ${FONT_BODY}`;
  drawRtlParagraph(ctx, data.supervision.guidanceDefinition, PAGE_W - PAD_X - 28, y + 86, CONTENT_W - 56, 34, 2);

  const itemW = (CONTENT_W - 84) / 2;
  data.supervision.guidanceItems.slice(0, 4).forEach((item, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const ix = col === 0 ? PAGE_W - PAD_X - 28 - itemW : PAD_X + 28;
    const iy = y + 174 + row * 60;
    roundRectPath(ctx, ix, iy, itemW, 48, 10);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = THEME_EXTRAS.goldBorder;
    ctx.lineWidth = 2;
    ctx.stroke();

    roundRectPath(ctx, ix + itemW - 44, iy + 9, 30, 30, 6);
    ctx.fillStyle = THEME_EXTRAS.gold;
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 16px ${FONT_BODY}`;
    ctx.fillText(`${idx + 1}`, ix + itemW - 29, iy + 24);

    ctx.save();
    ctx.beginPath();
    ctx.rect(ix + 10, iy + 4, itemW - 68, 40);
    ctx.clip();
    ctx.textAlign = 'right';
    ctx.fillStyle = THEME_EXTRAS.goldDeep;
    ctx.font = `600 18px ${FONT_BODY}`;
    const gLine = wrapLines(ctx, item, itemW - 76)[0] || item;
    ctx.fillText(gLine, ix + itemW - 56, iy + 24);
    ctx.restore();
  });

  y += gH + 38;

  // Supervision concept (Royal Blue)
  const sH = 200;
  roundRectPath(ctx, PAD_X, y, CONTENT_W, sH, 16);
  ctx.fillStyle = THEME_EXTRAS.royalSoft;
  ctx.fill();
  ctx.strokeStyle = THEME_EXTRAS.royalBorder;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const rGrad = ctx.createLinearGradient(PAGE_W - PAD_X, y, PAD_X, y + 66);
  rGrad.addColorStop(0, THEME_EXTRAS.royalDeep);
  rGrad.addColorStop(1, THEME_EXTRAS.royal);
  roundTopRectPath(ctx, PAD_X, y, CONTENT_W, 66, 16);
  ctx.fillStyle = rGrad;
  ctx.fill();
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 28px ${FONT_DISPLAY}`;
  ctx.fillText(`2. ${data.supervision.supervisionTitle}`, PAGE_W - PAD_X - 28, y + 33);

  ctx.fillStyle = THEME_EXTRAS.royalDeep;
  ctx.font = `500 22px ${FONT_BODY}`;
  drawRtlParagraph(ctx, data.supervision.supervisionDefinition, PAGE_W - PAD_X - 28, y + 92, CONTENT_W - 56, 36, 3);

  y += sH + 46;

  // 7 Supervisor duties
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillStyle = THEME_EXTRAS.emeraldDeep;
  ctx.font = `700 30px ${FONT_DISPLAY}`;
  ctx.fillText(`3. ${data.supervision.supervisorDutiesTitle}`, PAGE_W - PAD_X, y);
  y += 58;

  const badgeColors = [palette.primary, THEME_EXTRAS.royal, THEME_EXTRAS.rose, THEME_EXTRAS.emerald, THEME_EXTRAS.gold, palette.primary, THEME_EXTRAS.rose];
  const rowSofts = [palette.soft, THEME_EXTRAS.royalSoft, THEME_EXTRAS.roseSoft, THEME_EXTRAS.emeraldSoft, THEME_EXTRAS.goldSoft, palette.soft, THEME_EXTRAS.roseSoft];

  const maxDutiesBottom = PAGE_H - 114;
  const visibleDuties = data.supervision.supervisorDuties.slice(0, 8);
  const dutyStep = Math.max(54, Math.min(74, Math.floor((maxDutiesBottom - y) / Math.max(1, visibleDuties.length))));
  const dutyBoxH = Math.max(46, dutyStep - 14);

  visibleDuties.forEach((duty, idx) => {
    const ry = y + idx * dutyStep;
    roundRectPath(ctx, PAD_X, ry, CONTENT_W, dutyBoxH, 12);
    ctx.fillStyle = rowSofts[idx % rowSofts.length];
    ctx.fill();
    ctx.strokeStyle = '#E0E7E9';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    roundRectPath(ctx, PAGE_W - PAD_X - 54, ry + Math.round((dutyBoxH - 36) / 2), 36, 36, 8);
    ctx.fillStyle = badgeColors[idx % badgeColors.length];
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 18px ${FONT_BODY}`;
    ctx.fillText(`${idx + 1}`, PAGE_W - PAD_X - 36, ry + dutyBoxH / 2);

    ctx.save();
    ctx.beginPath();
    ctx.rect(PAD_X + 18, ry + 4, CONTENT_W - 102, dutyBoxH - 8);
    ctx.clip();
    ctx.textAlign = 'right';
    ctx.fillStyle = '#1D3036';
    ctx.font = `600 20px ${FONT_BODY}`;
    const dLine = wrapLines(ctx, duty, CONTENT_W - 108)[0] || duty;
    ctx.fillText(dLine, PAGE_W - PAD_X - 72, ry + dutyBoxH / 2);
    ctx.restore();
  });

  return canvas;
}

function drawConclusionPage(data: ReportData, pageNumber: number, totalPages: number): HTMLCanvasElement {
  const palette = ACCENT_PALETTES[data.accent];
  const { canvas, ctx } = createPageCanvas();
  drawPageChrome(ctx, data, pageNumber, totalPages, 'الخاتمة والتوصيات والمراجع', THEME_EXTRAS.gold);

  let y = drawChapterBanner(
    ctx,
    126,
    'الفصل الخامس',
    'الخاتمة والتوصيات والمراجع',
    palette.deep,
    THEME_EXTRAS.emerald
  );
  y += 42;

  // Conclusion gradient box
  const concH = 235;
  const cGrad = ctx.createLinearGradient(PAGE_W - PAD_X, y, PAD_X, y + concH);
  cGrad.addColorStop(0, palette.soft);
  cGrad.addColorStop(1, THEME_EXTRAS.emeraldSoft);
  roundRectPath(ctx, PAD_X, y, CONTENT_W, concH, 18);
  ctx.fillStyle = cGrad;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillStyle = palette.deep;
  ctx.font = `700 28px ${FONT_DISPLAY}`;
  ctx.fillText('أولاً: الخاتمة', PAGE_W - PAD_X - 32, y + 26);

  ctx.fillStyle = '#173036';
  ctx.font = `500 22px ${FONT_BODY}`;
  drawRtlParagraph(ctx, data.conclusionText, PAGE_W - PAD_X - 32, y + 76, CONTENT_W - 64, 38, 4);

  y += concH + 46;

  // Recommendations (bounded cleanly above references & signatures)
  const sigY = PAGE_H - 300;
  const sigW = (CONTENT_W - 44) / 2;
  const sigH = 166;
  const visibleRecs = data.recommendations.slice(0, 5);
  const visibleRefs = data.references.slice(0, 5);

  ctx.fillStyle = THEME_EXTRAS.roseDeep;
  ctx.font = `700 30px ${FONT_DISPLAY}`;
  ctx.fillText('ثانياً: التوصيات', PAGE_W - PAD_X, y);
  y += 50;

  const refReserveH = Math.min(260, Math.max(146, visibleRefs.length * 52 + 42)) + 96;
  const maxRecsBottom = sigY - refReserveH;
  const recCount = Math.max(1, visibleRecs.length);
  const recStep = Math.max(70, Math.min(122, Math.floor((maxRecsBottom - y) / recCount)));
  const recBoxH = Math.max(60, recStep - 16);

  visibleRecs.forEach((rec, idx) => {
    const bg = idx % 3 === 0 ? palette.soft : idx % 3 === 1 ? THEME_EXTRAS.roseSoft : THEME_EXTRAS.goldSoft;
    const bd = idx % 3 === 0 ? palette.border : idx % 3 === 1 ? THEME_EXTRAS.roseBorder : THEME_EXTRAS.goldBorder;
    const badge = idx % 3 === 0 ? palette.primary : idx % 3 === 1 ? THEME_EXTRAS.rose : THEME_EXTRAS.gold;

    roundRectPath(ctx, PAD_X, y, CONTENT_W, recBoxH, 14);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = bd;
    ctx.lineWidth = 2;
    ctx.stroke();

    roundRectPath(ctx, PAGE_W - PAD_X - 56, y + Math.round((recBoxH - 36) / 2), 36, 36, 8);
    ctx.fillStyle = badge;
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 18px ${FONT_BODY}`;
    ctx.fillText(`${idx + 1}`, PAGE_W - PAD_X - 38, y + recBoxH / 2);

    ctx.save();
    ctx.beginPath();
    ctx.rect(PAD_X + 18, y + 6, CONTENT_W - 102, recBoxH - 12);
    ctx.clip();
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#1F3137';
    ctx.font = `600 ${recBoxH < 82 ? 18 : 20}px ${FONT_BODY}`;
    drawRtlParagraph(ctx, rec, PAGE_W - PAD_X - 74, y + (recBoxH < 82 ? 14 : 18), CONTENT_W - 104, recBoxH < 82 ? 26 : 31, 2);
    ctx.restore();
    y += recStep;
  });

  y += 22;

  // References (clamped cleanly above signature cards)
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillStyle = THEME_EXTRAS.royalDeep;
  ctx.font = `700 30px ${FONT_DISPLAY}`;
  ctx.fillText('ثالثاً: المراجع', PAGE_W - PAD_X, y);
  y += 48;

  const maxRefH = Math.max(120, sigY - y - 28);
  const refH = Math.min(maxRefH, Math.max(138, visibleRefs.length * 58 + 38));
  roundRectPath(ctx, PAD_X, y, CONTENT_W, refH, 16);
  ctx.fillStyle = THEME_EXTRAS.royalSoft;
  ctx.fill();
  ctx.strokeStyle = THEME_EXTRAS.royalBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.rect(PAD_X + 18, y + 10, CONTENT_W - 36, refH - 20);
  ctx.clip();
  let refY = y + 22;
  ctx.fillStyle = THEME_EXTRAS.royalDeep;
  ctx.font = `600 19.5px ${FONT_BODY}`;
  visibleRefs.forEach((ref, idx) => {
    if (refY + 24 < y + refH - 8) {
      refY = drawRtlParagraph(ctx, `${idx + 1}.  ${ref}`, PAGE_W - PAD_X - 28, refY, CONTENT_W - 56, 30, 2);
      refY += 12;
    }
  });
  ctx.restore();

  // Signature cards pinned cleanly near bottom

  // Student Card (Right)
  roundRectPath(ctx, PAGE_W - PAD_X - sigW, sigY, sigW, sigH, 16);
  ctx.fillStyle = palette.soft;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = palette.primary;
  ctx.font = `600 18px ${FONT_BODY}`;
  ctx.fillText('إعداد الطالبة', PAGE_W - PAD_X - sigW / 2, sigY + 28);
  ctx.fillStyle = palette.deep;
  ctx.font = `700 24px ${FONT_BODY}`;
  ctx.fillText(data.meta.studentName, PAGE_W - PAD_X - sigW / 2, sigY + 66);
  ctx.fillStyle = '#3B6470';
  ctx.font = `500 18px ${FONT_BODY}`;
  ctx.fillText(`${data.meta.major} – ${data.meta.level}`, PAGE_W - PAD_X - sigW / 2, sigY + 108);

  // Supervisor Card (Left)
  roundRectPath(ctx, PAD_X, sigY, sigW, sigH, 16);
  ctx.fillStyle = THEME_EXTRAS.roseSoft;
  ctx.fill();
  ctx.strokeStyle = THEME_EXTRAS.roseBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = THEME_EXTRAS.rose;
  ctx.font = `600 18px ${FONT_BODY}`;
  ctx.fillText('تقييم واعتماد الأستاذ/ة المشرف/ة', PAD_X + sigW / 2, sigY + 28);
  ctx.fillStyle = THEME_EXTRAS.roseDeep;
  ctx.font = `700 23px ${FONT_BODY}`;
  ctx.fillText(data.meta.supervisorName, PAD_X + sigW / 2, sigY + 66);

  ctx.save();
  ctx.setLineDash([7, 5]);
  ctx.strokeStyle = THEME_EXTRAS.rose;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAD_X + 100, sigY + 128);
  ctx.lineTo(PAD_X + sigW - 100, sigY + 128);
  ctx.stroke();
  ctx.restore();

  return canvas;
}

function drawUploadedImagePage(
  data: ReportData,
  title: string,
  caption: string,
  stampPosition: 'top' | 'bottom' | 'both',
  img: HTMLImageElement | null,
  idx: number,
  pageNumber: number,
  totalPages: number
): HTMLCanvasElement {
  const palette = ACCENT_PALETTES[data.accent];
  const { canvas, ctx } = createPageCanvas();
  drawPageChrome(ctx, data, pageNumber, totalPages, `ملحق مصوّر (${idx + 1})`, THEME_EXTRAS.rose);

  let y = 136;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillStyle = palette.deep;
  ctx.font = `700 32px ${FONT_DISPLAY}`;
  ctx.fillText(title || `مرفق مصوّر (${idx + 1})`, PAGE_W - PAD_X, y);
  y += 50;

  if (caption) {
    ctx.fillStyle = '#52656D';
    ctx.font = `400 20px ${FONT_BODY}`;
    y = drawRtlParagraph(ctx, caption, PAGE_W - PAD_X, y, CONTENT_W, 30, 2);
    y += 16;
  }

  const frameH = PAGE_H - y - 140;
  roundRectPath(ctx, PAD_X, y, CONTENT_W, frameH, 16);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 3;
  ctx.stroke();

  const barH = 66;
  const topBar = stampPosition === 'top' || stampPosition === 'both' ? barH : 0;
  const botBar = stampPosition === 'bottom' || stampPosition === 'both' ? barH : 0;

  if (topBar > 0) {
    const tGrad = ctx.createLinearGradient(PAGE_W - PAD_X, y, PAD_X, y);
    tGrad.addColorStop(0, palette.deep);
    tGrad.addColorStop(1, THEME_EXTRAS.rose);
    roundTopRectPath(ctx, PAD_X, y, CONTENT_W, barH, 16);
    ctx.fillStyle = tGrad;
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 18px ${FONT_BODY}`;
    ctx.fillText(formatStudentCreditLine(data), PAGE_W / 2, y + barH / 2);
  }

  if (img) {
    drawImageContain(ctx, img, PAD_X + 20, y + topBar + 20, CONTENT_W - 40, frameH - topBar - botBar - 40);
  }

  if (botBar > 0) {
    const by = y + frameH - barH;
    ctx.fillStyle = palette.soft;
    ctx.fillRect(PAD_X + 2, by, CONTENT_W - 4, barH - 2);
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(PAD_X, by);
    ctx.lineTo(PAGE_W - PAD_X, by);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.deep;
    ctx.font = `700 18px ${FONT_BODY}`;
    ctx.fillText(formatStudentCreditLine(data), PAGE_W / 2, by + barH / 2);
  }

  return canvas;
}

export async function generateColoredPdf(
  data: ReportData,
  onProgress?: (current: number, total: number, label: string) => void
): Promise<GeneratedPdfResult> {
  await waitForFontsWithTimeout(1800);

  const { includedSections, uploadedImages } = data;
  const activeImages = includedSections.uploadedImages
    ? uploadedImages.filter((i) => i.includeInPdf)
    : [];

  type PageTask = {
    label: string;
    render: (pageNumber: number, totalPages: number) => HTMLCanvasElement;
  };

  // Preload cover images + uploaded photos safely in parallel
  const [emblemImg, bannerImg, ...loadedExtras] = await Promise.all([
    includedSections.cover ? loadImageSafe(COVER_EMBLEM_SRC) : Promise.resolve(null),
    includedSections.cover ? loadImageSafe(COVER_BANNER_SRC) : Promise.resolve(null),
    ...activeImages.map((img) => loadImageSafe(img.dataUrl)),
  ]);

  const tasks: PageTask[] = [];
  if (includedSections.cover) {
    tasks.push({
      label: 'رسم صفحة الغلاف الملوّنة',
      render: (p, t) => drawCoverPage(data, emblemImg, bannerImg, p, t),
    });
  }
  if (includedSections.importance) {
    tasks.push({
      label: 'رسم المقدمة والأهمية',
      render: (p, t) => drawImportancePage(data, p, t),
    });
  }
  if (includedSections.orgChart) {
    tasks.push({
      label: 'رسم الهيكل التنظيمي الملوّن',
      render: (p, t) => drawOrgChartPage(data, p, t),
    });
  }
  if (includedSections.jobCards) {
    tasks.push({
      label: 'رسم بطاقة فني القبالة',
      render: (p, t) => drawJobCardsPage1(data, p, t),
    });
    tasks.push({
      label: 'رسم بطاقتي المشرفة والمساعدة',
      render: (p, t) => drawJobCardsPage2(data, p, t),
    });
  }
  if (includedSections.importance) {
    tasks.push({
      label: 'رسم التوجيه والإشراف ومهام المشرفة',
      render: (p, t) => drawSupervisionPage(data, p, t),
    });
  }
  if (includedSections.conclusion) {
    tasks.push({
      label: 'رسم الخاتمة والتوصيات والمراجع',
      render: (p, t) => drawConclusionPage(data, p, t),
    });
  }
  activeImages.forEach((item, idx) => {
    tasks.push({
      label: `إضافة الصورة المرفقة (${idx + 1})`,
      render: (p, t) =>
        drawUploadedImagePage(
          data,
          item.title,
          item.caption,
          item.stampPosition,
          loadedExtras[idx] || null,
          idx,
          p,
          t
        ),
    });
  });

  if (!tasks.length) {
    throw new Error('لا توجد صفحات مفعّلة للتصدير.');
  }

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  for (let i = 0; i < tasks.length; i++) {
    onProgress?.(i + 1, tasks.length, tasks[i].label);
    // Let UI paint progress counter smoothly on mobile
    await new Promise((r) => window.setTimeout(r, 10));

    const canvas = tasks[i].render(i + 1, tasks.length);
    const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.9);
    if (i > 0) pdf.addPage('a4', 'portrait');
    pdf.addImage(jpegDataUrl, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');

    // Release canvas backing memory immediately (important on Android Chrome)
    canvas.width = 0;
    canvas.height = 0;
  }

  const safeStudent = sanitizeFilename(data.meta.studentName, 'تكليف-القبالة');
  const filename = `تكليف-2-${safeStudent}.pdf`;
  const blob = pdf.output('blob');
  const blobUrl = URL.createObjectURL(blob);

  return {
    blob,
    blobUrl,
    filename,
    pageCount: tasks.length,
    fileSizeKb: Math.max(1, Math.round(blob.size / 1024)),
  };
}
