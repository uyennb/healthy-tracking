import React, { useId, useState } from 'react';
import { Flame, Target, Calendar, ChefHat, Play, Sparkles, Layers, Watch, Lock } from 'lucide-react';

export type ArtConceptId = 'obsidian-forge' | 'prism-glass' | 'precision-horology';
export type BadgeFamilyId = 'nutrition' | 'habit' | 'workout' | 'kitchen';

interface FamilyStyle {
  id: BadgeFamilyId;
  labelVi: string;
  sampleTitle: string;
  shape: 'hexagon' | 'scallop' | 'octagon' | 'shield';
  hi: string;
  mid: string;
  deep: string;
  glow: string;
  icon: typeof Target;
}

const FAMILIES: FamilyStyle[] = [
  {
    id: 'nutrition',
    labelVi: 'Dinh dưỡng',
    sampleTitle: 'Chạm đích',
    shape: 'hexagon',
    hi: '#A7F3D0',
    mid: '#10B981',
    deep: '#065F46',
    glow: 'rgba(16, 185, 129, 0.34)',
    icon: Target,
  },
  {
    id: 'habit',
    labelVi: 'Thói quen',
    sampleTitle: 'Dấu ấn mỗi ngày',
    shape: 'scallop',
    hi: '#BAE6FD',
    mid: '#38BDF8',
    deep: '#0369A1',
    glow: 'rgba(56, 189, 248, 0.34)',
    icon: Calendar,
  },
  {
    id: 'workout',
    labelVi: 'Vận động',
    sampleTitle: 'Vào guồng',
    shape: 'octagon',
    hi: '#FDE68A',
    mid: '#F59E0B',
    deep: '#B45309',
    glow: 'rgba(245, 158, 11, 0.36)',
    icon: Flame,
  },
  {
    id: 'kitchen',
    labelVi: 'Bếp nhà',
    sampleTitle: 'Bếp trưởng',
    shape: 'shield',
    hi: '#DDD6FE',
    mid: '#8B5CF6',
    deep: '#4338CA',
    glow: 'rgba(139, 92, 246, 0.34)',
    icon: ChefHat,
  },
];

const VAO_GUONG_LEVELS = [
  { level: 1, label: 'Cấp 1', target: '1 buổi', unlocked: true },
  { level: 2, label: 'Cấp 2', target: '3 buổi', unlocked: true },
  { level: 3, label: 'Cấp 3', target: '7 buổi', unlocked: true },
  { level: 4, label: 'Cấp 4', target: '14 buổi', unlocked: true },
  { level: 5, label: 'Cấp 5', target: '25 buổi', unlocked: true },
  { level: 6, label: 'Cấp 6', target: '35 buổi', unlocked: true },
];

function buildPolygonD(cx: number, cy: number, sides: number, r: number, offsetDeg = -90): string {
  const pts: string[] = [];
  for (let i = 0; i < sides; i++) {
    const a = ((offsetDeg + (i * 360) / sides) * Math.PI) / 180;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return `M ${pts.join(' L ')} Z`;
}

function buildShieldD(cx: number, cy: number, r: number): string {
  const topY = cy - r * 0.96;
  const sideY = cy - r * 0.62;
  const midY = cy + r * 0.18;
  const botY = cy + r * 1.02;
  const hw = r * 0.88;
  return [
    `M ${cx} ${topY.toFixed(2)}`,
    `L ${(cx + hw).toFixed(2)} ${sideY.toFixed(2)}`,
    `Q ${(cx + hw * 0.95).toFixed(2)} ${midY.toFixed(2)} ${cx} ${botY.toFixed(2)}`,
    `Q ${(cx - hw * 0.95).toFixed(2)} ${midY.toFixed(2)} ${(cx - hw).toFixed(2)} ${sideY.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function buildScallopD(cx: number, cy: number, lobes: number, rOut: number, rIn: number): string {
  const parts: string[] = [];
  for (let i = 0; i < lobes; i++) {
    const a1 = (i * 2 * Math.PI) / lobes;
    const am = ((i + 0.5) * 2 * Math.PI) / lobes;
    const a2 = ((i + 1) * 2 * Math.PI) / lobes;
    const x1 = cx + rIn * Math.cos(a1);
    const y1 = cy + rIn * Math.sin(a1);
    const xc = cx + rOut * Math.cos(am);
    const yc = cy + rOut * Math.sin(am);
    const x2 = cx + rIn * Math.cos(a2);
    const y2 = cy + rIn * Math.sin(a2);
    if (i === 0) parts.push(`M ${x1.toFixed(2)} ${y1.toFixed(2)}`);
    parts.push(`Q ${xc.toFixed(2)} ${yc.toFixed(2)} ${x2.toFixed(2)} ${y2.toFixed(2)}`);
  }
  return `${parts.join(' ')} Z`;
}

function shapePath(shape: FamilyStyle['shape'], r: number, cx = 60, cy = 60): string {
  if (shape === 'hexagon') return buildPolygonD(cx, cy, 6, r, -90);
  if (shape === 'octagon') return buildPolygonD(cx, cy, 8, r, -67.5);
  if (shape === 'shield') return buildShieldD(cx, cy, r);
  return buildScallopD(cx, cy, 14, r, r * 0.89);
}

interface ConceptBadgeProps {
  concept: ArtConceptId;
  family: FamilyStyle;
  level: number;
  unlocked: boolean;
  sizePx: number;
}

/**
 * Pure sculptural Art Direction renderer on a 120x120 vector space.
 * Zero dots, zero stars, zero outer tick lines, zero mechanical ring stacking.
 */
const ConceptBadgeArt: React.FC<ConceptBadgeProps> = ({
  concept,
  family,
  level,
  unlocked,
  sizePx,
}) => {
  const uid = useId().replace(/:/g, '');
  const Icon = family.icon;
  const hi = unlocked ? family.hi : '#94A3B8';
  const mid = unlocked ? family.mid : '#475569';
  const deep = unlocked ? family.deep : '#1E293B';

  const outerD = shapePath(family.shape, 50);
  const bezelD = shapePath(family.shape, 43);
  const innerChamberD = shapePath(family.shape, 34);

  const metalGrad = `metal-${uid}`;
  const coreGrad = `core-${uid}`;
  const facetGradA = `facetA-${uid}`;
  const facetGradB = `facetB-${uid}`;
  const glassSheen = `sheen-${uid}`;

  // Structural architectural complexity evolves meaningfully per tier without dots/ticks/stars
  const hasShoulderBevel = level >= 2;
  const hasSideButtress = level >= 3;
  const hasFacetCrest = level >= 4;
  const hasTopCrown = level >= 5;
  const isSovereign = level >= 6;

  return (
    <div
      className="relative flex items-center justify-center flex-shrink-0 select-none"
      style={{
        width: sizePx,
        height: sizePx,
        filter: unlocked ? `drop-shadow(0 ${Math.round(sizePx * 0.08)}px ${Math.round(sizePx * 0.14)}px ${family.glow})` : undefined,
      }}
    >
      <svg viewBox="0 0 120 120" className="w-full h-full overflow-visible">
        <defs>
          <linearGradient id={metalGrad} x1="12%" y1="8%" x2="88%" y2="92%">
            <stop offset="0%" stopColor={unlocked ? hi : '#475569'} stopOpacity={unlocked ? 1 : 0.7} />
            <stop offset="48%" stopColor={mid} stopOpacity={unlocked ? 0.95 : 0.45} />
            <stop offset="100%" stopColor={deep} stopOpacity={unlocked ? 1 : 0.85} />
          </linearGradient>

          <radialGradient id={coreGrad} cx="50%" cy="38%" r="62%">
            <stop offset="0%" stopColor={unlocked ? mid : '#334155'} stopOpacity={unlocked ? 0.36 : 0.25} />
            <stop offset="62%" stopColor="#121722" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#090C12" stopOpacity="1" />
          </radialGradient>

          <linearGradient id={facetGradA} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={unlocked ? hi : '#64748B'} stopOpacity={unlocked ? 0.34 : 0.16} />
            <stop offset="100%" stopColor={deep} stopOpacity="0.06" />
          </linearGradient>

          <linearGradient id={facetGradB} x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#05070B" stopOpacity="0.6" />
            <stop offset="100%" stopColor={unlocked ? mid : '#475569'} stopOpacity={unlocked ? 0.22 : 0.1} />
          </linearGradient>

          <linearGradient id={glassSheen} x1="15%" y1="5%" x2="75%" y2="85%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity={unlocked ? 0.42 : 0.14} />
            <stop offset="35%" stopColor="#FFFFFF" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* ================= OPTION A: OBSIDIAN FORGE ================= */}
        {concept === 'obsidian-forge' && (
          <g>
            {/* Sovereign outer wing silhouette for Lv 6 */}
            {isSovereign && (
              <path
                d="M 14 48 L 6 60 L 14 72 L 60 112 L 106 72 L 114 60 L 106 48 L 60 8 Z"
                fill="#0D1119"
                stroke={`url(#${metalGrad})`}
                strokeWidth="1.6"
                strokeOpacity={unlocked ? 0.85 : 0.42}
                strokeLinejoin="round"
              />
            )}

            {/* Side forged buttress flanks (Lv >= 3) */}
            {hasSideButtress && (
              <g>
                <path
                  d="M 15 44 L 8 60 L 15 76 L 24 68 L 24 52 Z"
                  fill="#131822"
                  stroke={`url(#${metalGrad})`}
                  strokeWidth="1.4"
                  strokeOpacity={unlocked ? 0.9 : 0.45}
                  strokeLinejoin="round"
                />
                <path
                  d="M 105 44 L 112 60 L 105 76 L 96 68 L 96 52 Z"
                  fill="#131822"
                  stroke={`url(#${metalGrad})`}
                  strokeWidth="1.4"
                  strokeOpacity={unlocked ? 0.9 : 0.45}
                  strokeLinejoin="round"
                />
              </g>
            )}

            {/* Forged top chevron crest (Lv >= 5) */}
            {hasTopCrown && (
              <path
                d="M 42 16 L 60 4 L 78 16 L 68 21 L 60 15 L 52 21 Z"
                fill={`url(#${metalGrad})`}
                fillOpacity={unlocked ? 0.92 : 0.42}
                stroke={unlocked ? hi : '#64748B'}
                strokeWidth="0.9"
                strokeLinejoin="round"
              />
            )}

            {/* Main chamfered obsidian slab */}
            <path
              d={outerD}
              fill="#0E131D"
              stroke={`url(#${metalGrad})`}
              strokeWidth={level >= 4 ? '3.2' : level >= 2 ? '2.4' : '1.7'}
              strokeLinejoin="round"
            />

            {/* Machined dual bevel plane (Lv >= 2) */}
            {hasShoulderBevel && (
              <path
                d={bezelD}
                fill={`url(#${facetGradA})`}
                stroke={`url(#${metalGrad})`}
                strokeWidth="1.1"
                strokeOpacity={unlocked ? 0.72 : 0.35}
                strokeLinejoin="round"
              />
            )}

            {/* Architectural chamfer diagonal struts (Lv >= 4) */}
            {hasFacetCrest && (
              <path
                d="M 27 33 L 93 87 M 93 33 L 27 87"
                stroke={unlocked ? mid : '#475569'}
                strokeWidth="1.6"
                strokeOpacity={unlocked ? 0.38 : 0.25}
              />
            )}

            {/* Recessed dark crucible core */}
            <path
              d={innerChamberD}
              fill={`url(#${coreGrad})`}
              stroke={`url(#${metalGrad})`}
              strokeWidth={isSovereign ? '2.2' : '1.4'}
              strokeLinejoin="round"
            />

            {/* Top specular chamfer light reflection */}
            <path
              d="M 38 22 L 60 12 L 82 22 L 73 28 L 60 21 L 47 28 Z"
              fill={`url(#${glassSheen})`}
            />
          </g>
        )}

        {/* ================= OPTION B: BIOLUMINESCENT PRISM GLASS ================= */}
        {concept === 'prism-glass' && (
          <g>
            {/* Outer ambient caustic glass aura (Lv >= 4) */}
            {hasFacetCrest && (
              <path
                d={shapePath(family.shape, isSovereign ? 56 : 53)}
                fill={unlocked ? mid : '#334155'}
                fillOpacity={unlocked ? (isSovereign ? 0.18 : 0.11) : 0.08}
                stroke={unlocked ? hi : '#475569'}
                strokeWidth="0.9"
                strokeOpacity={unlocked ? 0.5 : 0.25}
                strokeLinejoin="round"
              />
            )}

            {/* Top faceted diamond apex prism (Lv >= 5) */}
            {hasTopCrown && (
              <path
                d="M 48 13 L 60 3 L 72 13 L 60 21 Z"
                fill={`url(#${facetGradA})`}
                stroke={unlocked ? hi : '#64748B'}
                strokeWidth="1.15"
                strokeLinejoin="round"
              />
            )}

            {/* Base smoked sapphire crystal body */}
            <path
              d={outerD}
              fill={unlocked ? 'rgba(13, 19, 31, 0.86)' : 'rgba(20, 26, 38, 0.92)'}
              stroke={`url(#${metalGrad})`}
              strokeWidth={isSovereign ? '2.6' : '1.7'}
              strokeLinejoin="round"
            />

            {/* Diagonal refractive light plane (Lv >= 2) */}
            {hasShoulderBevel && (
              <path
                d="M 22 40 L 60 13 L 94 34 L 46 100 L 22 78 Z"
                fill={`url(#${facetGradA})`}
              />
            )}

            {/* Twin split optical facet wings (Lv >= 3) */}
            {hasSideButtress && (
              <g>
                <path d="M 16 60 L 60 18 L 60 60 Z" fill={unlocked ? hi : '#94A3B8'} fillOpacity={unlocked ? 0.1 : 0.05} />
                <path d="M 104 60 L 60 102 L 60 60 Z" fill={`url(#${facetGradB})`} />
              </g>
            )}

            {/* Sovereign faceted prism halo (Lv >= 6) */}
            {isSovereign && (
              <path
                d="M 22 28 L 98 28 L 106 60 L 98 92 L 22 92 L 14 60 Z"
                fill="none"
                stroke={unlocked ? hi : '#64748B'}
                strokeWidth="1.0"
                strokeOpacity={unlocked ? 0.48 : 0.28}
                strokeLinejoin="round"
              />
            )}

            {/* Inner crystal jewel well */}
            <path
              d={innerChamberD}
              fill={`url(#${coreGrad})`}
              stroke={unlocked ? hi : '#475569'}
              strokeWidth="1.25"
              strokeOpacity={unlocked ? 0.85 : 0.45}
              strokeLinejoin="round"
            />

            {/* Crisp optical glass edge sheen */}
            <path
              d="M 28 32 Q 60 16 92 32 Q 60 39 28 32 Z"
              fill={`url(#${glassSheen})`}
            />
          </g>
        )}

        {/* ================= OPTION C: PRECISION HOROLOGY ================= */}
        {concept === 'precision-horology' && (
          <g>
            {/* Outer stepped lugs & case flanks (Lv >= 5) */}
            {hasTopCrown && (
              <g>
                <path
                  d="M 42 15 L 48 6 L 72 6 L 78 15 Z"
                  fill="#151A24"
                  stroke={`url(#${metalGrad})`}
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
                <path
                  d="M 42 105 L 48 114 L 72 114 L 78 105 Z"
                  fill="#151A24"
                  stroke={`url(#${metalGrad})`}
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
              </g>
            )}

            {/* Fluted bezel housing */}
            <path
              d={outerD}
              fill="#0B0E15"
              stroke={`url(#${metalGrad})`}
              strokeWidth={isSovereign ? '3.4' : level >= 3 ? '2.5' : '1.7'}
              strokeLinejoin="round"
            />

            {/* Brushed stepped tachometer shoulder (Lv >= 2) */}
            {hasShoulderBevel && (
              <path
                d={bezelD}
                fill="#111621"
                stroke={unlocked ? mid : '#475569'}
                strokeWidth="1.15"
                strokeOpacity={unlocked ? 0.65 : 0.35}
                strokeLinejoin="round"
              />
            )}

            {/* Twin horizontal skeleton caliber bridges (Lv >= 3) */}
            {hasSideButtress && (
              <g>
                <rect
                  x="15"
                  y="54.5"
                  width="24"
                  height="11"
                  rx="3"
                  fill="#19202D"
                  stroke={`url(#${metalGrad})`}
                  strokeWidth="1.15"
                />
                <rect
                  x="81"
                  y="54.5"
                  width="24"
                  height="11"
                  rx="3"
                  fill="#19202D"
                  stroke={`url(#${metalGrad})`}
                  strokeWidth="1.15"
                />
              </g>
            )}

            {/* Vertical structural tourbillon bridge (Lv >= 4) */}
            {hasFacetCrest && (
              <path
                d="M 54 16 L 66 16 L 63 32 L 57 32 Z M 57 88 L 63 88 L 66 104 L 54 104 Z"
                fill="#1B2230"
                stroke={`url(#${metalGrad})`}
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
            )}

            {/* Sovereign exposed skeleton gear-cage contour (Lv >= 6) */}
            {isSovereign && (
              <circle
                cx="60"
                cy="60"
                r="40.5"
                fill="none"
                stroke={unlocked ? hi : '#64748B'}
                strokeWidth="1.6"
                strokeOpacity={unlocked ? 0.65 : 0.32}
                strokeDasharray="10 5"
              />
            )}

            {/* Sapphire dial aperture */}
            <circle
              cx="60"
              cy="60"
              r="30.5"
              fill={`url(#${coreGrad})`}
              stroke={`url(#${metalGrad})`}
              strokeWidth={isSovereign ? '2.4' : '1.5'}
            />
          </g>
        )}
      </svg>

      {/* Center crisp vector emblem */}
      {unlocked ? (
        <Icon
          className="absolute text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]"
          style={{ width: sizePx * 0.35, height: sizePx * 0.35 }}
          strokeWidth={1.85}
        />
      ) : (
        <div className="absolute flex items-center justify-center">
          <Icon
            className="text-slate-400/75"
            style={{ width: sizePx * 0.33, height: sizePx * 0.33 }}
            strokeWidth={1.6}
          />
          <Lock
            className="absolute text-slate-300/80"
            style={{
              width: sizePx * 0.16,
              height: sizePx * 0.16,
              bottom: -sizePx * 0.08,
              right: -sizePx * 0.08,
            }}
            strokeWidth={2.2}
          />
        </div>
      )}
    </div>
  );
};

const CONCEPTS: {
  id: ArtConceptId;
  code: string;
  nameVi: string;
  taglineVi: string;
  icon: typeof Sparkles;
  pillarsVi: string[];
}[] = [
  {
    id: 'obsidian-forge',
    code: 'Phương án A',
    nameVi: 'Obsidian Forge · Kim loại rèn vát cạnh',
    taglineVi: 'Khắc nổi công nghiệp · Vát cạnh kim loại tối kết hợp lõi sáng hổ phách/ngọc',
    icon: Layers,
    pillarsVi: [
      'Cấp 1–2: Khối đơn tối giản → Vát viền đôi',
      'Cấp 3–4: Thêm cánh giáp bên → Gân nổi chữ X',
      'Cấp 5–6: Mũ vương miện đỉnh → Khung Damascus toàn phần',
    ],
  },
  {
    id: 'prism-glass',
    code: 'Phương án B',
    nameVi: 'Bioluminescent Prism Glass · Thủy tinh quang học',
    taglineVi: 'Kính hun khói đa lớp tán sắc ánh sáng · Phù hợp thẩm mỹ dark glass hiện tại',
    icon: Sparkles,
    pillarsVi: [
      'Cấp 1–2: Mặt kính mờ phẳng → Vết cắt khúc xạ chéo',
      'Cấp 3–4: Đa diện tách sáng → Hào quang tán sắc ngoài',
      'Cấp 5–6: Đỉnh pha lê cắt giác → Vòng lăng kính đa tầng',
    ],
  },
  {
    id: 'precision-horology',
    code: 'Phương án C',
    nameVi: 'Precision Horology · Mặt số cơ khí thể thao',
    taglineVi: 'Cấu trúc đồng hồ skeleton & cầu nối titanium · Mạnh mẽ, chính xác',
    icon: Watch,
    pillarsVi: [
      'Cấp 1–2: Vỏ tachometer trơn → Gờ bezel 2 tầng',
      'Cấp 3–4: Cầu ngang skeleton → Trục cầu dọc cố định lõi',
      'Cấp 5–6: Tai càng trên/dưới → Vòng caliber Tourbillon',
    ],
  },
];

export const BadgeArtDirectionPreview: React.FC<{ onExitPreview: () => void }> = ({
  onExitPreview,
}) => {
  const [selectedConcept, setSelectedConcept] = useState<ArtConceptId>('obsidian-forge');
  const [selectedLevel, setSelectedLevel] = useState<number>(6);
  const [showLockedComparison, setShowLockedComparison] = useState<boolean>(true);

  const workoutFamily = FAMILIES.find(f => f.id === 'workout')!;
  const activeConceptMeta = CONCEPTS.find(c => c.id === selectedConcept)!;

  return (
    <div className="min-h-screen bg-[#090C12] text-slate-100 pb-16">
      {/* Top Dev Banner */}
      <div className="sticky top-0 z-30 bg-[#0B0F17]/92 backdrop-blur-xl border-b border-amber-500/25 px-4 py-3">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-[#FACC15] border border-amber-500/35">
                DEV PREVIEW · CHƯA ÁP DỤNG PRODUCTION
              </span>
              <span className="text-[11px] text-slate-400">?preview=badge-concepts</span>
            </div>
            <h1 className="text-base sm:text-lg font-semibold text-white mt-1">
              Đề xuất 3 Hướng Mỹ thuật Huy hiệu (Mẫu: Vào guồng · Cấp 1–6)
            </h1>
          </div>
          <button
            type="button"
            onClick={onExitPreview}
            className="px-3.5 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-xs font-semibold text-white transition"
          >
            Quay lại App chính
          </button>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 pt-6 space-y-8">
        {/* Global Controls */}
        <div className="rounded-2xl bg-white/[0.04] border border-white/[0.09] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {CONCEPTS.map(c => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedConcept(c.id)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 ${
                  selectedConcept === c.id
                    ? 'bg-gradient-to-r from-[#FDE047] to-[#F59E0B] text-[#090C12]'
                    : 'bg-white/[0.06] border border-white/10 text-slate-200 hover:bg-white/[0.1]'
                }`}
              >
                <c.icon className="w-3.5 h-3.5" />
                <span>{c.code}</span>
              </button>
            ))}
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={showLockedComparison}
              onChange={e => setShowLockedComparison(e.target.checked)}
              className="rounded border-slate-500 text-amber-400"
            />
            <span>Hiện đối chiếu trạng thái Chưa mở khóa</span>
          </label>
        </div>

        {/* All 3 Options Side-by-Side Comparison */}
        <section className="space-y-4">
          <h2 className="text-sm font-semibold text-amber-300 uppercase tracking-wider">
            1. So sánh trực tiếp 3 Phương án — Chuỗi “Vào guồng” (6 cấp · Đã mở & Chưa mở)
          </h2>

          <div className="grid grid-cols-1 gap-6">
            {CONCEPTS.map(concept => (
              <div
                key={concept.id}
                className={`rounded-3xl p-5 border transition ${
                  selectedConcept === concept.id
                    ? 'bg-[#121824] border-amber-400/50 shadow-[0_0_32px_rgba(245,158,11,0.12)]'
                    : 'bg-[#0F141E] border-white/[0.08]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-white/[0.08]">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#FACC15]">{concept.code}</span>
                      <h3 className="text-base font-semibold text-white">{concept.nameVi}</h3>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">{concept.taglineVi}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedConcept(concept.id)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold ${
                      selectedConcept === concept.id
                        ? 'bg-amber-400/20 text-[#FACC15] border border-amber-400/40'
                        : 'bg-white/[0.06] text-slate-300 border border-white/10'
                    }`}
                  >
                    {selectedConcept === concept.id ? 'Đang soi chi tiết' : 'Chọn soi chi tiết'}
                  </button>
                </div>

                {/* 6 Levels Progression Strip */}
                <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                  {VAO_GUONG_LEVELS.map(tier => (
                    <button
                      key={tier.level}
                      type="button"
                      onClick={() => {
                        setSelectedConcept(concept.id);
                        setSelectedLevel(tier.level);
                      }}
                      className={`rounded-2xl p-3 flex flex-col items-center gap-2.5 border transition text-center ${
                        selectedConcept === concept.id && selectedLevel === tier.level
                          ? 'bg-white/[0.08] border-amber-400/50'
                          : 'bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.05]'
                      }`}
                    >
                      <span className="text-[11px] font-semibold text-slate-200">
                        {tier.label} · {tier.target}
                      </span>

                      {/* Unlocked Preview */}
                      <div className="flex flex-col items-center gap-1">
                        <ConceptBadgeArt
                          concept={concept.id}
                          family={workoutFamily}
                          level={tier.level}
                          unlocked={true}
                          sizePx={72}
                        />
                        <span className="text-[10px] font-medium text-[#4ADE80]">Đã mở</span>
                      </div>

                      {/* Locked Comparison */}
                      {showLockedComparison && (
                        <div className="flex flex-col items-center gap-1 pt-1.5 border-t border-white/[0.06] w-full">
                          <ConceptBadgeArt
                            concept={concept.id}
                            family={workoutFamily}
                            level={tier.level}
                            unlocked={false}
                            sizePx={54}
                          />
                          <span className="text-[10px] text-slate-500">Chưa mở</span>
                        </div>
                      )}
                    </button>
                  ))}
                </div>

                <ul className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-slate-300">
                  {concept.pillarsVi.map(p => (
                    <li
                      key={p}
                      className="rounded-xl bg-white/[0.03] border border-white/[0.06] px-3 py-2"
                    >
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* Scale & 4-Family Inspection Stage */}
        <section className="rounded-3xl bg-[#111723] border border-white/[0.1] p-5 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
            <div>
              <h2 className="text-sm font-semibold text-white">
                2. Kiểm tra Kích thước thực tế & Bốn nhóm Huy hiệu — {activeConceptMeta.code}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Đang xem: Vào guồng · Cấp {selectedLevel} ({VAO_GUONG_LEVELS[selectedLevel - 1]?.target})
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {VAO_GUONG_LEVELS.map(t => (
                <button
                  key={t.level}
                  type="button"
                  onClick={() => setSelectedLevel(t.level)}
                  className={`w-8 h-8 rounded-lg text-xs font-semibold tabular-nums transition ${
                    selectedLevel === t.level
                      ? 'bg-amber-400 text-[#090C12]'
                      : 'bg-white/[0.06] text-slate-300 border border-white/10'
                  }`}
                >
                  {t.level}
                </button>
              ))}
            </div>
          </div>

          {/* 3-Scale Inspection */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
            <div className="rounded-2xl bg-white/[0.03] border border-white/[0.07] p-4 flex flex-col items-center gap-3">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Card Danh sách Mobile (48px)
              </span>
              <div className="w-full rounded-2xl bg-white/[0.05] border border-amber-400/25 p-3 flex items-center gap-3">
                <ConceptBadgeArt
                  concept={selectedConcept}
                  family={workoutFamily}
                  level={selectedLevel}
                  unlocked={true}
                  sizePx={48}
                />
                <div className="min-w-0 flex-1 text-left">
                  <div className="text-xs font-semibold text-white truncate">
                    Vào guồng · Cấp {selectedLevel}
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full w-3/4 rounded-full bg-gradient-to-r from-[#FDE047] to-[#F59E0B]" />
                  </div>
                </div>
                <Play className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
              </div>
            </div>

            <div className="rounded-2xl bg-white/[0.03] border border-white/[0.07] p-4 flex flex-col items-center gap-3">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Màn hình Chi tiết (144px)
              </span>
              <ConceptBadgeArt
                concept={selectedConcept}
                family={workoutFamily}
                level={selectedLevel}
                unlocked={true}
                sizePx={144}
              />
            </div>

            <div className="rounded-2xl bg-white/[0.03] border border-white/[0.07] p-4 flex flex-col items-center gap-3">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                Zoom kiểm tra Artwork lớn (208px)
              </span>
              <ConceptBadgeArt
                concept={selectedConcept}
                family={workoutFamily}
                level={selectedLevel}
                unlocked={true}
                sizePx={208}
              />
            </div>
          </div>

          {/* 4 Families Harmony Preview */}
          <div className="pt-4 border-t border-white/[0.08] space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Xem thử áp dụng lên 4 nhóm (Dinh dưỡng · Thói quen · Vận động · Bếp nhà) — Cấp {selectedLevel}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {FAMILIES.map(fam => (
                <div
                  key={fam.id}
                  className="rounded-2xl bg-white/[0.03] border border-white/[0.07] p-4 flex flex-col items-center gap-2 text-center"
                >
                  <ConceptBadgeArt
                    concept={selectedConcept}
                    family={fam}
                    level={selectedLevel}
                    unlocked={true}
                    sizePx={96}
                  />
                  <div className="text-xs font-semibold text-white">{fam.labelVi}</div>
                  <div className="text-[10px] text-slate-400">
                    {fam.sampleTitle} · {fam.shape}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
