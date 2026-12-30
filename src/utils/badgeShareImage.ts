import { format } from 'date-fns';
import { Language } from '../types/health';
import { WhoopBadgeShape, WhoopBadgeTone } from '../components/common/WhoopBadgeIcon';
import { AchievementBadge, AchievementSummary } from './achievementBadges';

export interface RenderedBadgeCard {
  blob: Blob;
  dataUrl: string;
  fileName: string;
}

const TONE_PALETTE: Record<
  WhoopBadgeTone,
  {
    primary: string;
    ombreStart: string;
    ombreEnd: string;
    glow: string;
    softBg: string;
    border: string;
  }
> = {
  gold: {
    primary: '#F59E0B',
    ombreStart: '#FEF3C7',
    ombreEnd: '#B45309',
    glow: 'rgba(245, 158, 11, 0.28)',
    softBg: 'rgba(245, 158, 11, 0.14)',
    border: 'rgba(250, 204, 21, 0.52)',
  },
  emerald: {
    primary: '#34D399',
    ombreStart: '#A7F3D0',
    ombreEnd: '#0D9488',
    glow: 'rgba(52, 211, 153, 0.26)',
    softBg: 'rgba(52, 211, 153, 0.14)',
    border: 'rgba(74, 222, 128, 0.52)',
  },
  coral: {
    primary: '#FB7185',
    ombreStart: '#FECDD3',
    ombreEnd: '#BE123C',
    glow: 'rgba(251, 113, 133, 0.26)',
    softBg: 'rgba(251, 113, 133, 0.14)',
    border: 'rgba(251, 113, 133, 0.52)',
  },
  violet: {
    primary: '#A78BFA',
    ombreStart: '#DDD6FE',
    ombreEnd: '#4338CA',
    glow: 'rgba(167, 139, 250, 0.26)',
    softBg: 'rgba(167, 139, 250, 0.14)',
    border: 'rgba(167, 139, 250, 0.52)',
  },
  blue: {
    primary: '#38BDF8',
    ombreStart: '#BAE6FD',
    ombreEnd: '#4F46E5',
    glow: 'rgba(56, 189, 248, 0.26)',
    softBg: 'rgba(56, 189, 248, 0.14)',
    border: 'rgba(56, 189, 248, 0.52)',
  },
  slate: {
    primary: '#CBD5E1',
    ombreStart: '#94A3B8',
    ombreEnd: '#475569',
    glow: 'rgba(148, 163, 184, 0.20)',
    softBg: 'rgba(148, 163, 184, 0.12)',
    border: 'rgba(148, 163, 184, 0.45)',
  },
};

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
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCanvasSparkle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string
) {
  const ir = r * 0.28;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx + ir, cy - ir, cx + r, cy);
  ctx.quadraticCurveTo(cx + ir, cy + ir, cx, cy + r);
  ctx.quadraticCurveTo(cx - ir, cy + ir, cx - r, cy);
  ctx.quadraticCurveTo(cx - ir, cy - ir, cx, cy - r);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.fill();
  ctx.restore();
}

function traceMedallionShape(
  ctx: CanvasRenderingContext2D,
  shape: WhoopBadgeShape,
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  lobes: number
) {
  ctx.beginPath();
  if (shape === 'hexagon' || shape === 'octagon') {
    const sides = shape === 'hexagon' ? 6 : 8;
    const offset = ((shape === 'hexagon' ? -90 : -67.5) * Math.PI) / 180;
    for (let i = 0; i < sides; i++) {
      const a = offset + (i * 2 * Math.PI) / sides;
      const x = cx + rOuter * Math.cos(a);
      const y = cy + rOuter * Math.sin(a);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    return;
  }

  if (shape === 'shield') {
    const topY = cy - rOuter * 0.96;
    const sideY = cy - rOuter * 0.62;
    const midY = cy + rOuter * 0.16;
    const botY = cy + rOuter * 1.02;
    const halfW = rOuter * 0.88;
    ctx.moveTo(cx, topY);
    ctx.lineTo(cx + halfW, sideY);
    ctx.quadraticCurveTo(cx + halfW * 0.96, midY, cx, botY);
    ctx.quadraticCurveTo(cx - halfW * 0.96, midY, cx - halfW, sideY);
    ctx.closePath();
    return;
  }

  for (let i = 0; i < lobes; i++) {
    const a1 = (i * 2 * Math.PI) / lobes;
    const aMid = ((i + 0.5) * 2 * Math.PI) / lobes;
    const a2 = ((i + 1) * 2 * Math.PI) / lobes;

    const x1 = cx + rInner * Math.cos(a1);
    const y1 = cy + rInner * Math.sin(a1);
    const xc = cx + rOuter * Math.cos(aMid);
    const yc = cy + rOuter * Math.sin(aMid);
    const x2 = cx + rInner * Math.cos(a2);
    const y2 = cy + rInner * Math.sin(a2);

    if (i === 0) ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(xc, yc, x2, y2);
  }
  ctx.closePath();
}

function drawScallopedMedallion(
  ctx: CanvasRenderingContext2D,
  shape: WhoopBadgeShape,
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  lobes: number,
  palette: {
    primary: string;
    ombreStart: string;
    ombreEnd: string;
    softBg: string;
    border: string;
  },
  unlocked: boolean,
  tierLevel = 0,
  maxTier = 0
) {
  ctx.save();

  const ombreGrad = ctx.createLinearGradient(
    cx - rOuter,
    cy - rOuter,
    cx + rOuter,
    cy + rOuter
  );
  if (unlocked) {
    ombreGrad.addColorStop(0, palette.ombreStart);
    ombreGrad.addColorStop(0.5, palette.primary);
    ombreGrad.addColorStop(1, palette.ombreEnd);
  } else {
    ombreGrad.addColorStop(0, 'rgba(148, 163, 184, 0.45)');
    ombreGrad.addColorStop(1, 'rgba(100, 116, 139, 0.35)');
  }

  traceMedallionShape(ctx, shape, cx, cy, rOuter, rInner, lobes);
  ctx.fillStyle = unlocked ? 'rgba(16, 21, 31, 0.85)' : palette.softBg;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = ombreGrad;
  ctx.lineJoin = 'round';
  ctx.stroke();

  if (unlocked) {
    if (shape === 'scallop') {
      const ringAngles = [-0.42, 0.0, 0.42];
      ringAngles.forEach(angle => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        ctx.globalAlpha = 0.34;
        ctx.beginPath();
        ctx.ellipse(0, 0, rInner * 0.91, rInner * 0.74, 0, 0, Math.PI * 2);
        ctx.lineWidth = 2;
        ctx.strokeStyle = ombreGrad;
        ctx.stroke();
        ctx.restore();
      });
    } else {
      ctx.save();
      ctx.globalAlpha = 0.32;
      traceMedallionShape(ctx, shape, cx, cy, rOuter * 0.84, rInner * 0.84, lobes);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = ombreGrad;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
    }
  }

  // Dark inner core matching badge shape
  if (shape === 'scallop') {
    ctx.beginPath();
    ctx.arc(cx, cy, rInner * 0.68, 0, Math.PI * 2);
  } else {
    traceMedallionShape(ctx, shape, cx, cy, rOuter * 0.66, rInner * 0.66, lobes);
  }
  ctx.fillStyle = 'rgba(14, 18, 26, 0.94)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = unlocked ? ombreGrad : palette.border;
  ctx.lineJoin = 'round';
  ctx.stroke();

  if (unlocked) {
    drawCanvasSparkle(ctx, cx, cy - rOuter - 8, 14, palette.ombreStart);
  }

  // Synchronized tier evolution filigree & pips for chain levels 1..6
  const lvl = Math.max(0, Math.min(6, Math.round(tierLevel || 0)));
  if (lvl > 0) {
    const pipColor = unlocked ? palette.ombreStart : palette.border;
    const isFinale = (maxTier >= 5 && lvl >= maxTier) || lvl >= 6;

    if (lvl >= 2) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, rInner * 0.84, 0, Math.PI * 2);
      if (lvl === 2) ctx.setLineDash([10, 10]);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = pipColor;
      ctx.globalAlpha = unlocked ? 0.45 : 0.35;
      ctx.stroke();
      ctx.restore();
    }

    if (lvl >= 3) {
      drawCanvasSparkle(ctx, cx - rOuter * 0.88, cy, 10, pipColor);
      drawCanvasSparkle(ctx, cx + rOuter * 0.88, cy, 10, pipColor);
    }

    if (lvl >= 4) {
      ctx.save();
      ctx.strokeStyle = pipColor;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.globalAlpha = unlocked ? 0.8 : 0.45;
      [45, 135, 225, 315].forEach(deg => {
        const rad = (deg * Math.PI) / 180;
        ctx.beginPath();
        ctx.moveTo(cx + rOuter * 0.9 * Math.cos(rad), cy + rOuter * 0.9 * Math.sin(rad));
        ctx.lineTo(cx + rOuter * 1.08 * Math.cos(rad), cy + rOuter * 1.08 * Math.sin(rad));
        ctx.stroke();
      });
      ctx.restore();
    }

    if (lvl >= 5) {
      ctx.save();
      ctx.strokeStyle = pipColor;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 34, cy - rOuter + 14);
      ctx.lineTo(cx, cy - rOuter - 4);
      ctx.lineTo(cx + 34, cy - rOuter + 14);
      ctx.stroke();
      ctx.restore();
    }

    if (isFinale) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, rOuter * 1.12, 0, Math.PI * 2);
      ctx.setLineDash([8, 12]);
      ctx.lineWidth = 3;
      ctx.strokeStyle = pipColor;
      ctx.globalAlpha = unlocked ? 0.65 : 0.4;
      ctx.stroke();
      ctx.restore();
      drawCanvasSparkle(ctx, cx, cy - rOuter - 18, 18, palette.ombreStart);
    }

    const span = Math.min(115, (lvl - 1) * 24);
    const pipAngles =
      lvl === 1
        ? [90]
        : Array.from({ length: lvl }, (_, idx) => 90 - span / 2 + (idx * span) / (lvl - 1));
    pipAngles.forEach(deg => {
      const rad = (deg * Math.PI) / 180;
      const px = cx + rOuter * 1.05 * Math.cos(rad);
      const py = cy + rOuter * 1.05 * Math.sin(rad);
      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, 8.5, 0, Math.PI * 2);
      if (unlocked) {
        ctx.fillStyle = pipColor;
        ctx.fill();
      } else {
        ctx.lineWidth = 3;
        ctx.strokeStyle = pipColor;
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  ctx.restore();
}

function drawBadgeVectorSymbol(
  ctx: CanvasRenderingContext2D,
  iconKey: AchievementBadge['iconKey'],
  cx: number,
  cy: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (iconKey === 'flame') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 42);
    ctx.bezierCurveTo(cx + 32, cy - 12, cx + 30, cy + 36, cx, cy + 40);
    ctx.bezierCurveTo(cx - 30, cy + 36, cx - 32, cy - 12, cx, cy - 42);
    ctx.stroke();
  } else if (iconKey === 'zap') {
    ctx.beginPath();
    ctx.moveTo(cx + 8, cy - 42);
    ctx.lineTo(cx - 24, cy + 4);
    ctx.lineTo(cx + 2, cy + 4);
    ctx.lineTo(cx - 8, cy + 42);
    ctx.lineTo(cx + 24, cy - 4);
    ctx.lineTo(cx - 2, cy - 4);
    ctx.closePath();
    ctx.stroke();
  } else if (iconKey === 'activity') {
    ctx.beginPath();
    ctx.moveTo(cx - 40, cy);
    ctx.lineTo(cx - 20, cy);
    ctx.lineTo(cx - 8, cy - 30);
    ctx.lineTo(cx + 8, cy + 30);
    ctx.lineTo(cx + 20, cy);
    ctx.lineTo(cx + 40, cy);
    ctx.stroke();
  } else if (iconKey === 'dumbbell') {
    ctx.beginPath();
    ctx.moveTo(cx - 26, cy);
    ctx.lineTo(cx + 26, cy);
    ctx.stroke();
    drawRoundedRect(ctx, cx - 36, cy - 20, 12, 40, 4);
    ctx.stroke();
    drawRoundedRect(ctx, cx + 24, cy - 20, 12, 40, 4);
    ctx.stroke();
  } else if (iconKey === 'shield') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 40);
    ctx.lineTo(cx + 32, cy - 26);
    ctx.quadraticCurveTo(cx + 30, cy + 16, cx, cy + 40);
    ctx.quadraticCurveTo(cx - 30, cy + 16, cx - 32, cy - 26);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy + 2);
    ctx.lineTo(cx - 3, cy + 12);
    ctx.lineTo(cx + 15, cy - 10);
    ctx.stroke();
  } else if (iconKey === 'crown') {
    ctx.beginPath();
    ctx.moveTo(cx - 34, cy + 24);
    ctx.lineTo(cx - 38, cy - 18);
    ctx.lineTo(cx - 14, cy + 4);
    ctx.lineTo(cx, cy - 30);
    ctx.lineTo(cx + 14, cy + 4);
    ctx.lineTo(cx + 38, cy - 18);
    ctx.lineTo(cx + 34, cy + 24);
    ctx.closePath();
    ctx.stroke();
  } else if (iconKey === 'target') {
    ctx.beginPath();
    ctx.arc(cx, cy, 36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (iconKey === 'calendar') {
    drawRoundedRect(ctx, cx - 32, cy - 26, 64, 58, 10);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 32, cy - 6);
    ctx.lineTo(cx + 32, cy - 6);
    ctx.moveTo(cx - 16, cy - 36);
    ctx.lineTo(cx - 16, cy - 18);
    ctx.moveTo(cx + 16, cy - 36);
    ctx.lineTo(cx + 16, cy - 18);
    ctx.stroke();
  } else {
    // Trophy / Award / Medal / Sparkles crown medal
    ctx.beginPath();
    ctx.arc(cx, cy - 8, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy + 18);
    ctx.lineTo(cx - 20, cy + 44);
    ctx.lineTo(cx, cy + 34);
    ctx.lineTo(cx + 20, cy + 44);
    ctx.lineTo(cx + 12, cy + 18);
    ctx.stroke();
  }

  ctx.restore();
}

async function loadSvgElementAsImage(
  svgEl: SVGSVGElement,
  color: string
): Promise<HTMLImageElement | null> {
  try {
    const clone = svgEl.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', '96');
    clone.setAttribute('height', '96');
    clone.setAttribute('stroke', color);
    clone.removeAttribute('class');
    const svgStr = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('SVG rasterize failed'));
        img.src = url;
      });
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return null;
  }
}

/**
 * Renders a crisp 1080x1350 WHOOP-inspired dark-glass PNG share card for an achievement badge.
 */
export async function generateBadgeShareImage(
  badge: AchievementBadge,
  summary: AchievementSummary,
  userName: string,
  language: Language = 'vi',
  svgIconEl?: SVGSVGElement | null
): Promise<RenderedBadgeCard> {
  const isVI = language === 'vi';
  const width = 1080;
  const height = 1350;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  const palette = TONE_PALETTE[badge.unlocked ? badge.tone : 'slate'];

  // 1. Dark Layered Charcoal Background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#12161D');
  bgGrad.addColorStop(0.5, '#171E29');
  bgGrad.addColorStop(1, '#10141B');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Ambient Sunlit Gold + Badge Glow
  const topGlow = ctx.createRadialGradient(width / 2, 430, 40, width / 2, 430, 520);
  topGlow.addColorStop(0, palette.glow);
  topGlow.addColorStop(0.55, 'rgba(245, 158, 11, 0.08)');
  topGlow.addColorStop(1, 'transparent');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, width, height);

  // Outer Glass Card Frame
  drawRoundedRect(ctx, 48, 48, width - 96, height - 96, 48);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
  ctx.stroke();

  // Header Brand + Date
  ctx.fillStyle = '#FACC15';
  ctx.font = '700 26px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('NUTRIFIT · ACHIEVEMENT', 100, 128);

  const displayDate = badge.unlockedDate
    ? badge.unlockedDate.split('-').reverse().join('/')
    : format(new Date(), 'dd/MM/yyyy');
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 24px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(displayDate, width - 100, 128);

  // Top divider
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(100, 162, width - 200, 2);

  // Hero Medallion (distinct geometric shape per category + restrained 2-tone ombre)
  drawScallopedMedallion(
    ctx,
    badge.shape,
    width / 2,
    420,
    182,
    162,
    20,
    palette,
    badge.unlocked,
    badge.maxLevel > 1 ? badge.level : 0,
    badge.maxLevel
  );
  const symbolColor = badge.unlocked ? '#FFFFFF' : palette.primary;
  const svgImage = svgIconEl ? await loadSvgElementAsImage(svgIconEl, symbolColor) : null;
  if (svgImage) {
    ctx.drawImage(svgImage, width / 2 - 48, 420 - 48, 96, 96);
  } else {
    drawBadgeVectorSymbol(ctx, badge.iconKey, width / 2, 420, symbolColor);
  }

  // Status Pill above hero metric
  const pillText = badge.unlocked
    ? isVI
      ? 'ĐÃ CHINH PHỤC'
      : 'UNLOCKED'
    : `${badge.progressPct}% ${isVI ? 'TIẾN ĐỘ' : 'PROGRESS'}`;
  ctx.font = '700 22px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  const pillWidth = Math.max(220, ctx.measureText(pillText).width + 64);
  drawRoundedRect(ctx, (width - pillWidth) / 2, 636, pillWidth, 48, 24);
  ctx.fillStyle = palette.softBg;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = palette.border;
  ctx.stroke();

  ctx.fillStyle = palette.primary;
  ctx.textAlign = 'center';
  ctx.fillText(pillText, width / 2, 668);

  // Hero Metric Callout
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 74px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(badge.heroMetric, width / 2, 770);

  // Badge Title & Criteria
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '600 40px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(badge.title, width / 2, 838);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '400 28px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(badge.subtitle, width / 2, 888);

  // Three non-sensitive achievement progress summary cards
  const cards = [
    {
      label: isVI ? 'DẤU ẤN MỖI NGÀY' : 'LOGGED DAYS',
      value: `${summary.dailyMarkDays} ${isVI ? 'ngày' : 'd'}`,
      accent: '#4ADE80',
    },
    {
      label: isVI ? 'BỮA TỰ NẤU' : 'HOME COOKED',
      value: `${summary.homeCookedMealsCount} ${isVI ? 'bữa' : 'meals'}`,
      accent: '#FACC15',
    },
    {
      label: isVI ? 'BUỔI VẬN ĐỘNG' : 'SESSIONS',
      value: `${summary.totalWorkoutSessions} ${isVI ? 'buổi' : 'sessions'}`,
      accent: '#34D399',
    },
  ];

  const cardWidth = 276;
  const cardGap = 26;
  const startX = (width - (cardWidth * 3 + cardGap * 2)) / 2;

  cards.forEach((c, idx) => {
    const cx = startX + idx * (cardWidth + cardGap);
    const cy = 958;
    drawRoundedRect(ctx, cx, cy, cardWidth, 168, 28);
    ctx.fillStyle = 'rgba(16, 20, 27, 0.78)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 18px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(c.label, cx + cardWidth / 2, cy + 56);

    ctx.fillStyle = c.accent;
    ctx.font = '700 38px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(c.value, cx + cardWidth / 2, cy + 116);
  });

  // Footer
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(100, 1185, width - 200, 2);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '600 28px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(userName || 'NutriFit Athlete', 100, 1248);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#FACC15';
  ctx.font = '600 24px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(
    `${summary.unlockedCount}/${summary.totalCount} ${isVI ? 'Huy hiệu' : 'Badges'}`,
    width - 100,
    1248
  );

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(b => {
      if (b) resolve(b);
      else reject(new Error('Failed to encode PNG badge image'));
    }, 'image/png');
  });

  const dataUrl = canvas.toDataURL('image/png');
  const fileName = `NutriFit_Badge_${badge.id}_${format(new Date(), 'yyyy-MM-dd')}.png`;
  return { blob, dataUrl, fileName };
}

export async function shareOrDownloadBadgeCard(
  card: RenderedBadgeCard,
  badge: AchievementBadge,
  preferShareSheet: boolean
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([card.blob], card.fileName, { type: 'image/png' });

  if (
    preferShareSheet &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function'
  ) {
    try {
      const canShareFiles =
        typeof navigator.canShare === 'function'
          ? navigator.canShare({ files: [file] })
          : false;
      if (canShareFiles) {
        await navigator.share({
          files: [file],
          title: `NutriFit · ${badge.title}`,
          text: `${badge.title} — ${badge.heroMetric}`,
        });
        return 'shared';
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        return 'cancelled';
      }
      // Fallback to download below
    }
  }

  const url = URL.createObjectURL(card.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = card.fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return 'downloaded';
}
