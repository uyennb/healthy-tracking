import React, { useId } from 'react';
import { LucideIcon } from 'lucide-react';

export type WhoopBadgeTone = 'emerald' | 'blue' | 'gold' | 'coral' | 'violet' | 'slate';
export type WhoopBadgeShape = 'scallop' | 'hexagon' | 'octagon' | 'shield';

interface WhoopBadgeIconProps {
  icon: LucideIcon;
  tone?: WhoopBadgeTone;
  shape?: WhoopBadgeShape;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  iconFill?: boolean;
  variant?: 'clean' | 'ombre';
  tierLevel?: number;
  maxTier?: number;
}

const TONE_MAP: Record<
  WhoopBadgeTone,
  {
    stroke: string;
    fill: string;
    innerRing: string;
    iconClass: string;
    ombreStops: [string, string, string];
    glow: string;
  }
> = {
  emerald: {
    stroke: 'rgba(52, 211, 153, 0.52)',
    fill: 'rgba(16, 185, 129, 0.12)',
    innerRing: 'rgba(110, 231, 183, 0.30)',
    iconClass: 'text-emerald-600 dark:text-[#34D399]',
    ombreStops: ['#A7F3D0', '#34D399', '#0D9488'],
    glow: 'rgba(52, 211, 153, 0.26)',
  },
  blue: {
    stroke: 'rgba(96, 165, 250, 0.52)',
    fill: 'rgba(59, 130, 246, 0.12)',
    innerRing: 'rgba(147, 197, 253, 0.30)',
    iconClass: 'text-sky-600 dark:text-[#60A5FA]',
    ombreStops: ['#BAE6FD', '#60A5FA', '#3B82F6'],
    glow: 'rgba(96, 165, 250, 0.26)',
  },
  gold: {
    stroke: 'rgba(245, 158, 11, 0.56)',
    fill: 'rgba(245, 158, 11, 0.12)',
    innerRing: 'rgba(253, 224, 71, 0.34)',
    iconClass: 'text-amber-600 dark:text-[#FACC15]',
    ombreStops: ['#FEF3C7', '#F59E0B', '#B45309'],
    glow: 'rgba(245, 158, 11, 0.28)',
  },
  coral: {
    stroke: 'rgba(251, 113, 133, 0.52)',
    fill: 'rgba(244, 63, 94, 0.12)',
    innerRing: 'rgba(253, 164, 175, 0.30)',
    iconClass: 'text-rose-600 dark:text-[#FB7185]',
    ombreStops: ['#FECDD3', '#FB7185', '#BE123C'],
    glow: 'rgba(251, 113, 133, 0.26)',
  },
  violet: {
    stroke: 'rgba(167, 139, 250, 0.52)',
    fill: 'rgba(139, 92, 246, 0.12)',
    innerRing: 'rgba(196, 181, 253, 0.30)',
    iconClass: 'text-violet-600 dark:text-[#A78BFA]',
    ombreStops: ['#DDD6FE', '#A78BFA', '#4338CA'],
    glow: 'rgba(167, 139, 250, 0.26)',
  },
  slate: {
    stroke: 'rgba(148, 163, 184, 0.30)',
    fill: 'rgba(148, 163, 184, 0.07)',
    innerRing: 'rgba(148, 163, 184, 0.18)',
    iconClass: 'text-slate-500 dark:text-slate-400',
    ombreStops: ['#94A3B8', '#64748B', '#475569'],
    glow: 'rgba(148, 163, 184, 0.12)',
  },
};

function buildScallopedPath(cx = 20, cy = 20, lobes = 12, rOuter = 18.4, rInner = 16.0): string {
  const parts: string[] = [];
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

    if (i === 0) parts.push(`M ${x1.toFixed(2)} ${y1.toFixed(2)}`);
    parts.push(`Q ${xc.toFixed(2)} ${yc.toFixed(2)} ${x2.toFixed(2)} ${y2.toFixed(2)}`);
  }
  parts.push('Z');
  return parts.join(' ');
}

function buildPolygonPath(cx: number, cy: number, sides: number, r: number, startOffsetDeg = -90): string {
  const parts: string[] = [];
  const offset = (startOffsetDeg * Math.PI) / 180;
  for (let i = 0; i < sides; i++) {
    const a = offset + (i * 2 * Math.PI) / sides;
    const x = cx + r * Math.cos(a);
    const y = cy + r * Math.sin(a);
    parts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  parts.push('Z');
  return parts.join(' ');
}

function buildShieldPath(cx: number, cy: number, r: number): string {
  const topY = cy - r * 0.96;
  const sideY = cy - r * 0.62;
  const midY = cy + r * 0.16;
  const botY = cy + r * 1.02;
  const halfW = r * 0.88;
  return [
    `M ${cx} ${topY.toFixed(2)}`,
    `L ${(cx + halfW).toFixed(2)} ${sideY.toFixed(2)}`,
    `Q ${(cx + halfW * 0.96).toFixed(2)} ${midY.toFixed(2)} ${cx} ${botY.toFixed(2)}`,
    `Q ${(cx - halfW * 0.96).toFixed(2)} ${midY.toFixed(2)} ${(cx - halfW).toFixed(2)} ${sideY.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function buildSparklePath(cx: number, cy: number, r: number): string {
  const ir = r * 0.28;
  return [
    `M ${cx} ${cy - r}`,
    `Q ${cx + ir} ${cy - ir} ${cx + r} ${cy}`,
    `Q ${cx + ir} ${cy + ir} ${cx} ${cy + r}`,
    `Q ${cx - ir} ${cy + ir} ${cx - r} ${cy}`,
    `Q ${cx - ir} ${cy - ir} ${cx} ${cy - r}`,
    'Z',
  ].join(' ');
}

function getBorderPaths(shape: WhoopBadgeShape, viewSize: 40 | 48): { outer: string; inner: string } {
  const c = viewSize / 2;
  if (viewSize === 40) {
    if (shape === 'hexagon') {
      return { outer: buildPolygonPath(c, c, 6, 18.2, -90), inner: buildPolygonPath(c, c, 6, 14.0, -90) };
    }
    if (shape === 'octagon') {
      return { outer: buildPolygonPath(c, c, 8, 18.2, -67.5), inner: buildPolygonPath(c, c, 8, 14.0, -67.5) };
    }
    if (shape === 'shield') {
      return { outer: buildShieldPath(c, c, 18.0), inner: buildShieldPath(c, c, 13.6) };
    }
    return {
      outer: buildScallopedPath(c, c, 12, 18.4, 16.0),
      inner: buildPolygonPath(c, c, 24, 13.2, 0),
    };
  }

  if (shape === 'hexagon') {
    return { outer: buildPolygonPath(c, c, 6, 21.8, -90), inner: buildPolygonPath(c, c, 6, 14.2, -90) };
  }
  if (shape === 'octagon') {
    return { outer: buildPolygonPath(c, c, 8, 21.8, -67.5), inner: buildPolygonPath(c, c, 8, 14.2, -67.5) };
  }
  if (shape === 'shield') {
    return { outer: buildShieldPath(c, c, 21.4), inner: buildShieldPath(c, c, 13.8) };
  }
  return {
    outer: buildScallopedPath(c, c, 20, 22.4, 20.3),
    inner: buildPolygonPath(c, c, 28, 12.6, 0),
  };
}

const OMBRE_WAVE_A = buildScallopedPath(24, 24, 16, 19.0, 16.4);
const SPARKLE_TOP = buildSparklePath(24, 2.3, 1.85);

export const WhoopBadgeIcon: React.FC<WhoopBadgeIconProps> = ({
  icon: Icon,
  tone = 'blue',
  shape = 'scallop',
  size = 'sm',
  iconFill = false,
  variant = 'clean',
  tierLevel = 0,
  maxTier = 0,
}) => {
  const uid = useId().replace(/:/g, '');
  const cfg = TONE_MAP[tone];
  const level = Math.max(0, Math.min(6, Math.round(tierLevel || 0)));
  const isFinale = level > 0 && ((maxTier >= 5 && level >= maxTier) || level >= 6);

  const renderTierEvolutionSvg = (viewSize: 40 | 48, isUnlocked: boolean) => {
    if (level <= 0) return null;
    const c = viewSize / 2;
    const pipStroke = isUnlocked ? cfg.ombreStops[0] : cfg.stroke;
    const accentStroke = isUnlocked ? cfg.ombreStops[1] : cfg.stroke;
    const pipR = viewSize === 48 ? 1.15 : 0.95;
    const arcR = viewSize === 48 ? 20.6 : 17.6;
    const pipAnglesDeg = (() => {
      const span = Math.min(115, (level - 1) * 24);
      if (level === 1) return [90];
      return Array.from({ length: level }, (_, idx) => 90 - span / 2 + (idx * span) / (level - 1));
    })();

    return (
      <g>
        {/* Level >= 2: crisp inner trace ring */}
        {level >= 2 && (
          <circle
            cx={c}
            cy={c}
            r={viewSize === 48 ? 15.8 : 13.4}
            fill="none"
            stroke={accentStroke}
            strokeWidth={viewSize === 48 ? 0.55 : 0.45}
            strokeOpacity={isUnlocked ? 0.48 : 0.35}
            strokeDasharray={level >= 3 ? undefined : '2 2'}
          />
        )}

        {/* Level >= 3: symmetric side diamond accent nodes */}
        {level >= 3 && (
          <>
            <path d={buildSparklePath(viewSize === 48 ? 3.5 : 3.0, c, viewSize === 48 ? 1.4 : 1.1)} fill={pipStroke} fillOpacity={isUnlocked ? 0.9 : 0.45} />
            <path d={buildSparklePath(viewSize - (viewSize === 48 ? 3.5 : 3.0), c, viewSize === 48 ? 1.4 : 1.1)} fill={pipStroke} fillOpacity={isUnlocked ? 0.9 : 0.45} />
          </>
        )}

        {/* Level >= 4: 4 radial compass spurs */}
        {level >= 4 &&
          [45, 135, 225, 315].map(deg => {
            const rad = (deg * Math.PI) / 180;
            const r1 = viewSize === 48 ? 18.8 : 15.9;
            const r2 = viewSize === 48 ? 22.1 : 18.7;
            return (
              <line
                key={deg}
                x1={(c + r1 * Math.cos(rad)).toFixed(2)}
                y1={(c + r1 * Math.sin(rad)).toFixed(2)}
                x2={(c + r2 * Math.cos(rad)).toFixed(2)}
                y2={(c + r2 * Math.sin(rad)).toFixed(2)}
                stroke={pipStroke}
                strokeWidth={viewSize === 48 ? 0.9 : 0.75}
                strokeOpacity={isUnlocked ? 0.75 : 0.45}
                strokeLinecap="round"
              />
            );
          })}

        {/* Level >= 5: top prestige chevron crest & filigree */}
        {level >= 5 && (
          <path
            d={`M ${c - (viewSize === 48 ? 4.8 : 4)} ${viewSize === 48 ? 3.2 : 2.7} L ${c} ${viewSize === 48 ? 0.9 : 0.7} L ${c + (viewSize === 48 ? 4.8 : 4)} ${viewSize === 48 ? 3.2 : 2.7}`}
            fill="none"
            stroke={pipStroke}
            strokeWidth={viewSize === 48 ? 1.15 : 0.95}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity={isUnlocked ? 0.95 : 0.55}
          />
        )}

        {/* Finale (5/5 or 6/6): outer prestige filigree halo + apex crown star */}
        {isFinale && (
          <>
            <circle
              cx={c}
              cy={c}
              r={viewSize === 48 ? 23.0 : 19.3}
              fill="none"
              stroke={pipStroke}
              strokeWidth={viewSize === 48 ? 0.65 : 0.55}
              strokeOpacity={isUnlocked ? 0.55 : 0.35}
              strokeDasharray="1.5 2.2"
            />
            <path
              d={buildSparklePath(c, viewSize === 48 ? 2.1 : 1.7, viewSize === 48 ? 2.1 : 1.7)}
              fill={isUnlocked ? cfg.ombreStops[0] : pipStroke}
              fillOpacity={isUnlocked ? 1 : 0.6}
            />
          </>
        )}

        {/* Progressive bottom orbital pips (1..level) */}
        {pipAnglesDeg.map((deg, idx) => {
          const rad = (deg * Math.PI) / 180;
          const px = c + arcR * Math.cos(rad);
          const py = c + arcR * Math.sin(rad);
          return (
            <circle
              key={idx}
              cx={px.toFixed(2)}
              cy={py.toFixed(2)}
              r={pipR}
              fill={isUnlocked ? pipStroke : 'none'}
              stroke={pipStroke}
              strokeWidth={viewSize === 48 ? 0.85 : 0.7}
              strokeOpacity={isUnlocked ? 0.95 : 0.65}
            />
          );
        })}
      </g>
    );
  };

  if (variant === 'ombre') {
    const boxSize =
      size === 'xl'
        ? 'w-36 h-36'
        : size === 'lg'
        ? 'w-12 h-12'
        : size === 'md'
        ? 'w-11 h-11'
        : 'w-9 h-9';
    const iconSize =
      size === 'xl'
        ? 'w-11 h-11'
        : size === 'lg'
        ? 'w-4 h-4'
        : size === 'md'
        ? 'w-4 h-4'
        : 'w-3.5 h-3.5';
    const gradMain = `ombre-main-${uid}`;
    const gradHalo = `ombre-halo-${uid}`;
    const paths = getBorderPaths(shape, 48);

    return (
      <div
        className={`relative ${boxSize} flex items-center justify-center flex-shrink-0`}
        style={{ filter: `drop-shadow(0 0 6px ${cfg.glow})` }}
      >
        <svg viewBox="0 0 48 48" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id={gradMain} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={cfg.ombreStops[0]} />
              <stop offset="50%" stopColor={cfg.ombreStops[1]} />
              <stop offset="100%" stopColor={cfg.ombreStops[2]} />
            </linearGradient>
            <radialGradient id={gradHalo} cx="50%" cy="50%" r="50%">
              <stop offset="50%" stopColor={cfg.ombreStops[1]} stopOpacity="0.16" />
              <stop offset="100%" stopColor={cfg.ombreStops[2]} stopOpacity="0" />
            </radialGradient>
          </defs>

          <circle cx="24" cy="24" r="22" fill={`url(#${gradHalo})`} />

          {/* Outer distinctive geometric border shape */}
          <path
            d={paths.outer}
            fill="rgba(16, 20, 28, 0.80)"
            stroke={`url(#${gradMain})`}
            strokeWidth="1.25"
            strokeLinejoin="round"
          />

          {/* Subtle guilloche shimmer for scalloped badges, crisp inner frame for polygon/shield */}
          {shape === 'scallop' ? (
            <>
              <path
                d={OMBRE_WAVE_A}
                fill="none"
                stroke={`url(#${gradMain})`}
                strokeWidth="0.45"
                strokeOpacity="0.38"
                transform="rotate(9 24 24)"
              />
              <ellipse
                cx="24"
                cy="24"
                rx="17.2"
                ry="14.0"
                fill="none"
                stroke={`url(#${gradMain})`}
                strokeWidth="0.4"
                strokeOpacity="0.30"
                transform="rotate(-24 24 24)"
              />
            </>
          ) : (
            <path
              d={paths.outer}
              fill="none"
              stroke={`url(#${gradMain})`}
              strokeWidth="0.5"
              strokeOpacity="0.32"
              transform="translate(24 24) scale(0.84) translate(-24 -24)"
              strokeLinejoin="round"
            />
          )}

          {/* Inner core */}
          <path
            d={paths.inner}
            fill="rgba(15, 19, 27, 0.94)"
            stroke={`url(#${gradMain})`}
            strokeWidth="1.05"
            strokeLinejoin="round"
          />

          <path d={SPARKLE_TOP} fill={cfg.ombreStops[0]} className="badge-twinkle-a" />
          {renderTierEvolutionSvg(48, true)}
        </svg>

        <Icon
          className={`whoop-badge-symbol absolute ${iconSize} text-white drop-shadow-[0_0_3px_rgba(255,255,255,0.35)]`}
          fill={iconFill ? 'currentColor' : 'none'}
          strokeWidth={1.8}
        />
      </div>
    );
  }

  const boxSize =
    size === 'xl'
      ? 'w-36 h-36'
      : size === 'lg'
      ? 'w-12 h-12'
      : size === 'md'
      ? 'w-10 h-10'
      : 'w-8 h-8';
  const iconSize =
    size === 'xl'
      ? 'w-11 h-11'
      : size === 'lg'
      ? 'w-4 h-4'
      : size === 'md'
      ? 'w-4 h-4'
      : 'w-3.5 h-3.5';
  const cleanPaths = getBorderPaths(shape, 40);

  return (
    <div className={`relative ${boxSize} flex items-center justify-center flex-shrink-0`}>
      <svg viewBox="0 0 40 40" className="w-full h-full">
        <path
          d={cleanPaths.outer}
          fill={cfg.fill}
          stroke={cfg.stroke}
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
        <path
          d={cleanPaths.inner}
          fill="none"
          stroke={cfg.innerRing}
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        {renderTierEvolutionSvg(40, false)}
      </svg>
      <Icon
        className={`whoop-badge-symbol absolute ${iconSize} ${cfg.iconClass}`}
        fill={iconFill ? 'currentColor' : 'none'}
        strokeWidth={1.65}
      />
    </div>
  );
};
