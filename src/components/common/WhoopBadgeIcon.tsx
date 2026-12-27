import React, { useId } from 'react';
import { LucideIcon } from 'lucide-react';

export type WhoopBadgeTone = 'emerald' | 'blue' | 'gold' | 'coral' | 'violet' | 'slate';

interface WhoopBadgeIconProps {
  icon: LucideIcon;
  tone?: WhoopBadgeTone;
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
    // Restrained 2-tone analogous metallic ombre (light sheen -> core hue -> deep hue)
    ombreStops: [string, string, string];
    glow: string;
  }
> = {
  emerald: {
    stroke: 'rgba(52, 211, 153, 0.55)',
    fill: 'rgba(16, 185, 129, 0.14)',
    innerRing: 'rgba(110, 231, 183, 0.35)',
    iconClass: 'text-emerald-600 dark:text-[#4ADE80]',
    ombreStops: ['#A7F3D0', '#34D399', '#0D9488'],
    glow: 'rgba(52, 211, 153, 0.32)',
  },
  blue: {
    stroke: 'rgba(56, 189, 248, 0.58)',
    fill: 'rgba(56, 189, 248, 0.14)',
    innerRing: 'rgba(125, 211, 252, 0.36)',
    iconClass: 'text-sky-600 dark:text-[#38BDF8]',
    ombreStops: ['#BAE6FD', '#38BDF8', '#4F46E5'],
    glow: 'rgba(56, 189, 248, 0.32)',
  },
  gold: {
    stroke: 'rgba(245, 158, 11, 0.6)',
    fill: 'rgba(245, 158, 11, 0.14)',
    innerRing: 'rgba(253, 224, 71, 0.38)',
    iconClass: 'text-amber-600 dark:text-[#FACC15]',
    ombreStops: ['#FEF3C7', '#F59E0B', '#B45309'],
    glow: 'rgba(245, 158, 11, 0.34)',
  },
  coral: {
    stroke: 'rgba(251, 113, 133, 0.58)',
    fill: 'rgba(244, 63, 94, 0.14)',
    innerRing: 'rgba(253, 164, 175, 0.36)',
    iconClass: 'text-rose-600 dark:text-[#FB7185]',
    ombreStops: ['#FECDD3', '#FB7185', '#BE123C'],
    glow: 'rgba(251, 113, 133, 0.32)',
  },
  violet: {
    stroke: 'rgba(167, 139, 250, 0.58)',
    fill: 'rgba(139, 92, 246, 0.14)',
    innerRing: 'rgba(196, 181, 253, 0.36)',
    iconClass: 'text-violet-600 dark:text-[#A78BFA]',
    ombreStops: ['#DDD6FE', '#A78BFA', '#4338CA'],
    glow: 'rgba(167, 139, 250, 0.32)',
  },
  slate: {
    stroke: 'rgba(148, 163, 184, 0.35)',
    fill: 'rgba(148, 163, 184, 0.08)',
    innerRing: 'rgba(148, 163, 184, 0.20)',
    iconClass: 'text-slate-500 dark:text-slate-400',
    ombreStops: ['#94A3B8', '#64748B', '#475569'],
    glow: 'rgba(148, 163, 184, 0.16)',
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

    if (i === 0) {
      parts.push(`M ${x1.toFixed(2)} ${y1.toFixed(2)}`);
    }
    parts.push(`Q ${xc.toFixed(2)} ${yc.toFixed(2)} ${x2.toFixed(2)} ${y2.toFixed(2)}`);
  }
  parts.push('Z');
  return parts.join(' ');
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

const SCALLOP_PATH = buildScallopedPath(20, 20, 12, 18.4, 16.0);
const OMBRE_OUTER_SCALLOP = buildScallopedPath(24, 24, 20, 22.6, 20.5);
const OMBRE_WAVE_A = buildScallopedPath(24, 24, 16, 19.4, 16.5);
const SPARKLE_TOP = buildSparklePath(24, 2.3, 1.9);

export const WhoopBadgeIcon: React.FC<WhoopBadgeIconProps> = ({
  icon: Icon,
  tone = 'blue',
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

          {/* Subtle cohesive glow */}
          <circle cx="24" cy="24" r="22" fill={`url(#${gradHalo})`} />

          {/* Outer 20-lobe scalloped metallic rim in refined 2-tone Ombre */}
          <path
            d={OMBRE_OUTER_SCALLOP}
            fill="rgba(16, 20, 28, 0.78)"
            stroke={`url(#${gradMain})`}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />

          {/* Fine tonal guilloché swirls */}
          <path
            d={OMBRE_WAVE_A}
            fill="none"
            stroke={`url(#${gradMain})`}
            strokeWidth="0.5"
            strokeOpacity="0.42"
            transform="rotate(9 24 24)"
          />
          <ellipse
            cx="24"
            cy="24"
            rx="17.6"
            ry="14.2"
            fill="none"
            stroke={`url(#${gradMain})`}
            strokeWidth="0.45"
            strokeOpacity="0.34"
            transform="rotate(-24 24 24)"
          />
          <ellipse
            cx="24"
            cy="24"
            rx="17.6"
            ry="14.2"
            fill="none"
            stroke={`url(#${gradMain})`}
            strokeWidth="0.45"
            strokeOpacity="0.34"
            transform="rotate(36 24 24)"
          />

          {/* Inner dark medallion core */}
          <circle
            cx="24"
            cy="24"
            r="12.2"
            fill="rgba(16, 20, 28, 0.94)"
            stroke={`url(#${gradMain})`}
            strokeWidth="1.1"
          />

          {/* Single crisp top-center sparkle star */}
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

  return (
    <div className={`relative ${boxSize} flex items-center justify-center flex-shrink-0`}>
      <svg viewBox="0 0 40 40" className="w-full h-full">
        <path
          d={SCALLOP_PATH}
          fill={cfg.fill}
          stroke={cfg.stroke}
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
        <circle
          cx="20"
          cy="20"
          r="13.2"
          fill="none"
          stroke={cfg.innerRing}
          strokeWidth="0.9"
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
