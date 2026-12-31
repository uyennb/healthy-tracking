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
    labelVi: 'Thói quen theo dõi',
    labelEn: 'Tracking Habits',
    shape: 'scallop',
    tone: 'emerald',
  },
  workout: {
    labelVi: 'Vận động và tập luyện',
    labelEn: 'Activity & Workout',
    shape: 'octagon',
    tone: 'gold',
  },
  kitchen: {
    labelVi: 'Bếp nhà và kho món',
    labelEn: 'Kitchen & Library',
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
    shortDescVi: 'Đạt khoảng calo và đạm cá nhân.',
    shortDescEn: 'Meet calorie range & protein target.',
    criteriaDetailVi:
      'Mỗi ngày đã kết thúc có nhật ký dinh dưỡng hợp lệ, tổng calo nạp nằm trong khoảng mục tiêu cá nhân và protein đạt ngưỡng tối thiểu áp dụng cho ngày đó.',
    criteriaDetailEn:
      'Each completed day with valid nutrition logs where calorie intake stays within your personal target range and protein meets your daily goal.',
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
    shortDescVi: 'Đạt khoảng mục tiêu 4 nhóm chất.',
    shortDescEn: 'Hit personal ranges across 4 macros.',
    criteriaDetailVi:
      'Ngày đã kết thúc có đủ 4 chỉ số Protein, Carbs, Chất béo, Chất xơ hợp lệ và đồng thời nằm trong khoảng cá nhân đã thiết lập (chất xơ chỉ giới hạn trên nếu bạn tự cấu hình).',
    criteriaDetailEn:
      'Completed day where valid Protein, Carbs, Fats, and Fiber values all meet your configured personal bounds (fiber upper limit applies only if configured).',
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
    shortDescVi: 'Duy trì đủ đạm theo mục tiêu.',
    shortDescEn: 'Maintain personal protein target.',
    criteriaDetailVi:
      'Mỗi ngày đã kết thúc có dữ liệu protein hợp lệ đạt ngưỡng mục tiêu đạm áp dụng tại ngày đó (tối đa +1 tiến độ/ngày).',
    criteriaDetailEn:
      'Each completed day with valid protein data reaching the protein target effective for that date (+1/day max).',
    targets: [5, 14, 30, 60, 90, 120],
    extendedTargets: [180, 250, 365, 500, 1000],
    continuationStep: 500,
    requiresClosedDay: true,
    requiresGoalsConfig: true,
  },

  // B. Thói quen theo dõi (18 levels across 3 chains)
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
    shortDescVi: 'Ghi nhật ký vào các ngày khác nhau.',
    shortDescEn: 'Log nutrition across distinct days.',
    criteriaDetailVi:
      'Số ngày riêng biệt có ít nhất một bản ghi dinh dưỡng hợp lệ. Tính lũy kế theo lịch sử, không mất khi nghỉ ngày.',
    criteriaDetailEn:
      'Distinct days with at least one valid nutrition entry. Cumulative over time; rests never reset your count.',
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
    shortDescVi: 'Đầy đủ dữ liệu dinh dưỡng và tiêu hao mỗi ngày trong tháng.',
    shortDescEn: 'Complete nutrition & full-day TDEE every day of the month.',
    criteriaDetailVi:
      'Mỗi tháng lịch đã kết thúc có 100% tất cả các ngày (28–31 ngày) đều đủ dinh dưỡng hợp lệ (calo, P, C, F, xơ) và TDEE cả ngày hợp lệ từ WHOOP hoặc nhập tay (kể cả ngày nghỉ không tập).',
    criteriaDetailEn:
      'Each completed calendar month where 100% of days (28–31 days) have complete nutrition metrics and valid full-day TDEE from WHOOP or manual log (rest days included).',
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
    shortDescVi: 'Tập luyện ít nhất 5 ngày trong tuần.',
    shortDescEn: 'Work out at least 5 days per week.',
    criteriaDetailVi:
      'Mỗi tuần Thứ Hai–Chủ nhật đã kết thúc có ít nhất 5 ngày khác nhau ghi nhận buổi vận động hợp lệ được tính +1 tuần (nhiều buổi cùng ngày vẫn tính 1 ngày; không tính từ nhật ký dinh dưỡng cũ).',
    criteriaDetailEn:
      'Each completed Monday–Sunday week with valid workouts on at least 5 distinct days counts as 1 week (multiple sessions on one day count once).',
    targets: [1, 2, 4, 8, 12, 24],
    extendedTargets: [36, 52, 78, 104, 156, 260],
    continuationStep: 52,
    requiresClosedDay: true,
  },

  // C. Vận động và tập luyện (moved Giữ nhịp here -> 5 chains in workout)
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
    shortDescVi: 'Hoàn thành các buổi vận động.',
    shortDescEn: 'Log completed activity sessions.',
    criteriaDetailVi:
      'Tổng số buổi vận động hợp lệ đã hoàn thành (có thời lượng dương, đã chống trùng giữa các nguồn). Không yêu cầu thời lượng tối thiểu hay kcal.',
    criteriaDetailEn:
      'Total valid completed workout sessions (positive duration, deduplicated across sources). No minimum duration or kcal rule.',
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
    titleVi: 'Không ngừng chuyển động',
    titleEn: 'Keep Moving',
    unitVi: 'ngày',
    unitEn: 'days',
    shortDescVi: 'Vận động qua nhiều ngày khác nhau.',
    shortDescEn: 'Stay active across distinct days.',
    criteriaDetailVi:
      'Số ngày khác nhau có ít nhất một buổi vận động hợp lệ. Nhiều buổi trong cùng ngày vẫn tính 1 ngày; không reset sau ngày nghỉ.',
    criteriaDetailEn:
      'Distinct days with at least one valid activity session. Multiple sessions on one day count once.',
    targets: [3, 7, 14, 30, 60, 100],
    extendedTargets: [150, 200, 365, 500, 1000],
    continuationStep: 500,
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
    unitVi: 'loại hoạt động',
    unitEn: 'activities',
    shortDescVi: 'Trải nghiệm nhiều bộ môn khác nhau.',
    shortDescEn: 'Explore distinct activity types.',
    criteriaDetailVi:
      'Số loại hoạt động chuẩn hóa khác nhau đã thực hiện (VD: Running và Chạy bộ gộp cùng loại; nhãn Không rõ không tự tạo loại mới).',
    criteriaDetailEn:
      'Distinct normalized activity categories experienced across valid workouts (e.g., Running & Outdoor Running map to one type).',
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
    shortDescVi: 'Tích lũy tổng thời gian vận động.',
    shortDescEn: 'Accumulate total active hours.',
    criteriaDetailVi:
      'Tổng thời gian vận động thực tế từ các buổi hợp lệ, không trùng, cộng trực tiếp từ giây/phút nguyên bản (5 giờ = 300 phút).',
    criteriaDetailEn:
      'Cumulative duration across deduplicated valid sessions summed from exact seconds/minutes (5 hours = 300 min).',
    targets: [5, 10, 25, 50, 100],
    extendedTargets: [150, 250, 500, 750, 1000],
    continuationStep: 250,
    requiresClosedDay: false,
  },

  // D. Bếp nhà và kho món (12 levels across 2 chains)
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
    shortDescVi: 'Ghi nhận bữa ăn có món tự nấu.',
    shortDescEn: 'Log meals containing homemade food.',
    criteriaDetailVi:
      'Số bữa ăn thực tế đã ghi trong nhật ký có ít nhất một món được đánh dấu Tự nấu (tính theo ID bữa, không tăng khi chỉ lưu công thức).',
    criteriaDetailEn:
      'Recorded meals in daily logs containing at least one home-cooked item (counted by meal ID; saving recipes alone does not count).',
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
    unitVi: 'món/công thức',
    unitEn: 'items',
    shortDescVi: 'Lưu món & công thức cá nhân.',
    shortDescEn: 'Build your personal dish library.',
    criteriaDetailVi:
      'Số món hoặc công thức cá nhân hợp lệ đã lưu thành công trong kho của bạn (tính theo ID ổn định, không tính danh mục chung).',
    criteriaDetailEn:
      'Valid custom dishes and personal recipes saved in your library (deduplicated by stable ID; built-in catalog items excluded).',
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
    hintVi: 'Ghi bản ghi nhật ký hợp lệ đầu tiên của bạn.',
    hintEn: 'Save your very first valid daily log entry.',
    conditionVi: 'Lưu thành công bản ghi nhật ký hợp lệ đầu tiên.',
    conditionEn: 'Successfully saved your first valid daily log record.',
  },
  {
    id: 'special-comeback',
    shape: 'scallop',
    tone: 'emerald',
    iconKey: 'rotate-ccw',
    titleVi: 'Trở lại',
    titleEn: 'Comeback',
    hintVi: 'Quay lại ghi nhật ký sau một quãng nghỉ ít nhất 7 ngày.',
    hintEn: 'Return to logging nutrition after at least 7 missed full days.',
    conditionVi: 'Ghi nhật ký dinh dưỡng hợp lệ trở lại sau ít nhất 7 ngày trọn vẹn liên tiếp không có bản ghi.',
    conditionEn: 'Logged valid nutrition again after at least 7 consecutive full days without entries.',
  },
  {
    id: 'special-home-kitchen',
    shape: 'shield',
    tone: 'gold',
    iconKey: 'utensils',
    titleVi: 'Mở khóa bếp nhà',
    titleEn: 'Home Kitchen Unlocked',
    hintVi: 'Lưu công thức tự nấu cá nhân hoàn chỉnh đầu tiên vào kho.',
    hintEn: 'Save your first complete homemade personal recipe.',
    conditionVi: 'Đã lưu công thức tự nấu cá nhân hoàn chỉnh, hợp lệ đầu tiên.',
    conditionEn: 'Saved your first complete, valid personal homemade recipe.',
  },
  {
    id: 'special-signature-dish',
    shape: 'shield',
    tone: 'emerald',
    iconKey: 'heart',
    titleVi: 'Món ruột',
    titleEn: 'Signature Dish',
    hintVi: 'Ghi cùng một món hoặc công thức quen thuộc vào 5 bữa khác nhau.',
    hintEn: 'Log the exact same dish or recipe in 5 distinct meals.',
    conditionVi: 'Cùng một món/công thức (theo ID ổn định) xuất hiện trong ít nhất 5 bữa ăn khác nhau.',
    conditionEn: 'Same dish or recipe (by stable ID) logged in at least 5 distinct meals.',
  },
  {
    id: 'special-analyst',
    shape: 'hexagon',
    tone: 'gold',
    iconKey: 'bar-chart-3',
    titleVi: 'Nhà phân tích',
    titleEn: 'Analyst',
    hintVi: 'Xem hoặc xuất báo cáo tổng kết của một tháng đã hoàn thành.',
    hintEn: 'View or export a completed month summary with real records.',
    conditionVi: 'Đã tạo/xem báo cáo tổng kết cho tháng đã hoàn thành có dữ liệu thực tế.',
    conditionEn: 'Generated or viewed a monthly summary for a completed month with real data.',
  },
  {
    id: 'special-connected',
    shape: 'octagon',
    tone: 'emerald',
    iconKey: 'watch',
    titleVi: 'Kết nối',
    titleEn: 'Connected',
    hintVi: 'Đồng bộ thành công dữ liệu thực tế từ thiết bị kết nối.',
    hintEn: 'Complete a real data sync from a connected wearable/service.',
    conditionVi: 'Đồng bộ thành công dữ liệu thực tế từ WHOOP hoặc nguồn thiết bị kết nối.',
    conditionEn: 'Successfully synced real activity/TDEE data from WHOOP or connected tracker.',
  },
  {
    id: 'special-one-year',
    shape: 'scallop',
    tone: 'gold',
    iconKey: 'award',
    titleVi: 'Dấu mốc mới',
    titleEn: 'New Milestone',
    hintVi: 'Đồng hành cùng NutriFit tròn 1 năm kể từ ngày ghi đầu tiên.',
    hintEn: 'Reach one calendar year since your first valid log entry.',
    conditionVi: 'Tròn một năm theo lịch kể từ ngày có bản ghi nhật ký hợp lệ đầu tiên.',
    conditionEn: 'One calendar year passed since your very first valid daily log.',
  },
  {
    id: 'special-golden-moment',
    shape: 'hexagon',
    tone: 'gold',
    iconKey: 'sparkles',
    titleVi: 'Khoảnh khắc vàng',
    titleEn: 'Golden Moment',
    hintVi: 'Mở ít nhất 1 cấp ở đủ cả 4 nhóm thành tích chính.',
    hintEn: 'Unlock at least 1 level in all 4 main achievement groups.',
    conditionVi: 'Đã mở khóa ít nhất một cấp của một chuỗi trong mỗi nhóm chính (4/4 nhóm).',
    conditionEn: 'Unlocked at least one tier in every one of the 4 main achievement groups.',
  },
  {
    id: 'special-collector',
    shape: 'shield',
    tone: 'gold',
    iconKey: 'gem',
    titleVi: 'Nhà sưu tầm',
    titleEn: 'Collector',
    hintVi: 'Mở khóa cấp đầu tiên của toàn bộ 12 chuỗi huy hiệu chính.',
    hintEn: 'Unlock Level 1 across all 12 main achievement chains.',
    conditionVi: 'Đã mở khóa cấp 1 của cả 12 chuỗi huy hiệu chính.',
    conditionEn: 'Unlocked the first level of all 12 main achievement chains.',
  },
  {
    id: 'special-elite',
    shape: 'octagon',
    tone: 'gold',
    iconKey: 'star',
    titleVi: 'Tinh hoa',
    titleEn: 'Elite',
    hintVi: 'Đạt cấp cao nhất của ít nhất một chuỗi huy hiệu chính.',
    hintEn: 'Reach the maximum level of at least one main chain.',
    conditionVi: 'Đã đạt cấp tối đa của ít nhất một chuỗi trong 12 chuỗi huy hiệu chính.',
    conditionEn: 'Reached the top level of at least one of the 12 main chains.',
  },
  {
    id: 'special-complete-collection',
    shape: 'crown' as unknown as WhoopBadgeShape, // uses 'hexagon' in UI; keep valid shape on runtime below
    tone: 'gold',
    iconKey: 'crown',
    titleVi: 'Bộ sưu tập hoàn chỉnh',
    titleEn: 'Complete Collection',
    hintVi: 'Chinh phục toàn bộ 68 cấp thuộc 12 chuỗi huy hiệu chính.',
    hintEn: 'Complete all 68 tiers across the 12 main achievement chains.',
    conditionVi: 'Đã hoàn thành toàn bộ 68 cấp thuộc 12 chuỗi chính.',
    conditionEn: 'Completed all 68 tiers across the 12 main chains.',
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
  'always-moving': 1,
  'versatile-mover': 1,
  'long-distance': 1,
  'head-chef': 1,
  'flavor-library': 1,
};

/**
 * Approved specification for "Dấu chân" (Footprint) pending distance data availability approval.
 * Not activated in production registry until distance data source strategy is approved.
 */
export const FOOTPRINT_PROPOSED_CONFIG = {
  id: 'always-moving',
  titleVi: 'Dấu chân',
  titleEn: 'Footprint',
  group: 'workout' as BadgeGroupId,
  unitVi: 'km',
  unitEn: 'km',
  shortDescVi: 'Tích lũy quãng đường đi bộ và chạy bộ.',
  shortDescEn: 'Accumulate walking and running distance.',
  targets: [25, 50, 100, 250, 500, 1000] as const,
  extendedTargets: [1500, 2000, 3000, 5000] as const,
  continuationStep: 1000,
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
