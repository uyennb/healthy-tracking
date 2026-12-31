// @ts-ignore
import ExcelJS from 'exceljs/dist/exceljs.min.js';
import {
  DailyLog,
  GoalHistoryRecord,
  Language,
  UserGoals,
  UserProfile,
} from '../types/health';
import {
  calculateSummary,
  formatWorkoutDurationHMS,
  breakSeconds,
  findLatestCompletedMonthWithData,
  getCalendarPeriodBounds,
  getLocalTodayDateStr,
} from './dateUtils';
import {
  AchievementPersistedState,
  getGoalHistory,
  getStoredGoals,
  hasExplicitSavedGoals,
  recordAnalystCompletedMonthEvent,
} from './storageUtils';
import {
  computePeriodKpiStats,
  computePersonalMonthlyRecords,
  evaluateBadges,
} from './achievementBadges';
import { format, parseISO } from 'date-fns';

export interface ExcelExportOptions {
  selectedYear?: number;
  goals?: Partial<UserGoals> | null;
  goalHistory?: GoalHistoryRecord[];
  persistedState?: AchievementPersistedState;
  hasExplicitGoals?: boolean;
  todayStr?: string;
}

function formatDurationHmsFull(totalSecondsVal: number): string {
  const { hours, minutes, seconds } = breakSeconds(totalSecondsVal || 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${hours}:${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Builds the complete multi-sheet ExcelJS workbook (shared by browser export & verification tests).
 */
export async function buildHealthReportWorkbook(
  logs: DailyLog[],
  profile?: UserProfile,
  language: Language = 'vi',
  options?: ExcelExportOptions
) {
  const isVi = language === 'vi';
  const safeLogs = logs || [];
  const summary = calculateSummary(safeLogs);
  const now = new Date();
  const dateExportStr = format(now, 'yyyy-MM-dd');

  // Calculate date range from logs
  let dateRangeStr = isVi ? 'Chưa có dữ liệu' : 'No data recorded';
  if (safeLogs.length > 0) {
    const sortedDates = [...safeLogs].map(l => l.date).filter(Boolean).sort();
    let earliest = sortedDates[0];
    let latest = sortedDates[sortedDates.length - 1];
    try {
      earliest = format(parseISO(earliest), 'dd/MM/yyyy');
      latest = format(parseISO(latest), 'dd/MM/yyyy');
    } catch {}
    dateRangeStr = earliest === latest ? earliest : `${earliest} - ${latest}`;
  }

  const WorkbookClass = (ExcelJS as any).Workbook || (ExcelJS as any).default?.Workbook || (ExcelJS as any).default || ExcelJS;
  const workbook = new WorkbookClass();
  workbook.creator = 'NutriFit Health Tracker';
  workbook.lastModifiedBy = 'NutriFit';
  workbook.created = now;
  workbook.modified = now;

  // ---------------------------------------------------------
  // SHEET 1: Health Summary
  // ---------------------------------------------------------
  const summarySheet = workbook.addWorksheet('Health Summary', {
    views: [{ showGridLines: true }],
  });

  // Sheet 1 Column widths
  summarySheet.columns = [
    { width: 4 },  // Margin column A
    { width: 36 }, // Column B - Indicator / Metric name
    { width: 24 }, // Column C - Value
    { width: 18 }, // Column D - Unit
    { width: 34 }, // Column E - Notes / Evaluation
  ];

  // Title Banner
  summarySheet.mergeCells('B2:E2');
  const titleCell = summarySheet.getCell('B2');
  titleCell.value = 'HEALTH TRACKING REPORT';
  titleCell.font = { name: 'Arial', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0F766E' }, // Teal 700
  };
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
  summarySheet.getRow(2).height = 38;

  // Subtitle / App branding
  summarySheet.mergeCells('B3:E3');
  const subCell = summarySheet.getCell('B3');
  subCell.value = isVi
    ? `NutriFit Health Tracker • Ngày xuất: ${format(now, 'dd/MM/yyyy HH:mm')}`
    : `NutriFit Health Tracker • Exported: ${format(now, 'yyyy-MM-dd HH:mm')}`;
  subCell.font = { name: 'Arial', size: 10, italic: true, color: { argb: 'FF475569' } };
  subCell.alignment = { vertical: 'middle', horizontal: 'center' };
  summarySheet.getRow(3).height = 20;

  // Section 1: User Profile (if available)
  let currentRow = 5;
  summarySheet.mergeCells(`B${currentRow}:E${currentRow}`);
  const profHeader = summarySheet.getCell(`B${currentRow}`);
  profHeader.value = isVi ? '1. THÔNG TIN HỒ SƠ NGƯỜI DÙNG' : '1. USER PROFILE INFORMATION';
  profHeader.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FF0F172A' } };
  profHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
  summarySheet.getRow(currentRow).height = 24;
  currentRow++;

  const profileRows = [
    [isVi ? 'Họ và tên' : 'Full Name', profile?.name || 'Bảo Uyên', '', ''],
    [isVi ? 'Giới tính' : 'Gender', profile?.gender === 'female' ? (isVi ? 'Nữ' : 'Female') : (isVi ? 'Nam' : 'Male'), '', ''],
    [isVi ? 'Chiều cao' : 'Height', profile?.height || 162, 'cm', ''],
    [isVi ? 'Cân nặng' : 'Weight', profile?.weight || 54, 'kg', ''],
  ];

  profileRows.forEach(row => {
    const r = summarySheet.getRow(currentRow);
    r.getCell(2).value = row[0];
    r.getCell(3).value = row[1];
    r.getCell(4).value = row[2];
    r.getCell(5).value = row[3];
    r.getCell(2).font = { name: 'Arial', size: 10, color: { argb: 'FF334155' } };
    r.getCell(3).font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    r.getCell(4).font = { name: 'Arial', size: 9, color: { argb: 'FF64748B' } };
    currentRow++;
  });

  currentRow++; // blank line

  // Section 2: Overall Period Summary
  summarySheet.mergeCells(`B${currentRow}:E${currentRow}`);
  const statsHeader = summarySheet.getCell(`B${currentRow}`);
  statsHeader.value = isVi ? '2. TỔNG QUAN CHỈ SỐ SỨC KHỎE TRUNG BÌNH' : '2. AVERAGE HEALTH & FITNESS METRICS';
  statsHeader.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FF0F172A' } };
  statsHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
  summarySheet.getRow(currentRow).height = 24;
  currentRow++;

  // Table Headers
  const tableHeaderRow = summarySheet.getRow(currentRow);
  tableHeaderRow.values = [
    '',
    isVi ? 'Chỉ Số Sức Khỏe' : 'Health Metric',
    isVi ? 'Giá Trị' : 'Value',
    isVi ? 'Đơn Vị' : 'Unit',
    isVi ? 'Đánh Giá / Trạng Thái' : 'Status / Evaluation',
  ];
  for (let c = 2; c <= 5; c++) {
    const cell = tableHeaderRow.getCell(c);
    cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF334155' } };
    cell.alignment = { vertical: 'middle', horizontal: c === 2 ? 'left' : 'center' };
  }
  tableHeaderRow.height = 26;
  currentRow++;

  const isDeficit = summary.avgDeficit <= 0;
  const balanceEval = isDeficit
    ? (isVi ? `Thâm hụt -${Math.abs(summary.avgDeficit)} kcal (Giảm cân/Siết mỡ)` : `Deficit -${Math.abs(summary.avgDeficit)} kcal (Fat loss)`)
    : (isVi ? `Dư thừa +${summary.avgDeficit} kcal (Tăng cân/Dư calo)` : `Surplus +${summary.avgDeficit} kcal (Weight gain)`);

  const summaryData = [
    {
      metric: isVi ? 'Khoảng ngày có dữ liệu' : 'Tracked Date Range',
      val: dateRangeStr,
      unit: isVi ? 'thời gian' : 'period',
      eval: isVi ? `${summary.totalDays} ngày được ghi nhận` : `${summary.totalDays} days recorded`,
      numFormat: undefined,
    },
    {
      metric: isVi ? 'Số ngày có dữ liệu' : 'Total Recorded Days',
      val: summary.totalDays,
      unit: isVi ? 'ngày' : 'days',
      eval: isVi ? `Tổng số ngày theo dõi` : `Total tracked days`,
      numFormat: '#,##0',
    },
    {
      metric: isVi ? 'Calorie Intake trung bình' : 'Average Calorie Intake',
      val: summary.avgCaloIn,
      unit: 'kcal / ' + (isVi ? 'ngày' : 'day'),
      eval: isVi ? 'Năng lượng hấp thụ hàng ngày' : 'Daily caloric intake',
      numFormat: '#,##0',
    },
    {
      metric: isVi ? 'TDEE trung bình' : 'Average TDEE (Calo Out)',
      val: summary.avgCaloOut,
      unit: 'kcal / ' + (isVi ? 'ngày' : 'day'),
      eval: isVi ? 'Tổng năng lượng tiêu thụ hàng ngày' : 'Daily total energy expenditure',
      numFormat: '#,##0',
    },
    {
      metric: isVi ? 'Calorie Balance trung bình' : 'Average Calorie Balance (Net)',
      val: summary.avgDeficit,
      unit: 'kcal / ' + (isVi ? 'ngày' : 'day'),
      eval: balanceEval,
      numFormat: '+#,##0;-#,##0;0',
    },
    {
      metric: isVi ? 'Protein trung bình (Đạm)' : 'Average Protein',
      val: summary.avgProtein,
      unit: 'g / ' + (isVi ? 'ngày' : 'day'),
      eval: isVi ? 'Hỗ trợ duy trì & xây dựng cơ' : 'Muscle maintenance & recovery',
      numFormat: '#,##0',
    },
    {
      metric: isVi ? 'Carbs trung bình (Tinh bột)' : 'Average Carbohydrates',
      val: summary.avgCarbs,
      unit: 'g / ' + (isVi ? 'ngày' : 'day'),
      eval: isVi ? 'Nguồn năng lượng chính' : 'Primary energy source',
      numFormat: '#,##0',
    },
    {
      metric: isVi ? 'Fat trung bình (Chất béo)' : 'Average Fats',
      val: summary.avgFats,
      unit: 'g / ' + (isVi ? 'ngày' : 'day'),
      eval: isVi ? 'Chất béo thiết yếu cho cơ thể' : 'Essential dietary lipids',
      numFormat: '#,##0',
    },
    {
      metric: isVi ? 'Fiber trung bình (Chất xơ)' : 'Average Dietary Fiber',
      val: summary.avgFiber,
      unit: 'g / ' + (isVi ? 'ngày' : 'day'),
      eval: isVi ? 'Hỗ trợ hệ tiêu hóa khỏe mạnh' : 'Digestive health support',
      numFormat: '#,##0',
    },
    {
      metric: isVi ? 'Workout Duration trung bình' : 'Average Workout Duration',
      val: formatDurationHmsFull(summary.avgWorkoutDuration),
      unit: 'H:MM:SS',
      eval: isVi ? `Tổng: ${formatDurationHmsFull(summary.totalWorkoutDuration)}` : `Total: ${formatDurationHmsFull(summary.totalWorkoutDuration)}`,
      numFormat: undefined,
    },
    {
      metric: isVi ? 'Exercise Burn trung bình' : 'Average Exercise Burn',
      val: summary.avgWorkoutCalo,
      unit: 'kcal / ' + (isVi ? 'ngày' : 'day'),
      eval: isVi ? `Tổng đốt: ${summary.totalWorkoutCalo.toLocaleString()} kcal` : `Total burned: ${summary.totalWorkoutCalo.toLocaleString()} kcal`,
      numFormat: '#,##0',
    },
  ];

  summaryData.forEach((item, idx) => {
    const r = summarySheet.getRow(currentRow);
    r.getCell(2).value = item.metric;
    r.getCell(3).value = item.val;
    r.getCell(4).value = item.unit;
    r.getCell(5).value = item.eval;

    const isEven = idx % 2 === 0;
    const bgArgb = isEven ? 'FFFFFFFF' : 'FFF8FAFC';

    for (let c = 2; c <= 5; c++) {
      const cell = r.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgArgb } };
      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };
    }

    r.getCell(2).font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF1E293B' } };
    r.getCell(3).font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF0F766E' } };
    r.getCell(3).alignment = { vertical: 'middle', horizontal: 'center' };
    if (item.numFormat) {
      r.getCell(3).numFmt = item.numFormat;
    }
    r.getCell(4).font = { name: 'Arial', size: 9, color: { argb: 'FF64748B' } };
    r.getCell(4).alignment = { vertical: 'middle', horizontal: 'center' };
    r.getCell(5).font = { name: 'Arial', size: 9, color: { argb: 'FF334155' } };

    r.height = 24;
    currentRow++;
  });

  // ---------------------------------------------------------
  // SHEET 2: Detailed Data
  // ---------------------------------------------------------
  const detailSheet = workbook.addWorksheet('Detailed Data', {
    views: [
      {
        state: 'frozen',
        xSplit: 0,
        ySplit: 2, // Freeze top 2 rows (banner & table header)
        showGridLines: true,
      },
    ],
  });

  // Column definitions with sensible widths
  detailSheet.columns = [
    { key: 'date', width: 14 },
    { key: 'caloIn', width: 18 },
    { key: 'caloOut', width: 16 },
    { key: 'deficit', width: 18 },
    { key: 'protein', width: 14 },
    { key: 'carbs', width: 14 },
    { key: 'fats', width: 14 },
    { key: 'fiber', width: 14 },
    { key: 'workout', width: 16 },
    { key: 'workoutCalo', width: 16 },
    { key: 'note', width: 32 },
  ];

  // Top Banner Row
  detailSheet.mergeCells('A1:K1');
  const detailBanner = detailSheet.getCell('A1');
  detailBanner.value = isVi ? 'BẢNG DỮ LIỆU SỨC KHỎE CHI TIẾT THEO NGÀY' : 'DETAILED DAILY HEALTH & NUTRITION LOGS';
  detailBanner.font = { name: 'Arial', size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
  detailBanner.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };
  detailBanner.alignment = { vertical: 'middle', horizontal: 'center' };
  detailSheet.getRow(1).height = 30;

  // Table Headers
  const detailHeaderRow = detailSheet.getRow(2);
  detailHeaderRow.values = [
    isVi ? 'Date (Ngày)' : 'Date',
    isVi ? 'Calorie Intake (kcal)' : 'Calorie Intake (kcal)',
    isVi ? 'TDEE (kcal)' : 'TDEE (kcal)',
    isVi ? 'Calorie Balance (kcal)' : 'Calorie Balance (kcal)',
    isVi ? 'Protein (g)' : 'Protein (g)',
    isVi ? 'Carbs (g)' : 'Carbs (g)',
    isVi ? 'Fat (g)' : 'Fat (g)',
    isVi ? 'Fiber (g)' : 'Fiber (g)',
    isVi ? 'Workout' : 'Workout',
    isVi ? 'Exercise Burn (kcal)' : 'Exercise Burn (kcal)',
    isVi ? 'Note' : 'Note',
  ];

  for (let c = 1; c <= 11; c++) {
    const cell = detailHeaderRow.getCell(c);
    cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } }; // Slate 800
    cell.alignment = { vertical: 'middle', horizontal: c === 1 ? 'center' : c === 11 ? 'left' : 'right' };
  }
  detailHeaderRow.height = 28;

  // Enable AutoFilter on header row
  detailSheet.autoFilter = {
    from: { row: 2, column: 1 },
    to: { row: 2, column: 11 },
  };

  // Sort logs descending (newest first)
  const sortedLogs = [...safeLogs].sort((a, b) => String(b.date).localeCompare(String(a.date)));

  sortedLogs.forEach((log, index) => {
    const deficit = log.caloIn - log.caloOut;
    const rowNum = index + 3;
    const row = detailSheet.getRow(rowNum);

    let dateFormatted = log.date;
    try {
      dateFormatted = format(parseISO(log.date), 'dd/MM/yyyy');
    } catch {}

    row.values = [
      dateFormatted,
      log.caloIn,
      log.caloOut,
      deficit,
      log.protein,
      log.carbs,
      log.fats,
      log.fiber,
      formatDurationHmsFull(log.workoutDuration),
      log.workoutCalo,
      log.note || '',
    ];

    const isEven = index % 2 === 0;
    const bgArgb = isEven ? 'FFFFFFFF' : 'FFF8FAFC';

    for (let c = 1; c <= 11; c++) {
      const cell = row.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgArgb } };
      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };
      cell.font = { name: 'Arial', size: 9.5, color: { argb: 'FF334155' } };
      cell.alignment = { vertical: 'middle', horizontal: c === 1 ? 'center' : c === 11 ? 'left' : 'right' };
    }

    // Number formats
    row.getCell(2).numFmt = '#,##0'; // CaloIn
    row.getCell(3).numFmt = '#,##0'; // TDEE (CaloOut)
    row.getCell(4).numFmt = '+#,##0;-#,##0;0'; // Calorie Balance (Deficit)
    row.getCell(5).numFmt = '#,##0'; // Protein
    row.getCell(6).numFmt = '#,##0'; // Carbs
    row.getCell(7).numFmt = '#,##0'; // Fats
    row.getCell(8).numFmt = '#,##0'; // Fiber
    row.getCell(10).numFmt = '#,##0'; // WorkoutCalo (Exercise Burn)

    // Highlight specific key columns
    row.getCell(2).font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FF4338CA' } }; // Indigo
    row.getCell(3).font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FFE11D48' } }; // Rose
    row.getCell(9).font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FF7E22CE' } }; // Purple

    // Color code Net Deficit: negative (deficit) = emerald green, positive (surplus) = amber
    if (deficit <= 0) {
      row.getCell(4).font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FF047857' } }; // Emerald
    } else {
      row.getCell(4).font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FFB45309' } }; // Amber
    }

    row.height = 22;
  });

  // Resolve shared goals/history/today contexts cleanly (browser-safe and unit-test safe)
  const effectiveTodayStr = options?.todayStr ?? getLocalTodayDateStr(now);
  const effectiveGoals =
    options?.goals !== undefined
      ? options.goals
      : typeof localStorage !== 'undefined' && hasExplicitSavedGoals()
      ? getStoredGoals()
      : null;
  const effectiveGoalHistory =
    options?.goalHistory ??
    (typeof localStorage !== 'undefined' ? getGoalHistory() : []);
  const effectiveHasExplicitGoals =
    options?.hasExplicitGoals ?? Boolean(effectiveGoals || effectiveGoalHistory.length > 0);

  const activeYears = safeLogs
    .filter(l => l && !l.deletedAt && /^\d{4}-\d{2}-\d{2}$/.test(l.date))
    .map(l => Number(l.date.slice(0, 4)))
    .filter(y => Number.isFinite(y));
  const targetYear =
    options?.selectedYear ??
    (activeYears.length > 0 ? Math.max(...activeYears) : now.getFullYear());

  // ---------------------------------------------------------
  // SHEET 3: Tổng kết năm (4 KPIs + monthly breakdown)
  // ---------------------------------------------------------
  const yearlySheetName = isVi ? 'Tổng kết năm' : 'Yearly Summary';
  const yearlySheet = workbook.addWorksheet(yearlySheetName, {
    views: [{ showGridLines: true }],
  });
  yearlySheet.columns = [
    { width: 22 },
    { width: 22 },
    { width: 16 },
    { width: 20 },
    { width: 26 },
  ];

  yearlySheet.mergeCells('A1:E1');
  const yBanner = yearlySheet.getCell('A1');
  yBanner.value = isVi
    ? `TỔNG KẾT NĂM ${targetYear} (4 CHỈ SỐ CHÍNH)`
    : `${targetYear} YEARLY SUMMARY (4 CORE KPIS)`;
  yBanner.font = { name: 'Arial', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
  yBanner.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };
  yBanner.alignment = { vertical: 'middle', horizontal: 'center' };
  yearlySheet.getRow(1).height = 30;

  const yearBounds = getCalendarPeriodBounds('year', 0, new Date(targetYear, 0, 15));
  const yearKpi = computePeriodKpiStats({
    logs: safeLogs,
    startDate: yearBounds.startDate,
    endDateExclusive: yearBounds.endDateExclusive,
    goals: effectiveGoals,
    goalHistory: effectiveGoalHistory,
    hasExplicitGoals: effectiveHasExplicitGoals,
    language,
    todayStr: effectiveTodayStr,
  });

  const yKpiHeaderRow = yearlySheet.getRow(3);
  yKpiHeaderRow.values = [
    isVi ? 'Kỳ' : 'Period',
    isVi ? 'Thời gian vận động' : 'Activity Time',
    isVi ? 'Bữa tự nấu' : 'Home Cooked',
    isVi ? 'Calo tập luyện (kcal)' : 'Workout Burn (kcal)',
    isVi ? 'Ngày cân đối 4 nhóm chất' : 'Balanced Macro Days',
  ];
  for (let c = 1; c <= 5; c++) {
    const cell = yKpiHeaderRow.getCell(c);
    cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    cell.alignment = { vertical: 'middle', horizontal: c === 1 ? 'left' : 'center' };
  }
  yKpiHeaderRow.height = 24;

  const formatKpiRow = (label: string, kpi: ReturnType<typeof computePeriodKpiStats>) => [
    label,
    kpi.workoutDurationFormatted,
    kpi.homeCookedMealsCount,
    kpi.workoutCaloStatus === 'missing' || kpi.workoutCaloTotal === null
      ? isVi
        ? 'Thiếu dữ liệu'
        : 'Missing data'
      : kpi.workoutCaloStatus === 'partial'
      ? `${kpi.workoutCaloTotal} (${isVi ? `thiếu ${kpi.workoutCaloMissingCount}` : `missing ${kpi.workoutCaloMissingCount}`})`
      : kpi.workoutCaloTotal,
    !kpi.balancedMacroDaysConfigured
      ? isVi
        ? 'Chưa thiết lập'
        : 'Unconfigured'
      : kpi.balancedMacroDaysCount,
  ];

  const yTotalRow = yearlySheet.getRow(4);
  yTotalRow.values = formatKpiRow(
    isVi ? `Cả năm ${targetYear}` : `Full Year ${targetYear}`,
    yearKpi
  );
  for (let c = 1; c <= 5; c++) {
    const cell = yTotalRow.getCell(c);
    cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF0F766E' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFCCFBF1' } };
    cell.alignment = { vertical: 'middle', horizontal: c === 1 ? 'left' : 'center' };
  }
  yTotalRow.height = 24;

  for (let monthIdx = 0; monthIdx < 12; monthIdx += 1) {
    const mBounds = getCalendarPeriodBounds('month', 0, new Date(targetYear, monthIdx, 15));
    const mKpi = computePeriodKpiStats({
      logs: safeLogs,
      startDate: mBounds.startDate,
      endDateExclusive: mBounds.endDateExclusive,
      goals: effectiveGoals,
      goalHistory: effectiveGoalHistory,
      hasExplicitGoals: effectiveHasExplicitGoals,
      language,
      todayStr: effectiveTodayStr,
    });
    const mRow = yearlySheet.getRow(5 + monthIdx);
    mRow.values = formatKpiRow(
      isVi ? mBounds.labelVi : mBounds.labelEn,
      mKpi
    );
    const bg = monthIdx % 2 === 0 ? 'FFFFFFFF' : 'FFF8FAFC';
    for (let c = 1; c <= 5; c++) {
      const cell = mRow.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.border = { bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } } };
      cell.font = { name: 'Arial', size: 9.5, color: { argb: 'FF334155' } };
      cell.alignment = { vertical: 'middle', horizontal: c === 1 ? 'left' : 'center' };
    }
    mRow.height = 20;
  }

  // ---------------------------------------------------------
  // SHEET 4: Thành tích (Base + Extended + Special, no fake dates)
  // ---------------------------------------------------------
  const badgeSummary = evaluateBadges({
    logs: safeLogs,
    profile,
    goals: effectiveGoals,
    goalHistory: effectiveGoalHistory,
    persistedState: options?.persistedState,
    language,
    todayStr: effectiveTodayStr,
    persistState: false,
    hasExplicitGoals: effectiveHasExplicitGoals,
  });

  const achSheetName = isVi ? 'Thành tích' : 'Achievements';
  const achSheet = workbook.addWorksheet(achSheetName, {
    views: [{ state: 'frozen', xSplit: 0, ySplit: 2, showGridLines: true }],
  });
  achSheet.columns = [
    { width: 16 },
    { width: 28 },
    { width: 22 },
    { width: 20 },
    { width: 20 },
    { width: 20 },
    { width: 16 },
  ];

  achSheet.mergeCells('A1:G1');
  const achBanner = achSheet.getCell('A1');
  const achCountsText =
    badgeSummary.unlockedExtendedCount > 0
      ? `${badgeSummary.unlockedBaseCount}/${badgeSummary.totalCount} ${isVi ? 'mốc gốc' : 'base'} · +${badgeSummary.unlockedExtendedCount} ${isVi ? 'mốc mở rộng' : 'extended'}`
      : `${badgeSummary.unlockedBaseCount}/${badgeSummary.totalCount} ${isVi ? 'mốc gốc' : 'base'}`;
  achBanner.value = isVi
    ? `THÀNH TÍCH & HUY HIỆU (${achCountsText})`
    : `ACHIEVEMENTS & MILESTONES (${achCountsText})`;
  achBanner.font = { name: 'Arial', size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
  achBanner.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };
  achBanner.alignment = { vertical: 'middle', horizontal: 'center' };
  achSheet.getRow(1).height = 30;

  const achHeader = achSheet.getRow(2);
  achHeader.values = [
    isVi ? 'Loại' : 'Type',
    isVi ? 'Tên chuỗi / Huy hiệu' : 'Chain / Badge Title',
    isVi ? 'Mốc đã mở cao nhất' : 'Highest Unlocked',
    isVi ? 'Tiến độ thực tế' : 'Actual Progress',
    isVi ? 'Mốc kế tiếp' : 'Next Milestone',
    isVi ? 'Ngày đạt xác thực' : 'Verified Date',
    'Visual Grade',
  ];
  for (let c = 1; c <= 7; c++) {
    const cell = achHeader.getCell(c);
    cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    cell.alignment = { vertical: 'middle', horizontal: c === 2 ? 'left' : 'center' };
  }
  achHeader.height = 24;

  const achRows: Array<[string, string, string, string, string, string, string]> = [];
  for (const chain of badgeSummary.chains) {
    const highestStr =
      chain.highestUnlockedLevel > 0
        ? `${chain.highestUnlockedMilestone} ${chain.unitLabel}`
        : isVi
        ? 'Chưa mở'
        : 'Locked';
    const progressStr =
      chain.currentDisplayValue === '—'
        ? isVi
          ? 'Chưa có dữ liệu quãng đường'
          : 'No distance data'
        : `${chain.currentDisplayValue} ${chain.unitLabel}`;
    const nextStr = chain.isCompleted
      ? isVi
        ? 'Hoàn thành'
        : 'Completed'
      : chain.nextTier
      ? `${chain.nextTier.target} ${chain.unitLabel}`
      : '—';
    const verifiedDateStr = chain.currentBadge?.unlocked && chain.currentBadge.unlockedDate
      ? chain.currentBadge.unlockedDate.split('-').reverse().join('/')
      : chain.currentBadge?.unlocked
      ? isVi
        ? 'Ghi nhận cũ'
        : 'Backfilled'
      : '—';
    const gradeStr =
      chain.highestUnlockedLevel > 0
        ? `${isVi ? 'Cấp' : 'Grade'} ${chain.currentBadge.visualGrade ?? Math.min(6, chain.highestUnlockedLevel)}`
        : '—';

    achRows.push([
      isVi ? 'Cơ bản' : 'Base',
      chain.title,
      highestStr,
      progressStr,
      nextStr,
      verifiedDateStr,
      gradeStr,
    ]);

    for (const ext of chain.extendedTiers.filter(t => t.unlocked)) {
      achRows.push([
        isVi ? 'Mở rộng' : 'Extended',
        `${chain.title} (${ext.target} ${chain.unitLabel})`,
        `${ext.target} ${chain.unitLabel}`,
        progressStr,
        chain.nextTier ? `${chain.nextTier.target} ${chain.unitLabel}` : '—',
        ext.unlockedDate
          ? ext.unlockedDate.split('-').reverse().join('/')
          : isVi
          ? 'Ghi nhận cũ'
          : 'Backfilled',
        `${isVi ? 'Cấp' : 'Grade'} ${ext.visualGrade ?? chain.maxBaseLevel}`,
      ]);
    }
  }

  for (const spec of badgeSummary.specialBadges) {
    achRows.push([
      isVi ? 'Đặc biệt' : 'Special',
      spec.title,
      spec.unlocked ? (isVi ? 'Đã mở' : 'Unlocked') : isVi ? 'Chưa mở' : 'Locked',
      spec.unlocked ? '1/1' : '0/1',
      '—',
      spec.unlocked && spec.unlockedDate
        ? spec.unlockedDate.split('-').reverse().join('/')
        : spec.unlocked
        ? isVi
          ? 'Ghi nhận cũ'
          : 'Backfilled'
        : '—',
      spec.unlocked ? `${isVi ? 'Cấp' : 'Grade'} ${spec.visualGrade ?? 5}` : '—',
    ]);
  }

  achRows.forEach((vals, idx) => {
    const r = achSheet.getRow(3 + idx);
    r.values = vals;
    const bg = idx % 2 === 0 ? 'FFFFFFFF' : 'FFF8FAFC';
    for (let c = 1; c <= 7; c++) {
      const cell = r.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.border = { bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } } };
      cell.font = { name: 'Arial', size: 9.5, color: { argb: 'FF334155' } };
      cell.alignment = { vertical: 'middle', horizontal: c === 2 ? 'left' : 'center' };
    }
    r.height = 20;
  });

  // ---------------------------------------------------------
  // SHEET 5: Kỷ lục cá nhân (Lifetime monthly bests)
  // ---------------------------------------------------------
  const records = computePersonalMonthlyRecords({
    logs: safeLogs,
    goals: effectiveGoals,
    goalHistory: effectiveGoalHistory,
    hasExplicitGoals: effectiveHasExplicitGoals,
    todayStr: effectiveTodayStr,
  });

  const recSheetName = isVi ? 'Kỷ lục cá nhân' : 'Personal Records';
  const recSheet = workbook.addWorksheet(recSheetName, {
    views: [{ showGridLines: true }],
  });
  recSheet.columns = [
    { width: 30 },
    { width: 16 },
    { width: 16 },
    { width: 22 },
  ];

  recSheet.mergeCells('A1:D1');
  const recBanner = recSheet.getCell('A1');
  recBanner.value = isVi ? 'KỶ LỤC CÁ NHÂN THEO THÁNG' : 'LIFETIME MONTHLY PERSONAL RECORDS';
  recBanner.font = { name: 'Arial', size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
  recBanner.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };
  recBanner.alignment = { vertical: 'middle', horizontal: 'center' };
  recSheet.getRow(1).height = 30;

  const recHeader = recSheet.getRow(2);
  recHeader.values = [
    isVi ? 'Tên kỷ lục' : 'Record',
    isVi ? 'Giá trị' : 'Value',
    isVi ? 'Đơn vị' : 'Unit',
    isVi ? 'Tháng / Năm' : 'Month / Year',
  ];
  for (let c = 1; c <= 4; c++) {
    const cell = recHeader.getCell(c);
    cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    cell.alignment = { vertical: 'middle', horizontal: c === 1 ? 'left' : 'center' };
  }
  recHeader.height = 24;

  if (records.length === 0) {
    const emptyRow = recSheet.getRow(3);
    emptyRow.values = [
      isVi ? 'Chưa có kỷ lục hợp lệ từ dữ liệu thực tế' : 'No lifetime records yet',
      '—',
      '—',
      '—',
    ];
    emptyRow.height = 22;
  } else {
    records.forEach((rec, idx) => {
      const r = recSheet.getRow(3 + idx);
      r.values = [
        isVi ? rec.labelVi : rec.labelEn,
        rec.value,
        isVi ? rec.unitVi : rec.unitEn,
        isVi ? rec.monthLabelVi : rec.monthLabelEn,
      ];
      const bg = idx % 2 === 0 ? 'FFFFFFFF' : 'FFF8FAFC';
      for (let c = 1; c <= 4; c++) {
        const cell = r.getCell(c);
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
        cell.border = { bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } } };
        cell.font = { name: 'Arial', size: 9.5, color: { argb: 'FF334155' } };
        cell.alignment = { vertical: 'middle', horizontal: c === 1 ? 'left' : 'center' };
      }
      r.getCell(2).numFmt = '#,##0';
      r.height = 22;
    });
  }

  return { workbook, dateExportStr };
}

/**
 * Export health data to a professionally formatted Excel (.xlsx) report
 */
export async function exportHealthReportToExcel(
  logs: DailyLog[],
  profile?: UserProfile,
  language: Language = 'vi',
  options?: ExcelExportOptions
): Promise<void> {
  const safeLogs = logs || [];
  const { workbook, dateExportStr } = await buildHealthReportWorkbook(
    safeLogs,
    profile,
    language,
    options
  );

  // Export to buffer & trigger browser download or mobile share
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  const completedMonth = findLatestCompletedMonthWithData(
    safeLogs.filter(l => !l.deletedAt)
  );

  const fileName = `Health_Tracking_Report_${dateExportStr}.xlsx`;

  // Try Web Share API with File if supported (e.g. iOS Safari / PWA / Android)
  if (typeof navigator !== 'undefined' && typeof window !== 'undefined') {
    try {
      const file = new File([blob], fileName, {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        lastModified: Date.now(),
      });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: fileName,
        });
        if (completedMonth && completedMonth.daysCount > 0) {
          recordAnalystCompletedMonthEvent(completedMonth.monthKey);
        }
        return;
      }
    } catch (shareErr: any) {
      if (shareErr?.name === 'AbortError') {
        // User cancelled share dialog — do NOT count aborted share as completed export
        return;
      }
      console.warn('Web Share API error, falling back to anchor download:', shareErr);
    }
  }

  // Fallback: Standard browser download via anchor
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.style.display = 'none';
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  if (completedMonth && completedMonth.daysCount > 0) {
    recordAnalystCompletedMonthEvent(completedMonth.monthKey);
  }

  // Safe delayed cleanup - do NOT revoke immediately!
  setTimeout(() => {
    try {
      window.URL.revokeObjectURL(url);
    } catch {}
  }, 60000);
}
