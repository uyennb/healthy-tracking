export interface MilestoneOverlayLayout {
  readonly label: string;
  readonly canvas: 512;
  readonly x: 256;
  readonly opticalY: 448;
  readonly fontSize: number;
  readonly baselineY: number;
  readonly fillUnlocked: '#F5F7FB';
  readonly fillLocked: '#A0A9B6';
}

const CANVAS = 512 as const;
const ANCHOR_X = 256 as const;
const ANCHOR_Y = 448 as const;
const CAP_RATIO = 0.7; // Barlow Condensed Bold: OS/2.sCapHeight=700, unitsPerEm=1000
const MAX_WIDTH = CANVAS * 0.72;
const FONT_SCALE = [0.3534, 0.3118, 0.2598] as const; // 1-2, 3, 4+ digit labels

export const MILESTONE_FONT_FAMILY = 'NutriFit Milestone';

/**
 * Computes Position A + Barlow Condensed Bold 700 overlay coordinates
 * on the 512x512 Optical Glass canvas.
 * Callers must pass the milestone's threshold value (never current progress).
 */
export function getMilestoneOverlayLayout(value: number | string): MilestoneOverlayLayout {
  const label = String(value);
  if (!/^\d+(?:[.,]\d+)*$/.test(label)) {
    throw new TypeError(`A numeric threshold label is required, got "${label}"`);
  }
  const digitCount = label.replace(/[.,]/g, '').length;
  const sizeScale = FONT_SCALE[digitCount <= 2 ? 0 : digitCount === 3 ? 1 : 2];
  // Conservative upper bound for Barlow digit advance widths; reduces size only if necessary.
  const fontSize = Math.min(CANVAS * sizeScale, MAX_WIDTH / (label.length * 0.5));
  return Object.freeze({
    label,
    canvas: CANVAS,
    x: ANCHOR_X,
    opticalY: ANCHOR_Y,
    fontSize,
    baselineY: ANCHOR_Y + (fontSize * CAP_RATIO) / 2,
    fillUnlocked: '#F5F7FB' as const,
    fillLocked: '#A0A9B6' as const,
  });
}

/**
 * Ensures the locally-hosted Barlow Condensed Bold ("NutriFit Milestone") font
 * is loaded and ready for canvas/image export before capture.
 */
export async function ensureMilestoneFontLoaded(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document) || !document.fonts) {
    throw new Error('Document FontFaceSet API unavailable for milestone font loading');
  }

  let loaded = await document.fonts.load(`700 64px "${MILESTONE_FONT_FAMILY}"`);
  const hasLoadedFace = (faces: FontFace[]) =>
    faces.some(f => f.family.replace(/["']/g, '') === MILESTONE_FONT_FAMILY && f.status === 'loaded');

  if (!hasLoadedFace(loaded) && typeof FontFace !== 'undefined') {
    const face = new FontFace(
      MILESTONE_FONT_FAMILY,
      'url("/fonts/BarlowCondensed-Bold.woff2") format("woff2"), url("/fonts/BarlowCondensed-Bold.ttf") format("truetype")',
      { weight: '700', style: 'normal' }
    );
    const loadedFace = await face.load();
    document.fonts.add(loadedFace);
    loaded = await document.fonts.load(`700 64px "${MILESTONE_FONT_FAMILY}"`);
  }

  if (!hasLoadedFace(loaded)) {
    throw new Error(`Failed to load local font "${MILESTONE_FONT_FAMILY}"`);
  }
}
