import React, { useId } from 'react';
import { LucideIcon } from 'lucide-react';

export type WhoopBadgeTone = 'emerald' | 'blue' | 'gold' | 'coral' | 'violet' | 'slate';

interface WhoopBadgeIconProps {
  icon: LucideIcon;
  tone?: WhoopBadgeTone;
  size?: 'sm' | 'md' | 'lg';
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
    ombreStops: [string, string, string, string];
    glow: string;
  }
> = {
  emerald: {
    stroke: 'rgba(34, 197, 94, 0.55)',
    fill: 'rgba(34, 197, 94, 0.14)',
    innerRing: 'rgba(74, 222, 128, 0.35)',
    iconClass: 'text-emerald-600 dark:text-[#4ADE80]',
    ombreStops: ['#4ADE80', '#2DD4BF', '#60A5FA', '#FDE047'],
    glow: 'rgba(45, 212, 191, 0.45)',
  },
  blue: {
    stroke: 'rgba(59, 130, 246, 0.6)',
    fill: 'rgba(59, 130, 246, 0.14)',
    innerRing: 'rgba(96, 165, 250, 0.38)',
    iconClass: 'text-blue-600 dark:text-[#60A5FA]',
    ombreStops: ['#38BDF8', '#818CF8', '#C084FC', '#2DD4BF'],
    glow: 'rgba(96, 165, 250, 0.45)',
  },
  gold: {
    stroke: 'rgba(234, 179, 8, 0.6)',
    fill: 'rgba(234, 179, 8, 0.14)',
    innerRing: 'rgba(250, 204, 21, 0.38)',
    iconClass: 'text-amber-600 dark:text-[#FACC15]',
    ombreStops: ['#FEF08A', '#F59E0B', '#F472B6', '#38BDF8'],
    glow: 'rgba(250, 204, 21, 0.48)',
  },
  coral: {
    stroke: 'rgba(244, 63, 94, 0.6)',
    fill: 'rgba(244, 63, 94, 0.14)',
    innerRing: 'rgba(251, 113, 133, 0.38)',
    iconClass: 'text-rose-600 dark:text-[#FB7185]',
    ombreStops: ['#FB7185', '#F59E0B', '#FDE047', '#C084FC'],
    glow: 'rgba(251, 113, 133, 0.45)',
  },
  violet: {
    stroke: 'rgba(139, 92, 246, 0.6)',
    fill: 'rgba(139, 92, 246, 0.14)',
    innerRing: 'rgba(167, 139, 250, 0.38)',
    iconClass: 'text-violet-600 dark:text-[#A78BFA]',
    ombreStops: ['#38BDF8', '#A78BFA', '#F472B6', '#FDE047'],
    glow: 'rgba(167, 139, 250, 0.45)',
  },
  slate: {
    stroke: 'rgba(148, 163, 184, 0.35)',
    fill: 'rgba(148, 163, 184, 0.08)',
    innerRing: 'rgba(148, 163, 184, 0.20)',
    iconClass: 'text-slate-500 dark:text-slate-400',
    ombreStops: ['#94A3B8', '#64748B', '#94A3B8', '#475569'],
    glow: 'rgba(148, 163, 184, 0.2)',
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
const OMBRE_OUTER_SCALLOP = buildScallopedPath(24, 24, 20, 22.6, 20.4);
const OMBRE_WAVE_A = buildScallopedPath(24, 24, 16, 19.6, 16.6);
const OMBRE_WAVE_B = buildScallopedPath(24, 24, 16, 18.4, 15.2);

const SPARKLE_TOP = buildSparklePath(24, 2.3, 2.1);
const SPARKLE_RIGHT = buildSparklePath(43.2, 13.5, 1.5);
const SPARKLE_LEFT = buildSparklePath(6.2, 35.5, 1.35);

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
    const boxSize = size === 'lg' ? 'w-12 h-12' : size === 'md' ? 'w-11 h-11' : 'w-9 h-9';
    const iconSize = size === 'lg' ? 'w-4 h-4' : size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';
    const gradMain = `ombre-main-${uid}`;
    const gradAlt = `ombre-alt-${uid}`;
    const gradHalo = `ombre-halo-${uid}`;

    return (
      <div
        className={`relative ${boxSize} flex items-center justify-center flex-shrink-0`}
        style={{ filter: `drop-shadow(0 0 8px ${cfg.glow})` }}
      >
        <svg viewBox="0 0 48 48" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id={gradMain} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={cfg.ombreStops[0]} />
              <stop offset="35%" stopColor={cfg.ombreStops[1]} />
              <stop offset="70%" stopColor={cfg.ombreStops[2]} />
              <stop offset="100%" stopColor={cfg.ombreStops[3]} />
            </linearGradient>
            <linearGradient id={gradAlt} x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={cfg.ombreStops[3]} />
              <stop offset="50%" stopColor={cfg.ombreStops[1]} />
              <stop offset="100%" stopColor={cfg.ombreStops[0]} />
            </linearGradient>
            <radialGradient id={gradHalo} cx="50%" cy="50%" r="50%">
              <stop offset="45%" stopColor={cfg.ombreStops[1]} stopOpacity="0.22" />
              <stop offset="100%" stopColor={cfg.ombreStops[2]} stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Soft iridescent aura */}
          <circle cx="24" cy="24" r="22.5" fill={`url(#${gradHalo})`} />

          {/* Outer 20-lobe scalloped metallic rim in Ombre gradient */}
          <path
            d={OMBRE_OUTER_SCALLOP}
            fill="rgba(15, 20, 29, 0.72)"
            stroke={`url(#${gradMain})`}
            strokeWidth="1.25"
            strokeLinejoin="round"
          />

          {/* Layered WHOOP spirograph / guilloché shimmer rings */}
          <path
            d={OMBRE_WAVE_A}
            fill="none"
            stroke={`url(#${gradAlt})`}
            strokeWidth="0.65"
            strokeOpacity="0.65"
            transform="rotate(9 24 24)"
          />
          <path
            d={OMBRE_WAVE_B}
            fill="none"
            stroke={`url(#${gradMain})`}
            strokeWidth="0.65"
            strokeOpacity="0.58"
            transform="rotate(21 24 24)"
          />
          <ellipse
            cx="24"
            cy="24"
            rx="17.8"
            ry="14.2"
            fill="none"
            stroke={`url(#${gradAlt})`}
            strokeWidth="0.55"
            strokeOpacity="0.48"
            transform="rotate(-24 24 24)"
          />
          <ellipse
            cx="24"
            cy="24"
            rx="17.8"
            ry="14.2"
            fill="none"
            stroke={`url(#${gradMain})`}
            strokeWidth="0.55"
            strokeOpacity="0.48"
            transform="rotate(36 24 24)"
          />

          {/* Inner dark core + luminous ombre bezel */}
          <circle
            cx="24"
            cy="24"
            r="12.2"
            fill="rgba(16, 20, 28, 0.92)"
            stroke={`url(#${gradMain})`}
            strokeWidth="1.15"
          />

          {/* Subtle 4-point sparkle glints */}
          <path d={SPARKLE_TOP} fill="#FFFFFF" className="badge-twinkle-a" />
          <path d={SPARKLE_RIGHT} fill={cfg.ombreStops[0]} className="badge-twinkle-b" />
          <path d={SPARKLE_LEFT} fill={cfg.ombreStops[3]} className="badge-twinkle-a" />
        </svg>

        <Icon
          className={`absolute ${iconSize} text-white drop-shadow-[0_0_4px_rgba(255,255,255,0.45)]`}
          fill={iconFill ? 'currentColor' : 'none'}
          strokeWidth={1.8}
        />
      </div>
    );
  }

  const boxSize = size === 'lg' ? 'w-12 h-12' : size === 'md' ? 'w-10 h-10' : 'w-8 h-8';
  const iconSize = size === 'lg' ? 'w-4 h-4' : size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';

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
        className={`absolute ${iconSize} ${cfg.iconClass}`}
        fill={iconFill ? 'currentColor' : 'none'}
        strokeWidth={1.65}
      />
    </div>
  );
};
