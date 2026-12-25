import { ACCENT_PALETTES, formatStudentCreditLine } from '../data/defaultReport';
import { ReportData, UploadedImageItem } from '../types/report';
import {
  canvasToBlobSafe,
  computeScaledDimensions,
  sanitizeFilename,
  triggerBlobDownload,
  waitForFontsWithTimeout,
} from './reportHelpers';

export function buildPlainTextReport(data: ReportData): string {
  const lines: string[] = [];

  lines.push(data.meta.instituteName);
  lines.push(data.meta.departmentName);
  lines.push(data.meta.reportKicker);
  lines.push('');
  lines.push(data.meta.reportTitle);
  lines.push(data.assignmentText);
  lines.push(data.meta.reportSubtitle);
  lines.push('');
  lines.push(`إعداد الطالبة: ${data.meta.studentName}`);
  lines.push(`التخصص والمستوى: ${data.meta.major} – ${data.meta.level}`);
  lines.push(`المادة: ${data.meta.courseName}`);
  lines.push(`إشراف: ${data.meta.supervisorName}`);
  lines.push(`العام الدراسي: ${data.meta.academicYear}`);
  lines.push('');
  lines.push('==================================================');
  lines.push('');

  lines.push('المقدمة:');
  data.introduction.forEach((p) => lines.push(p));
  lines.push('');

  lines.push('تعريف التوصيف الوظيفي (Job Description):');
  lines.push(data.supervision.jobDescDefinition);
  lines.push('');

  lines.push(`1. ${data.orgImportanceTitle}`);
  data.orgImportancePoints.forEach((pt) => lines.push(`• ${pt}`));
  lines.push('');

  lines.push(`2. ${data.jobCardImportanceTitle}`);
  data.jobCardImportancePoints.forEach((pt) => lines.push(`• ${pt}`));
  lines.push('');

  lines.push('3. الهيكل التنظيمي للمنشأة الصحية:');
  if (data.orgVariant === 'hospital') {
    const h = data.hospitalOrgLabels;
    lines.push(`- ${h.topDirector}`);
    lines.push(`  ├── ${h.medicalDirector}`);
    lines.push(`  │     ├── ${h.obGynHead}`);
    lines.push(`  │     └── الأقسام المساندة: ${h.supportDepts.join('، ')}`);
    lines.push(`  ├── ${h.midwiferyHead} ← ${h.laborSupervisor}`);
    lines.push(`  │     └── ${h.roles.join(' / ')}`);
    lines.push(`  └── ${h.adminDirector}`);
  } else {
    const c = data.healthCenterOrgLabels;
    lines.push(`- ${c.topDirector}`);
    lines.push(`  ├── ${c.medicalUnit}`);
    lines.push(`  ├── ${c.mchSupervisor}`);
    lines.push(`  │     └── ${c.roles.join(' / ')}`);
    lines.push(`  ├── الوحدات المساندة: ${c.supportUnits.join('، ')}`);
    lines.push(`  └── ${c.adminUnit}`);
  }
  lines.push('');

  lines.push('4. بطاقات الوصف الوظيفي للقابلات:');
  data.jobCards.forEach((card, idx) => {
    lines.push(`\n(${idx + 1}) ${card.roleTitle} (${card.englishTitle})`);
    lines.push(`القسم: ${card.department} | الرئيس المباشر: ${card.reportsTo}`);
    lines.push(`المؤهل: ${card.qualification}`);
    lines.push(`الخبرات: ${card.experience}`);
    lines.push(`المهارات: ${card.skills}`);
    lines.push(`الملخص العام للوظيفة: ${card.summary}`);
    lines.push('المهام:');
    card.responsibilities.forEach((r) => lines.push(`  • ${r}`));
    lines.push('المسؤوليات:');
    card.coreDuties.forEach((d) => lines.push(`  • ${d}`));
    if (card.note) lines.push(`ملاحظة: ${card.note}`);
  });
  lines.push('');

  lines.push('5. وظائف الإدارة الرئيسية (التوجيه والإشراف والقيادة):');
  lines.push(`${data.supervision.guidanceTitle}: ${data.supervision.guidanceDefinition}`);
  data.supervision.guidanceItems.forEach((g) => lines.push(`  • ${g}`));
  lines.push('');
  lines.push(`${data.supervision.supervisionTitle}: ${data.supervision.supervisionDefinition}`);
  lines.push('');
  lines.push(`${data.supervision.supervisorDutiesTitle}:`);
  data.supervision.supervisorDuties.forEach((d) => lines.push(`  • ${d}`));
  lines.push('');

  lines.push('6. الخاتمة والتوصيات:');
  lines.push('الخاتمة:');
  lines.push(data.conclusionText);
  lines.push('');
  lines.push('التوصيات:');
  data.recommendations.forEach((rec, i) => lines.push(`${i + 1}. ${rec}`));
  lines.push('');

  lines.push('7. المراجع:');
  data.references.forEach((ref, i) => lines.push(`${i + 1}. ${ref}`));
  lines.push('');
  lines.push(formatStudentCreditLine(data));

  return lines.join('\n');
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapArabicText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function downloadOrgChartPng(data: ReportData): Promise<void> {
  await waitForFontsWithTimeout(1800);

  const palette = ACCENT_PALETTES[data.accent];
  const width = 1600;
  const height = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  try {
    ctx.direction = 'rtl';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

  // Top colorful gradient bar
  const topGrad = ctx.createLinearGradient(0, 0, width, 0);
  topGrad.addColorStop(0, '#C68B13');
  topGrad.addColorStop(0.35, '#BE4B62');
  topGrad.addColorStop(1, palette.primary);
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, width, 16);

  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(42, 42, width - 84, height - 84);

  // Title header
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = palette.deep;
  ctx.font = '700 40px "Amiri", Georgia, serif';
  const titleText =
    data.orgVariant === 'hospital'
      ? 'الهيكل التنظيمي للمستشفى وقسم القبالة والتوليد'
      : 'الهيكل التنظيمي للمركز الصحي ووحدة رعاية الأمومة والقبالة';
  ctx.fillText(titleText, width / 2, 118);

  ctx.fillStyle = '#BE4B62';
  ctx.font = '600 20px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(
    `${data.meta.instituteName}  ·  ${data.meta.departmentName}  ·  ${data.meta.academicYear}`,
    width / 2,
    162
  );

  // Divider line
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(120, 198);
  ctx.lineTo(width - 120, 198);
  ctx.stroke();

  const drawColoredNode = (
    cx: number,
    cy: number,
    w: number,
    h: number,
    text: string,
    bg: string,
    border: string,
    textColor: string,
    fontSize = 20,
    fontWeight = '700'
  ) => {
    const x = cx - w / 2;
    const y = cy - h / 2;
    drawRoundedRect(ctx, x, y, w, h, 14);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = textColor;
    ctx.font = `${fontWeight} ${fontSize}px "IBM Plex Sans Arabic", sans-serif`;

    const lines = wrapArabicText(ctx, text, w - 28);
    const lineH = fontSize + 8;
    const startY = cy - ((lines.length - 1) * lineH) / 2;
    lines.forEach((line, i) => ctx.fillText(line, cx, startY + i * lineH));
  };

  ctx.strokeStyle = '#7D9AA4';
  ctx.lineWidth = 3;

  if (data.orgVariant === 'hospital') {
    const h = data.hospitalOrgLabels;
    // Level 1: Top Director (Teal)
    drawColoredNode(800, 275, 440, 78, h.topDirector, palette.primary, palette.deep, '#FFFFFF', 24);

    // Connector L1 -> L2
    ctx.beginPath();
    ctx.moveTo(800, 314);
    ctx.lineTo(800, 360);
    ctx.moveTo(310, 360);
    ctx.lineTo(1290, 360);
    ctx.moveTo(310, 360);
    ctx.lineTo(310, 398);
    ctx.moveTo(800, 360);
    ctx.lineTo(800, 398);
    ctx.moveTo(1290, 360);
    ctx.lineTo(1290, 398);
    ctx.stroke();

    // Level 2: Royal Medical, Soft Rose Midwifery, Gold Admin
    drawColoredNode(1290, 436, 350, 74, h.medicalDirector, '#26599C', '#183B6A', '#FFFFFF', 21);
    drawColoredNode(800, 436, 370, 74, h.midwiferyHead, '#FCEEF1', '#EBC2CB', '#8B2D41', 21);
    drawColoredNode(310, 436, 350, 74, h.adminDirector, '#C68B13', '#8E6207', '#FFFFFF', 21);

    // Connector L2 -> L3
    ctx.beginPath();
    ctx.moveTo(1290, 473);
    ctx.lineTo(1290, 545);
    ctx.moveTo(800, 473);
    ctx.lineTo(800, 545);
    ctx.stroke();

    // Level 3: OB/GYN (Soft Royal) & Labor Supervisor (Rich Rose)
    drawColoredNode(1290, 582, 350, 74, h.obGynHead, '#EBF2FB', '#B9D0EC', '#183B6A', 20);
    drawColoredNode(800, 582, 395, 76, h.laborSupervisor, '#BE4B62', '#8B2D41', '#FFFFFF', 21);

    // Support depts box (Emerald)
    ctx.strokeStyle = '#6FB094';
    ctx.beginPath();
    ctx.moveTo(1290, 619);
    ctx.lineTo(1290, 672);
    ctx.stroke();

    drawRoundedRect(ctx, 1110, 672, 360, 224, 14);
    ctx.fillStyle = '#E9F6F0';
    ctx.fill();
    ctx.strokeStyle = '#9AD1B8';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#0F5239';
    ctx.font = '700 19px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText('الأقسام الطبية المساندة', 1290, 706);
    ctx.fillStyle = '#185E44';
    ctx.font = '600 17px "IBM Plex Sans Arabic", sans-serif';
    h.supportDepts.slice(0, 4).forEach((d, idx) => {
      const label = wrapArabicText(ctx, `• ${d}`, 320)[0] || '';
      ctx.fillText(label, 1290, 748 + idx * 38);
    });

    // Level 4: Midwifery team roles
    ctx.strokeStyle = '#D99AA8';
    ctx.beginPath();
    ctx.moveTo(800, 620);
    ctx.lineTo(800, 672);
    ctx.moveTo(220, 672);
    ctx.lineTo(940, 672);
    ctx.moveTo(220, 672);
    ctx.lineTo(220, 712);
    ctx.moveTo(580, 672);
    ctx.lineTo(580, 712);
    ctx.moveTo(940, 672);
    ctx.lineTo(940, 712);
    ctx.stroke();

    drawColoredNode(940, 760, 285, 96, h.roles[0] || '', palette.soft, palette.border, palette.deep, 19);
    drawColoredNode(580, 760, 285, 96, h.roles[1] || '', '#FCEEF1', '#EBC2CB', '#8B2D41', 19);
    drawColoredNode(220, 760, 285, 96, h.roles[2] || '', '#E9F6F0', '#B3DECB', '#0F5239', 18);

    // Admin support box (Warm Gold)
    ctx.strokeStyle = '#E0C070';
    ctx.beginPath();
    ctx.moveTo(310, 473);
    ctx.lineTo(310, 545);
    ctx.stroke();
    drawRoundedRect(ctx, 130, 545, 360, 102, 12);
    ctx.fillStyle = '#FEF7E0';
    ctx.fill();
    ctx.strokeStyle = '#ECD48A';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#7A5406';
    ctx.font = '600 17px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText('التموين · الجدولة · الإحصاء · الجودة', 310, 596);

    // Dashed coordination line
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = '#BE4B62';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(1115, 582);
    ctx.lineTo(998, 582);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#BE4B62';
    ctx.font = '600 15px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText('تنسيق مباشر', 1057, 558);
  } else {
    const c = data.healthCenterOrgLabels;
    drawColoredNode(800, 280, 440, 80, c.topDirector, palette.primary, palette.deep, '#FFFFFF', 24);

    ctx.beginPath();
    ctx.moveTo(800, 320);
    ctx.lineTo(800, 376);
    ctx.moveTo(310, 376);
    ctx.lineTo(1290, 376);
    ctx.moveTo(310, 376);
    ctx.lineTo(310, 420);
    ctx.moveTo(800, 376);
    ctx.lineTo(800, 420);
    ctx.moveTo(1290, 376);
    ctx.lineTo(1290, 420);
    ctx.stroke();

    drawColoredNode(1290, 462, 350, 80, c.medicalUnit, '#26599C', '#183B6A', '#FFFFFF', 20);
    drawColoredNode(800, 462, 405, 82, c.mchSupervisor, '#BE4B62', '#8B2D41', '#FFFFFF', 20);
    drawColoredNode(310, 462, 350, 80, c.adminUnit, '#C68B13', '#8E6207', '#FFFFFF', 20);

    // Support units (Emerald)
    ctx.strokeStyle = '#6FB094';
    ctx.beginPath();
    ctx.moveTo(1290, 502);
    ctx.lineTo(1290, 570);
    ctx.stroke();

    drawRoundedRect(ctx, 1110, 570, 360, 220, 14);
    ctx.fillStyle = '#E9F6F0';
    ctx.fill();
    ctx.strokeStyle = '#9AD1B8';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#0F5239';
    ctx.font = '700 19px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText('الوحدات المساندة بالمركز', 1290, 610);
    ctx.fillStyle = '#185E44';
    ctx.font = '600 18px "IBM Plex Sans Arabic", sans-serif';
    c.supportUnits.slice(0, 3).forEach((u, idx) => {
      const label = wrapArabicText(ctx, `• ${u}`, 320)[0] || '';
      ctx.fillText(label, 1290, 662 + idx * 44);
    });

    // Midwifery roles
    ctx.strokeStyle = '#D99AA8';
    ctx.beginPath();
    ctx.moveTo(800, 503);
    ctx.lineTo(800, 580);
    ctx.moveTo(460, 580);
    ctx.lineTo(880, 580);
    ctx.moveTo(460, 580);
    ctx.lineTo(460, 628);
    ctx.moveTo(880, 580);
    ctx.lineTo(880, 628);
    ctx.stroke();

    drawColoredNode(880, 682, 345, 108, c.roles[0] || '', palette.soft, palette.border, palette.deep, 19);
    drawColoredNode(460, 682, 345, 108, c.roles[1] || '', '#FCEEF1', '#EBC2CB', '#8B2D41', 19);
  }

  // Colorful Footer student credit stamp
  const footGrad = ctx.createLinearGradient(43, 0, width - 43, 0);
  footGrad.addColorStop(0, '#BE4B62');
  footGrad.addColorStop(0.5, palette.primary);
  footGrad.addColorStop(1, '#187A56');
  ctx.fillStyle = footGrad;
  ctx.fillRect(43, height - 112, width - 86, 69);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 21px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(formatStudentCreditLine(data), width / 2, height - 77);

  const blob = await canvasToBlobSafe(canvas, 'image/png');
  const safeStudent = sanitizeFilename(data.meta.studentName, 'تكليف-القبالة');
  triggerBlobDownload(blob, `الهيكل-التنظيمي-${safeStudent}.png`);
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function downloadStampedImagePng(
  item: UploadedImageItem,
  data: ReportData
): Promise<void> {
  await waitForFontsWithTimeout(1800);

  const palette = ACCENT_PALETTES[data.accent];
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Image failed to load'));
    el.src = item.dataUrl;
  });

  if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
    throw new Error('Invalid image dimensions');
  }

  const maxW = 1600;
  const scaled = computeScaledDimensions(img.naturalWidth, img.naturalHeight, maxW);
  const drawW = Math.max(960, Math.min(maxW, scaled.width));
  const drawH = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * drawW));
  const barH = 92;
  const topH = item.stampPosition === 'top' || item.stampPosition === 'both' ? barH : 0;
  const bottomH = item.stampPosition === 'bottom' || item.stampPosition === 'both' ? barH : 0;

  const canvas = document.createElement('canvas');
  canvas.width = drawW;
  canvas.height = drawH + topH + bottomH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  try {
    ctx.direction = 'rtl';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const credit = formatStudentCreditLine(data);

    if (topH > 0) {
      ctx.fillStyle = palette.primary;
      ctx.fillRect(0, 0, canvas.width, topH);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 ${Math.max(18, Math.round(canvas.width * 0.017))}px "IBM Plex Sans Arabic", sans-serif`;
      const topLine = wrapArabicText(ctx, item.title || credit, canvas.width - 48)[0] || credit;
      ctx.fillText(topLine, canvas.width / 2, topH / 2 - (item.title ? 12 : 0));
      if (item.title) {
        ctx.font = `400 ${Math.max(15, Math.round(canvas.width * 0.0125))}px "IBM Plex Sans Arabic", sans-serif`;
        ctx.fillStyle = '#E6F2F4';
        ctx.fillText(
          `${data.meta.instituteName}  ·  ${data.meta.departmentName}`,
          canvas.width / 2,
          topH / 2 + 16
        );
      }
    }

    ctx.drawImage(img, 0, topH, drawW, drawH);

    if (bottomH > 0) {
      const by = topH + drawH;
      ctx.fillStyle = palette.soft;
      ctx.fillRect(0, by, canvas.width, bottomH);
      ctx.fillStyle = palette.primary;
      ctx.fillRect(0, by, canvas.width, 3);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = palette.deep;
      ctx.font = `600 ${Math.max(17, Math.round(canvas.width * 0.0155))}px "IBM Plex Sans Arabic", sans-serif`;
      ctx.fillText(credit, canvas.width / 2, by + bottomH / 2);
    }

    const blob = await canvasToBlobSafe(canvas, 'image/png');
    const safeName = sanitizeFilename(item.title, 'صورة-موقعة');
    triggerBlobDownload(blob, `${safeName}.png`);
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
