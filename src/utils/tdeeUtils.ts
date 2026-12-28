import { UserProfile } from '../types/health';
import { differenceInYears, parseISO } from 'date-fns';

export interface RealtimeTdeeEstimate {
  bmr: number;
  fullDayBaselineTdee: number;
  realtimeBaselineTdee: number;
  realtimeTdee: number;
  elapsedFraction: number;
  timeLabel: string;
}

/**
 * Estimates daily BMR (Mifflin-St Jeor) and real-time cumulative TDEE up to `now`.
 * Keeps stored DailyLog records unchanged while giving live Today progress & demos
 * realistic time-of-day energy expenditure.
 */
export function estimateRealtimeTdee(
  profile?: Partial<UserProfile> | null,
  workoutCalo = 0,
  now: Date = new Date()
): RealtimeTdeeEstimate {
  const weight = profile?.weight && profile.weight > 0 ? profile.weight : 56;
  const height = profile?.height && profile.height > 0 ? profile.height : 165;

  let age = 30;
  if (profile?.birthDate) {
    try {
      const parsedAge = differenceInYears(now, parseISO(profile.birthDate));
      if (parsedAge >= 12 && parsedAge <= 100) {
        age = parsedAge;
      }
    } catch {
      // Fallback to default age
    }
  }

  const genderOffset =
    profile?.gender === 'male' ? 5 : profile?.gender === 'female' ? -161 : -78;

  const rawBmr = 10 * weight + 6.25 * height - 5 * age + genderOffset;
  const bmr = Math.max(1000, Math.round(rawBmr));
  // Baseline non-exercise daily TDEE multiplier (~1.35 sedentary/light movement)
  const fullDayBaselineTdee = Math.round(bmr * 1.35);

  const secondsElapsed =
    now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  // Clamp at >= 0.04 (~1h worth) so midnight renders cleanly without 0-division
  const elapsedFraction = Math.min(1, Math.max(0.04, secondsElapsed / 86400));

  const realtimeBaselineTdee = Math.round(fullDayBaselineTdee * elapsedFraction);
  const safeWorkoutCalo = Math.max(0, Math.round(workoutCalo || 0));
  const realtimeTdee = realtimeBaselineTdee + safeWorkoutCalo;

  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');

  return {
    bmr,
    fullDayBaselineTdee,
    realtimeBaselineTdee,
    realtimeTdee,
    elapsedFraction,
    timeLabel: `${hh}:${mm}`,
  };
}
