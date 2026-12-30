import React, { useEffect, useState } from 'react';
import { ResolvedBadgeArtwork } from '../../utils/badgeArtworkResolver';

export type OpticalGlassBadgeSize = 48 | 96 | 144 | 208;

interface OpticalGlassBadgeProps {
  artwork: ResolvedBadgeArtwork;
  alt: string;
  size: OpticalGlassBadgeSize;
  eager?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<OpticalGlassBadgeSize, string> = {
  48: 'w-12 h-12',
  96: 'w-24 h-24',
  144: 'w-36 h-36',
  208: 'w-52 h-52',
};

/**
 * Pure 1:1 Optical Glass WebP renderer.
 * Strictly avoids borders, rings, glows, drop-shadows, overlays, or cropping.
 */
export const OpticalGlassBadge: React.FC<OpticalGlassBadgeProps> = ({
  artwork,
  alt,
  size,
  eager = false,
  className = '',
}) => {
  const [activeSrc, setActiveSrc] = useState<string>(artwork.src);
  const [fallbackUsed, setFallbackUsed] = useState(false);

  useEffect(() => {
    setActiveSrc(artwork.src);
    setFallbackUsed(false);
  }, [artwork.src]);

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

  return (
    <div
      className={`relative aspect-square flex-shrink-0 flex items-center justify-center ${SIZE_CLASSES[size]} ${className}`}
    >
      <img
        src={activeSrc}
        alt={alt}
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
