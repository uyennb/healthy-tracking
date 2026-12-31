import { format } from 'date-fns';
import { Language } from '../types/health';
import { WhoopBadgeTone } from '../components/common/WhoopBadgeIcon';
import { AchievementBadge, AchievementSummary } from './achievementBadges';
import { resolveAchievementBadgeArtwork } from './badgeArtworkResolver';
import {
  MILESTONE_FONT_FAMILY,
  ensureMilestoneFontLoaded,
  getMilestoneOverlayLayout,
} from './milestoneOverlayLayout';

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

async function loadBadgeArtworkImage(src: string): Promise<HTMLImageElement | null> {
  if (typeof Image === 'undefined') return null;
  try {
    const resolvedSrc =
      typeof window !== 'undefined' && src.startsWith('/')
        ? `${window.location.origin}${src}`
        : src;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error(`Failed to load badge artwork: ${resolvedSrc}`));
      img.src = resolvedSrc;
    });
    if (typeof img.decode === 'function') {
      await img.decode().catch(() => {});
    }
    return img;
  } catch (err) {
    console.error('[badgeShareImage]', err);
    return null;
  }
}

/**
 * Renders a crisp 1080x1350 dark-glass PNG share card featuring the Optical Glass WebP badge artwork.
 */
export async function generateBadgeShareImage(
  badge: AchievementBadge,
  summary: AchievementSummary,
  userName: string,
  language: Language = 'vi',
  _svgIconEl?: SVGSVGElement | null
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

  // Ensure local Barlow Condensed Bold font is loaded before capturing extended milestone cards
  const milestoneLayout = badge.isExtended ? getMilestoneOverlayLayout(badge.target) : null;
  if (milestoneLayout) {
    await ensureMilestoneFontLoaded();
  }

  // Hero Optical Glass WebP Artwork (1:1 contain, no added rings, borders, or glow)
  const resolvedArtwork = resolveAchievementBadgeArtwork({
    id: badge.id,
    trackId: badge.trackId,
    category: badge.category,
    level: badge.level,
    unlocked: badge.unlocked,
  });
  let badgeImg = await loadBadgeArtworkImage(resolvedArtwork.src);
  if (
    !badgeImg &&
    resolvedArtwork.fallbackSrc &&
    resolvedArtwork.fallbackSrc !== resolvedArtwork.src &&
    (resolvedArtwork.isLocked || resolvedArtwork.fallbackSrc !== resolvedArtwork.lockedSrc)
  ) {
    badgeImg = await loadBadgeArtworkImage(resolvedArtwork.fallbackSrc);
  }
  if (!badgeImg) {
    throw new Error(`Failed to load badge artwork for export: ${resolvedArtwork.src}`);
  }

  const boxSize = 376;
  const boxLeft = width / 2 - boxSize / 2;
  const boxTop = 416 - boxSize / 2;
  const nw = badgeImg.naturalWidth || boxSize;
  const nh = badgeImg.naturalHeight || boxSize;
  const scale = Math.min(boxSize / nw, boxSize / nh);
  const drawW = nw * scale;
  const drawH = nh * scale;
  ctx.drawImage(badgeImg, width / 2 - drawW / 2, 416 - drawH / 2, drawW, drawH);

  if (milestoneLayout) {
    const scaleToBox = boxSize / milestoneLayout.canvas;
    ctx.save();
    ctx.font = `700 ${milestoneLayout.fontSize * scaleToBox}px "${MILESTONE_FONT_FAMILY}"`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = badge.unlocked ? milestoneLayout.fillUnlocked : milestoneLayout.fillLocked;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
    ctx.shadowBlur = 2 * scaleToBox;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1 * scaleToBox;
    ctx.fillText(
      milestoneLayout.label,
      boxLeft + milestoneLayout.x * scaleToBox,
      boxTop + milestoneLayout.baselineY * scaleToBox
    );
    ctx.restore();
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
