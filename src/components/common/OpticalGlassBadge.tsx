import React, { useEffect, useMemo, useState } from 'react';
import { ResolvedBadgeArtwork } from '../../utils/badgeArtworkResolver';
import { getMilestoneOverlayLayout } from '../../utils/milestoneOverlayLayout';

export type OpticalGlassBadgeSize = 48 | 72 | 96 | 144 | 196 | 208;

interface OpticalGlassBadgeProps {
  artwork: ResolvedBadgeArtwork;
  alt: string;
  size: OpticalGlassBadgeSize;
  eager?: boolean;
  className?: string;
  /** Render Position A + Barlow Condensed Bold 700 threshold numeral ONLY for extended milestones. */
  isExtended?: boolean;
  /** Milestone threshold value (e.g. 50, 75, 100, 1000). Never pass current progress. */
  milestoneThreshold?: number | string | null;
  /** Full accessible label when used as a standalone badge; skipped when `decorative` is true. */
  accessibleLabel?: string;
  /** Set true inside clickable cards whose button already conveys the full accessible label. */
  decorative?: boolean;
}

const SIZE_CLASSES: Record<OpticalGlassBadgeSize, string> = {
  48: 'w-12 h-12',
  72: 'w-[72px] h-[72px]',
  96: 'w-24 h-24',
  144: 'w-36 h-36',
  196: 'w-[196px] h-[196px]',
  208: 'w-52 h-52',
};

/**
 * Pure 1:1 Optical Glass WebP renderer.
 * Base & special badges render cleanly without overlays, borders, or glows.
 * Extended milestone badges (`isExtended === true`) render the approved Position A
 * Barlow Condensed Bold 700 dynamic threshold overlay on the 512x512 coordinate space.
 */
export const OpticalGlassBadge: React.FC<OpticalGlassBadgeProps> = ({
  artwork,
  alt,
  size,
  eager = false,
  className = '',
  isExtended = false,
  milestoneThreshold = null,
  accessibleLabel,
  decorative = false,
}) => {
  const [activeSrc, setActiveSrc] = useState<string>(artwork.src);
  const [fallbackUsed, setFallbackUsed] = useState(false);

  useEffect(() => {
    setActiveSrc(artwork.src);
    setFallbackUsed(false);
  }, [artwork.src]);

  const overlayLayout = useMemo(() => {
    if (!isExtended || milestoneThreshold === null || milestoneThreshold === undefined) {
      return null;
    }
    try {
      return getMilestoneOverlayLayout(milestoneThreshold);
    } catch (err) {
      console.error('[OpticalGlassBadge] Invalid milestone threshold:', err);
      return null;
    }
  }, [isExtended, milestoneThreshold]);

  const handleError = () => {
    if (!fallbackUsed && artwork.fallbackSrc && activeSrc !== artwork.fallbackSrc) {
      // Never downgrade an unlocked badge to the locked padlock graphic on image load failure.
      if (!artwork.isLocked && artwork.fallbackSrc === artwork.lockedSrc) {
        console.error(
          `[OpticalGlassBadge] Failed to load unlocked badge asset "${activeSrc}". Keeping unlocked state without locked fallback.`
        );
        return;
      }
      console.error(
        `[OpticalGlassBadge] Failed to load "${activeSrc}"; falling back to "${artwork.fallbackSrc}".`
      );
      setFallbackUsed(true);
      setActiveSrc(artwork.fallbackSrc);
      return;
    }
    if (artwork.isLocked && activeSrc !== artwork.lockedSrc) {
      console.error(
        `[OpticalGlassBadge] Failed to load "${activeSrc}"; falling back to group locked asset "${artwork.lockedSrc}".`
      );
      setFallbackUsed(true);
      setActiveSrc(artwork.lockedSrc);
      return;
    }
    console.error(`[OpticalGlassBadge] Failed to load badge asset "${activeSrc}".`);
  };

  if (overlayLayout) {
    const reserveBottomPx = size >= 96 ? 7 : 4;
    return (
      <div
        className={`nf-milestone-badge flex-shrink-0 ${SIZE_CLASSES[size]} ${className}`}
        style={{ marginBlockEnd: `${reserveBottomPx}px` }}
        role={decorative ? undefined : 'img'}
        aria-label={decorative ? undefined : accessibleLabel || alt}
        aria-hidden={decorative ? 'true' : undefined}
      >
        <img
          src={activeSrc}
          alt=""
          width={size}
          height={size}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          onError={handleError}
          className="w-full h-full object-contain select-none pointer-events-none"
        />
        <svg
          viewBox="0 0 512 512"
          aria-hidden="true"
          focusable="false"
        >
          <text
            x={overlayLayout.x}
            y={overlayLayout.baselineY}
            fontSize={overlayLayout.fontSize}
            textAnchor="middle"
            fill={artwork.isLocked ? overlayLayout.fillLocked : overlayLayout.fillUnlocked}
            className="nf-milestone-overlay-text"
          >
            {overlayLayout.label}
          </text>
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`relative aspect-square flex-shrink-0 flex items-center justify-center ${SIZE_CLASSES[size]} ${className}`}
    >
      <img
        src={activeSrc}
        alt={decorative ? '' : alt}
        aria-hidden={decorative ? 'true' : undefined}
        width={size}
        height={size}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        draggable={false}
        onError={handleError}
        className="w-full h-full object-contain select-none pointer-events-none"
      />
    </div>
  );
};
