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
}) => {
  const uid = useId().replace(/:/g, '');
  const cfg = TONE_MAP[tone];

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
      </svg>
      <Icon
        className={`whoop-badge-symbol absolute ${iconSize} ${cfg.iconClass}`}
        fill={iconFill ? 'currentColor' : 'none'}
        strokeWidth={1.65}
      />
    </div>
  );
};
