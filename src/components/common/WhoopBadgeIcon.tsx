import React from 'react';
import { LucideIcon } from 'lucide-react';

export type WhoopBadgeTone = 'emerald' | 'blue' | 'gold' | 'coral' | 'violet' | 'slate';

interface WhoopBadgeIconProps {
  icon: LucideIcon;
  tone?: WhoopBadgeTone;
  size?: 'sm' | 'md';
  iconFill?: boolean;
}

const TONE_MAP: Record<
  WhoopBadgeTone,
  {
    stroke: string;
    fill: string;
    innerRing: string;
    iconClass: string;
  }
> = {
  emerald: {
    stroke: 'rgba(34, 197, 94, 0.55)',
    fill: 'rgba(34, 197, 94, 0.14)',
    innerRing: 'rgba(74, 222, 128, 0.35)',
    iconClass: 'text-emerald-600 dark:text-[#4ADE80]',
  },
  blue: {
    stroke: 'rgba(59, 130, 246, 0.6)',
    fill: 'rgba(59, 130, 246, 0.14)',
    innerRing: 'rgba(96, 165, 250, 0.38)',
    iconClass: 'text-blue-600 dark:text-[#60A5FA]',
  },
  gold: {
    stroke: 'rgba(234, 179, 8, 0.6)',
    fill: 'rgba(234, 179, 8, 0.14)',
    innerRing: 'rgba(250, 204, 21, 0.38)',
    iconClass: 'text-amber-600 dark:text-[#FACC15]',
  },
  coral: {
    stroke: 'rgba(244, 63, 94, 0.6)',
    fill: 'rgba(244, 63, 94, 0.14)',
    innerRing: 'rgba(251, 113, 133, 0.38)',
    iconClass: 'text-rose-600 dark:text-[#FB7185]',
  },
  violet: {
    stroke: 'rgba(139, 92, 246, 0.6)',
    fill: 'rgba(139, 92, 246, 0.14)',
    innerRing: 'rgba(167, 139, 250, 0.38)',
    iconClass: 'text-violet-600 dark:text-[#A78BFA]',
  },
  slate: {
    stroke: 'rgba(148, 163, 184, 0.45)',
    fill: 'rgba(148, 163, 184, 0.10)',
    innerRing: 'rgba(148, 163, 184, 0.25)',
    iconClass: 'text-slate-600 dark:text-slate-300',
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

const SCALLOP_PATH = buildScallopedPath();

export const WhoopBadgeIcon: React.FC<WhoopBadgeIconProps> = ({
  icon: Icon,
  tone = 'blue',
  size = 'sm',
  iconFill = false,
}) => {
  const cfg = TONE_MAP[tone];
  const boxSize = size === 'md' ? 'w-10 h-10' : 'w-8 h-8';
  const iconSize = size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';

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
