import { WhoopBadgeShape, WhoopBadgeTone } from '../components/common/WhoopBadgeIcon';

export type BadgeGroupId = 'nutrition' | 'habit' | 'workout' | 'kitchen';
export type BadgeSectionId = BadgeGroupId | 'special';

export type BadgeIconKey =
  | 'target'
  | 'compass'
  | 'dumbbell'
  | 'flame'
  | 'calendar'
  | 'check-circle'
  | 'repeat'
  | 'play'
  | 'activity'
  | 'sparkles'
  | 'timer'
  | 'chef-hat'
  | 'book-open'
  | 'sunrise'
  | 'rotate-ccw'
  | 'utensils'
  | 'heart'
  | 'bar-chart-3'
  | 'watch'
  | 'award'
  | 'crown'
  | 'gem'
  | 'star'
  | 'trophy'
  | 'shield'
  | 'zap'
  | 'bike'
  | 'footprints'
  | 'mountain';

export interface BadgeChainConfig {
  id: string;
  group: BadgeGroupId;
  shape: WhoopBadgeShape;
  tone: WhoopBadgeTone;
  iconKey: BadgeIconKey;
  titleVi: string;
  titleEn: string;
  unitVi: string;
  unitEn: string;
  shortDescVi: string;
  shortDescEn: string;
  criteriaDetailVi: string;
  criteriaDetailEn: string;
  targets: readonly number[];
  extendedTargets?: readonly number[];
  continuationStep?: number;
  maxCap?: number;
  requiresClosedDay: boolean;
  requiresGoalsConfig?: boolean;
}

export interface GeneratedChainTarget {
  target: number;
  level: number;
  isExtended: boolean;
}

/**
 * Generates finite ordered milestones for a badge chain:
 * - Always includes all base tiers (`cfg.targets`).
 * - Appends extended tiers & finite continuation steps only up to the greater of
 *   current progress or highest previously unlocked extended threshold, PLUS at most
 *   the first unachieved milestone strictly above that value (so Next Milestone exists
 *   cleanly without pre-generating infinite arrays).
 */
export function buildChainTargetList(
  cfg: BadgeChainConfig,
  currentValue: number,
  persistedExtendedTargets: number[] = []
): GeneratedChainTarget[] {
  const result: GeneratedChainTarget[] = cfg.targets.map((target, idx) => ({
    target,
    level: idx + 1,
    isExtended: false,
  }));

  const baseMax = cfg.targets[cfg.targets.length - 1] ?? 0;
  const maxPersistedExt =
    persistedExtendedTargets.length > 0 ? Math.max(...persistedExtendedTargets) : 0;
  const watermark = Math.max(currentValue, maxPersistedExt);

  const extTargets = cfg.extendedTargets || [];
  if (extTargets.length === 0 && !cfg.continuationStep) {
    return result;
  }

  let nextLevel = cfg.targets.length + 1;
  let reachedCeiling = watermark < baseMax && maxPersistedExt <= baseMax;

  if (reachedCeiling) {
    // User hasn't finished base tiers yet — still no extended tiers needed yet unless already persisted
    return result;
  }

  for (const target of extTargets) {
    if (cfg.maxCap !== undefined && target > cfg.maxCap) break;
    result.push({ target, level: nextLevel, isExtended: true });
    nextLevel += 1;
    if (target > watermark) {
      return result;
    }
  }

  const lastFixed = extTargets.length > 0 ? extTargets[extTargets.length - 1] : baseMax;
  if (cfg.maxCap !== undefined && lastFixed >= cfg.maxCap) {
    return result;
  }

  if (cfg.continuationStep && cfg.continuationStep > 0) {
    let cur = lastFixed + cfg.continuationStep;
    let guard = 0;
    while (guard < 200) {
      if (cfg.maxCap !== undefined && cur > cfg.maxCap) break;
      result.push({ target: cur, level: nextLevel, isExtended: true });
      nextLevel += 1;
      if (cur > watermark) break;
      cur += cfg.continuationStep;
      guard += 1;
    }
  }

  return result;
}

export interface SpecialBadgeConfig {
  id: string;
  shape: WhoopBadgeShape;
  tone: WhoopBadgeTone;
  iconKey: BadgeIconKey;
  titleVi: string;
  titleEn: string;
  hintVi: string;
  hintEn: string;
  conditionVi: string;
  conditionEn: string;
}

export const BADGE_GROUP_META: Record<
  BadgeGroupId,
  {
    labelVi: string;
    labelEn: string;
    shape: WhoopBadgeShape;
    tone: WhoopBadgeTone;
  }
> = {
  nutrition: {
    labelVi: 'Dinh dưỡng',
    labelEn: 'Nutrition',
    shape: 'hexagon',
    tone: 'emerald',
  },
  habit: {
    labelVi: 'Thói quen',
    labelEn: 'Habits',
    shape: 'scallop',
    tone: 'emerald',
  },
  workout: {
    labelVi: 'Tập luyện',
    labelEn: 'Workouts',
    shape: 'octagon',
    tone: 'gold',
  },
  kitchen: {
    labelVi: 'Bếp nhà',
    labelEn: 'Kitchen',
    shape: 'shield',
    tone: 'gold',
  },
};

export const BADGE_CHAINS: readonly BadgeChainConfig[] = [
  // A. Dinh dưỡng (16 levels across 3 chains)
  {
    id: 'target-hit',
    group: 'nutrition',
    shape: 'hexagon',
    tone: 'emerald',
    iconKey: 'target',
    titleVi: 'Chạm đích',
    titleEn: 'On Target',
    unitVi: 'ngày',
    unitEn: 'days',
    shortDescVi: 'Đạt mục tiêu calo và lượng đạm tối thiểu trong ngày.',
    shortDescEn: 'Meet daily calorie range and minimum protein target.',
    criteriaDetailVi:
      'Tính theo khoảng calo và ngưỡng đạm áp dụng tại ngày ghi nhận.',
    criteriaDetailEn:
      'Evaluated against the calorie range and protein threshold effective on that date.',
    targets: [3, 7, 14, 21, 30],
    extendedTargets: [50, 100, 200, 365, 500, 1000],
    continuationStep: 500,
    requiresClosedDay: true,
    requiresGoalsConfig: true,
  },
  {
    id: 'perfect-balance',
    group: 'nutrition',
    shape: 'hexagon',
    tone: 'gold',
    iconKey: 'compass',
    titleVi: 'Cân bằng hoàn hảo',
    titleEn: 'Balanced Quartet',
    unitVi: 'ngày',
    unitEn: 'days',
    shortDescVi: 'Đạt mục tiêu của cả 4 nhóm chất trong ngày.',
    shortDescEn: 'Hit daily goals across all 4 macro groups.',
    criteriaDetailVi:
      'Protein, Carbs, Fats và Fiber đều nằm trong khoảng cá nhân đã thiết lập.',
    criteriaDetailEn:
      'Protein, Carbs, Fats, and Fiber all fall within your personal configured bounds.',
    targets: [3, 7, 14, 30, 60],
    extendedTargets: [100, 200, 365, 500, 1000],
    continuationStep: 500,
    requiresClosedDay: true,
    requiresGoalsConfig: true,
  },
  {
    id: 'protein-foundation',
    group: 'nutrition',
    shape: 'hexagon',
    tone: 'emerald',
    iconKey: 'shield',
    titleVi: 'Nền tảng đạm',
    titleEn: 'Protein Foundation',
    unitVi: 'ngày',
    unitEn: 'days',
    shortDescVi: 'Tích lũy số ngày đạt mục tiêu đạm.',
    shortDescEn: 'Accumulate days meeting your protein goal.',
    criteriaDetailVi:
      'Mỗi ngày đã kết thúc đạt ngưỡng Protein áp dụng cho ngày đó được tính một ngày.',
    criteriaDetailEn:
      'Each completed day meeting that date’s effective protein target counts once.',
    targets: [5, 14, 30, 60, 90, 120],
    extendedTargets: [180, 250, 365, 500, 1000],
    continuationStep: 500,
    requiresClosedDay: true,
    requiresGoalsConfig: true,
  },

  // B. Thói quen (12 levels across 2 chains)
  {
    id: 'daily-mark',
    group: 'habit',
    shape: 'scallop',
    tone: 'emerald',
    iconKey: 'calendar',
    titleVi: 'Dấu ấn mỗi ngày',
    titleEn: 'Daily Mark',
    unitVi: 'ngày',
    unitEn: 'days',
    shortDescVi: 'Tích lũy số ngày ghi nhật ký dinh dưỡng.',
    shortDescEn: 'Accumulate days with nutrition logs.',
    criteriaDetailVi: 'Không yêu cầu các ngày liên tiếp.',
    criteriaDetailEn: 'Days do not need to be consecutive.',
    targets: [10, 21, 30, 60, 90, 180],
    extendedTargets: [250, 365, 500, 750, 1000, 2000],
    continuationStep: 500,
    requiresClosedDay: false,
  },
  {
    id: 'complete-day',
    group: 'habit',
    shape: 'scallop',
    tone: 'gold',
    iconKey: 'check-circle',
    titleVi: 'Trọn vẹn',
    titleEn: 'Complete Day',
    unitVi: 'tháng',
    unitEn: 'months',
    shortDescVi: 'Ghi đủ dinh dưỡng và TDEE mỗi ngày trong một tháng, kể cả ngày nghỉ.',
    shortDescEn: 'Log full nutrition and TDEE every day of a month, including rest days.',
    criteriaDetailVi:
      'Tháng đã kết thúc; tất cả các ngày phải có đủ calo, 4 nhóm chất và TDEE cả ngày.',
    criteriaDetailEn:
      'Completed calendar month where every day includes calories, all 4 macros, and full-day TDEE.',
    targets: [1, 2, 3, 6, 9, 12],
    extendedTargets: [18, 24, 36, 48, 60],
    continuationStep: 12,
    requiresClosedDay: true,
  },
  {
    id: 'keep-rhythm',
    group: 'workout',
    shape: 'scallop',
    tone: 'emerald',
    iconKey: 'repeat',
    titleVi: 'Giữ nhịp',
    titleEn: 'Weekly Rhythm',
    unitVi: 'tuần',
    unitEn: 'weeks',
    shortDescVi: 'Có buổi tập vào ít nhất 5 ngày mỗi tuần, từ thứ Hai đến Chủ nhật.',
    shortDescEn: 'Work out on at least 5 days per week, Monday to Sunday.',
    criteriaDetailVi:
      'Nhiều buổi tập trong cùng một ngày chỉ tính là một ngày. Chỉ cộng thành tích sau khi tuần kết thúc.',
    criteriaDetailEn:
      'Multiple sessions on one day count as one day. Credited after the week finishes.',
    targets: [1, 2, 4, 8, 12, 24],
    extendedTargets: [36, 52, 78, 104, 156, 260],
    continuationStep: 52,
    requiresClosedDay: true,
  },

  // C. Tập luyện
  {
    id: 'in-the-groove',
    group: 'workout',
    shape: 'octagon',
    tone: 'gold',
    iconKey: 'play',
    titleVi: 'Vào guồng',
    titleEn: 'In the Groove',
    unitVi: 'buổi',
    unitEn: 'sessions',
    shortDescVi: 'Tích lũy các buổi tập đã hoàn thành.',
    shortDescEn: 'Accumulate completed workout sessions.',
    criteriaDetailVi: 'Không yêu cầu thời lượng tối thiểu hoặc mức calo tập luyện.',
    criteriaDetailEn: 'No minimum duration or calorie burn required.',
    targets: [5, 10, 20, 35, 50, 75],
    extendedTargets: [100, 150, 200, 300, 500, 750, 1000],
    continuationStep: 250,
    requiresClosedDay: false,
  },
  {
    id: 'always-moving',
    group: 'workout',
    shape: 'octagon',
    tone: 'emerald',
    iconKey: 'footprints',
    titleVi: 'Dấu chân',
    titleEn: 'Footprint',
    unitVi: 'km',
    unitEn: 'km',
    shortDescVi: 'Tích lũy quãng đường đi bộ và chạy bộ thực tế được ghi nhận.',
    shortDescEn: 'Accumulate verified walking and running distance.',
    criteriaDetailVi:
      'Không tính quãng đường đạp xe, bơi hoặc quãng đường ước lượng từ bước chân.',
    criteriaDetailEn:
      'Excludes cycling, swimming, and distance estimated from step count.',
    targets: [25, 50, 100, 250, 500, 1000],
    extendedTargets: [1500, 2000, 3000, 5000],
    continuationStep: 1000,
    requiresClosedDay: false,
  },
  {
    id: 'versatile-mover',
    group: 'workout',
    shape: 'octagon',
    tone: 'gold',
    iconKey: 'activity',
    titleVi: 'Năng động',
    titleEn: 'Active Explorer',
    unitVi: 'loại hình',
    unitEn: 'activities',
    shortDescVi: 'Trải nghiệm các loại hình vận động khác nhau.',
    shortDescEn: 'Experience different types of activities.',
    criteriaDetailVi: 'Mỗi bộ môn cụ thể chỉ tính một lần khi có buổi tập hợp lệ.',
    criteriaDetailEn: 'Each distinct sport or activity counts once when logged in a valid session.',
    targets: [2, 3, 5, 8, 10],
    maxCap: 10,
    requiresClosedDay: false,
  },
  {
    id: 'long-distance',
    group: 'workout',
    shape: 'octagon',
    tone: 'emerald',
    iconKey: 'timer',
    titleVi: 'Đường dài',
    titleEn: 'Long Distance',
    unitVi: 'giờ',
    unitEn: 'hours',
    shortDescVi: 'Tích lũy thời gian vận động qua các buổi tập.',
    shortDescEn: 'Accumulate active time across workout sessions.',
    criteriaDetailVi: 'Cộng tổng thời lượng thực tế từ tất cả buổi tập đã hoàn thành.',
    criteriaDetailEn: 'Sums verified duration from all completed workout sessions.',
    targets: [5, 10, 25, 50, 100],
    extendedTargets: [150, 250, 500, 750, 1000],
    continuationStep: 250,
    requiresClosedDay: false,
  },

  // D. Bếp nhà (12 levels across 2 chains)
  {
    id: 'head-chef',
    group: 'kitchen',
    shape: 'shield',
    tone: 'gold',
    iconKey: 'chef-hat',
    titleVi: 'Bếp trưởng',
    titleEn: 'Head Chef',
    unitVi: 'bữa',
    unitEn: 'meals',
    shortDescVi: 'Ghi nhận các bữa ăn có ít nhất một món tự nấu.',
    shortDescEn: 'Log meals containing at least one home-cooked item.',
    criteriaDetailVi: 'Lưu công thức riêng không được tính là một bữa tự nấu.',
    criteriaDetailEn: 'Saving a recipe alone does not count as a home-cooked meal.',
    targets: [1, 5, 15, 30, 60, 100],
    extendedTargets: [150, 250, 365, 500, 1000],
    continuationStep: 500,
    requiresClosedDay: false,
  },
  {
    id: 'flavor-library',
    group: 'kitchen',
    shape: 'shield',
    tone: 'emerald',
    iconKey: 'book-open',
    titleVi: 'Kho vị giác',
    titleEn: 'Flavor Library',
    unitVi: 'món',
    unitEn: 'items',
    shortDescVi: 'Xây dựng kho món ăn và công thức cá nhân.',
    shortDescEn: 'Build your personal dish and recipe library.',
    criteriaDetailVi: 'Không tính món thuộc kho thực phẩm chung.',
    criteriaDetailEn: 'Excludes items from the shared built-in food catalog.',
    targets: [5, 10, 20, 35, 50, 100],
    extendedTargets: [150, 200, 300, 500],
    maxCap: 500,
    requiresClosedDay: false,
  },
];

export const SPECIAL_BADGES: readonly SpecialBadgeConfig[] = [
  {
    id: 'special-first-step',
    shape: 'scallop',
    tone: 'gold',
    iconKey: 'sunrise',
    titleVi: 'Bước đầu tiên',
    titleEn: 'First Step',
    hintVi: 'Ghi nhật ký đầu tiên.',
    hintEn: 'Save your first daily log.',
    conditionVi: 'Ghi nhật ký đầu tiên.',
    conditionEn: 'Saved your first daily log.',
  },
  {
    id: 'special-comeback',
    shape: 'scallop',
    tone: 'emerald',
    iconKey: 'rotate-ccw',
    titleVi: 'Trở lại',
    titleEn: 'Comeback',
    hintVi: 'Ghi nhật ký trở lại sau ít nhất 7 ngày gián đoạn.',
    hintEn: 'Return to logging after at least 7 missed days.',
    conditionVi: 'Ghi nhật ký trở lại sau ít nhất 7 ngày gián đoạn.',
    conditionEn: 'Returned to logging after at least 7 consecutive missed days.',
  },
  {
    id: 'special-home-kitchen',
    shape: 'shield',
    tone: 'gold',
    iconKey: 'utensils',
    titleVi: 'Mở khóa bếp nhà',
    titleEn: 'Home Kitchen Unlocked',
    hintVi: 'Lưu công thức tự nấu đầu tiên vào kho cá nhân.',
    hintEn: 'Save your first home-cooked recipe to your library.',
    conditionVi: 'Lưu công thức tự nấu đầu tiên vào kho cá nhân.',
    conditionEn: 'Saved your first home-cooked recipe to your personal library.',
  },
  {
    id: 'special-signature-dish',
    shape: 'shield',
    tone: 'emerald',
    iconKey: 'heart',
    titleVi: 'Món ruột',
    titleEn: 'Signature Dish',
    hintVi: 'Ghi cùng một món vào 5 bữa ăn khác nhau.',
    hintEn: 'Log the same dish in 5 different meals.',
    conditionVi: 'Ghi cùng một món vào 5 bữa ăn khác nhau.',
    conditionEn: 'Logged the exact same dish across 5 different meals.',
  },
  {
    id: 'special-analyst',
    shape: 'hexagon',
    tone: 'gold',
    iconKey: 'bar-chart-3',
    titleVi: 'Nhà phân tích',
    titleEn: 'Analyst',
    hintVi: 'Xem hoặc xuất tổng kết một tháng đã kết thúc.',
    hintEn: 'View or export a completed month summary.',
    conditionVi: 'Xem hoặc xuất tổng kết một tháng đã kết thúc.',
    conditionEn: 'Viewed or exported a completed month summary with real data.',
  },
  {
    id: 'special-connected',
    shape: 'octagon',
    tone: 'emerald',
    iconKey: 'watch',
    titleVi: 'Kết nối',
    titleEn: 'Connected',
    hintVi: 'Đồng bộ dữ liệu thiết bị thành công lần đầu.',
    hintEn: 'Complete your first device data sync.',
    conditionVi: 'Đồng bộ dữ liệu thiết bị thành công lần đầu.',
    conditionEn: 'Completed your first device data sync.',
  },
  {
    id: 'special-one-year',
    shape: 'scallop',
    tone: 'gold',
    iconKey: 'award',
    titleVi: 'Dấu mốc mới',
    titleEn: 'New Milestone',
    hintVi: 'Đồng hành cùng NutriFit tròn 1 năm kể từ ngày ghi đầu tiên.',
    hintEn: 'Reach 1 year with NutriFit since your first log.',
    conditionVi: 'Đồng hành cùng NutriFit tròn 1 năm kể từ ngày ghi đầu tiên.',
    conditionEn: 'Reached 1 calendar year with NutriFit since your first valid log.',
  },
  {
    id: 'special-golden-moment',
    shape: 'hexagon',
    tone: 'gold',
    iconKey: 'sparkles',
    titleVi: 'Khoảnh khắc vàng',
    titleEn: 'Golden Moment',
    hintVi: 'Mở khóa huy hiệu ở cả 4 nhóm thành tích chính.',
    hintEn: 'Unlock a badge in all 4 main achievement groups.',
    conditionVi: 'Mở khóa huy hiệu ở cả 4 nhóm thành tích chính.',
    conditionEn: 'Unlocked at least one badge in every one of the 4 main groups.',
  },
  {
    id: 'special-collector',
    shape: 'shield',
    tone: 'gold',
    iconKey: 'gem',
    titleVi: 'Nhà sưu tầm',
    titleEn: 'Collector',
    hintVi: 'Mở khóa cấp đầu tiên của cả 12 chuỗi huy hiệu.',
    hintEn: 'Unlock level 1 in all 12 badge chains.',
    conditionVi: 'Mở khóa cấp đầu tiên của cả 12 chuỗi huy hiệu.',
    conditionEn: 'Unlocked level 1 across all 12 main badge chains.',
  },
  {
    id: 'special-elite',
    shape: 'octagon',
    tone: 'gold',
    iconKey: 'star',
    titleVi: 'Tinh hoa',
    titleEn: 'Elite',
    hintVi: 'Chinh phục cấp gốc cao nhất của một chuỗi huy hiệu.',
    hintEn: 'Reach the highest base tier of a badge chain.',
    conditionVi: 'Chinh phục cấp gốc cao nhất của một chuỗi huy hiệu.',
    conditionEn: 'Reached the highest base tier of at least one badge chain.',
  },
  {
    id: 'special-complete-collection',
    shape: 'crown' as unknown as WhoopBadgeShape, // uses 'hexagon' in UI; keep valid shape on runtime below
    tone: 'gold',
    iconKey: 'crown',
    titleVi: 'Bộ sưu tập hoàn chỉnh',
    titleEn: 'Complete Collection',
    hintVi: 'Chinh phục toàn bộ 68 mốc gốc.',
    hintEn: 'Complete all 68 base tiers.',
    conditionVi: 'Chinh phục toàn bộ 68 mốc gốc.',
    conditionEn: 'Completed all 68 base tiers across the 12 main chains.',
  },
].map(b => ({
  ...b,
  shape: (b.id === 'special-complete-collection' ? 'hexagon' : b.shape) as WhoopBadgeShape,
})) as readonly SpecialBadgeConfig[];

export const CHAIN_DEFINITION_VERSIONS: Record<string, number> = {
  'target-hit': 1,
  'perfect-balance': 1,
  'protein-foundation': 1,
  'daily-mark': 1,
  'complete-day': 2, // v2: 100% complete calendar months
  'keep-rhythm': 2, // v2: >=5 workout days/week in workout group
  'in-the-groove': 2, // v2: [5, 10, 20, 35, 50, 75] base tiers
  'always-moving': 2, // v2: Dấu chân (walking/running distance in km)
  'versatile-mover': 1,
  'long-distance': 1,
  'head-chef': 1,
  'flavor-library': 1,
};

/**
 * Legacy -> New Chain mapping table for transparent migration and reference.
 */
export const LEGACY_TO_NEW_CHAIN_MAP: Record<string, string> = {
  'goal-nutrition-days': 'target-hit',
  'goal-macro-balance': 'perfect-balance',
  'protein-pro': 'protein-foundation',
  'nutrition-habit': 'daily-mark',
  'complete-days': 'complete-day',
  'workout-300-burn': 'in-the-groove', // Re-evaluated from completed sessions instead of 300 kcal
  'goal-workout-days': 'in-the-groove',
  'workout-streak': 'always-moving',
  'workout-burn': 'long-distance', // Re-evaluated from exact duration hours instead of kcal
  'home-chef': 'head-chef',
  'library-builder': 'flavor-library',
  'deficit-streak': 'archived-legacy',
  'fat-loss': 'archived-legacy',
};

/**
 * Stable activity taxonomy mapping across manual presets, WHOOP sports, and Vietnamese/English names.
 */
export type NormalizedActivityCode =
  | 'running'
  | 'walking'
  | 'cycling'
  | 'strength'
  | 'dance'
  | 'yoga'
  | 'swimming'
  | 'hiit'
  | 'badminton'
  | 'tennis'
  | 'pilates'
  | 'hiking'
  | 'rowing'
  | 'martial_arts'
  | 'football'
  | 'basketball'
  | 'climbing'
  | 'mobility'
  | 'other_sport';

export const ACTIVITY_LABELS: Record<NormalizedActivityCode, { vi: string; en: string }> = {
  running: { vi: 'Chạy bộ', en: 'Running' },
  walking: { vi: 'Đi bộ', en: 'Walking' },
  cycling: { vi: 'Đạp xe', en: 'Cycling' },
  strength: { vi: 'Tập sức mạnh', en: 'Strength' },
  dance: { vi: 'Nhảy / Dance', en: 'Dance' },
  yoga: { vi: 'Yoga', en: 'Yoga' },
  swimming: { vi: 'Bơi lội', en: 'Swimming' },
  hiit: { vi: 'HIIT / Cardio', en: 'HIIT / Cardio' },
  badminton: { vi: 'Cầu lông', en: 'Badminton' },
  tennis: { vi: 'Tennis / Pickleball', en: 'Tennis / Pickleball' },
  pilates: { vi: 'Pilates', en: 'Pilates' },
  hiking: { vi: 'Leo núi / Trekking', en: 'Hiking' },
  rowing: { vi: 'Chèo thuyền', en: 'Rowing' },
  martial_arts: { vi: 'Võ thuật / Boxing', en: 'Boxing / Martial Arts' },
  football: { vi: 'Bóng đá', en: 'Football' },
  basketball: { vi: 'Bóng rổ', en: 'Basketball' },
  climbing: { vi: 'Leo tường', en: 'Climbing' },
  mobility: { vi: 'Giãn cơ / Phục hồi', en: 'Mobility / Stretching' },
  other_sport: { vi: 'Môn thể thao khác', en: 'Other Sport' },
};

const UNKNOWN_SPORT_PATTERNS = [
  '',
  'unknown',
  'n/a',
  'none',
  'other',
  'khac',
  'chua ro',
  'khong ro',
  'undefined',
  'null',
  'activity',
  'workout',
  'buoi tap',
  'tap luyen',
];

function stripDiacriticsLower(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export function normalizeActivityType(
  sportName?: string,
  explicitCode?: string
): NormalizedActivityCode | null {
  if (explicitCode && explicitCode in ACTIVITY_LABELS) {
    return explicitCode as NormalizedActivityCode;
  }
  const s = stripDiacriticsLower(sportName || '');
  if (!s || UNKNOWN_SPORT_PATTERNS.includes(s)) return null;

  if (/\b(run|running|jog|treadmill|chay bo|chay)\b/.test(s)) return 'running';
  if (/\b(walk|walking|di bo|stroll)\b/.test(s)) return 'walking';
  if (/\b(cycl|bike|biking|spin|cycling|dap xe|xe dap)\b/.test(s)) return 'cycling';
  if (/\b(strength|weight|lift|functional fitness|gym|ta|suc manh|powerlift)\b/.test(s)) return 'strength';
  if (/\b(dance|zumba|aerobics|nhay)\b/.test(s)) return 'dance';
  if (/\b(yoga|meditation|vinyasa|hatha)\b/.test(s)) return 'yoga';
  if (/\b(swim|swimming|pool|boi)\b/.test(s)) return 'swimming';
  if (/\b(hiit|cardio|crossfit|circuit|elliptical|stairmaster|jump rope|nhay day)\b/.test(s)) return 'hiit';
  if (/\b(badminton|cau long)\b/.test(s)) return 'badminton';
  if (/\b(tennis|pickleball|padel|squash)\b/.test(s)) return 'tennis';
  if (/\b(pilates|barre)\b/.test(s)) return 'pilates';
  if (/\b(hike|hiking|trek|trail|leo nui)\b/.test(s)) return 'hiking';
  if (/\b(row|rowing|kayak|cheo)\b/.test(s)) return 'rowing';
  if (/\b(box|boxing|kickbox|martial|muay|karate|judo|mma|vo)\b/.test(s)) return 'martial_arts';
  if (/\b(soccer|football|futsal|bong da)\b/.test(s)) return 'football';
  if (/\b(basketball|bong ro)\b/.test(s)) return 'basketball';
  if (/\b(climb|boulder)\b/.test(s)) return 'climbing';
  if (/\b(stretch|mobility|recovery|gian co)\b/.test(s)) return 'mobility';

  return null;
}

/**
 * Extracts all distinct normalized activity codes from a sport label or legacy combined note
 * (e.g., "Strength Trainer + Dance", "Walking + Dance") without inventing unknown types.
 */
export function extractNormalizedActivityCodes(
  sportName?: string,
  explicitCode?: string
): NormalizedActivityCode[] {
  const results = new Set<NormalizedActivityCode>();
  if (explicitCode && explicitCode in ACTIVITY_LABELS) {
    results.add(explicitCode as NormalizedActivityCode);
  }
  const raw = String(sportName || '').trim();
  if (!raw) return Array.from(results);

  // Split multi-activity labels such as "Strength Trainer + Dance" or "Running, Yoga"
  const parts = raw
    .split(/\s*(?:\+|,|&|\band\b|\bvà\b)\s*/i)
    .map(p => p.trim())
    .filter(Boolean);

  for (const part of parts) {
    const code = normalizeActivityType(part);
    if (code) results.add(code);
  }

  // Fallback full-string check in case separator wasn't matched
  if (results.size === 0) {
    const single = normalizeActivityType(raw);
    if (single) results.add(single);
  }
  return Array.from(results);
}
