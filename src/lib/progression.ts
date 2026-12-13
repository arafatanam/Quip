// XP, levels and streak rules.

export const MAX_LEVEL = 30;

/** XP needed to clear a given level. */
export function xpForLevel(level: number): number {
  if (level <= 10) return 100;
  if (level <= 20) return 200;
  return 300;
}

/** Level and progress inside the level from total XP. */
export function levelFromXp(xpTotal: number) {
  let level = 1;
  let remaining = xpTotal;
  while (level < MAX_LEVEL && remaining >= xpForLevel(level)) {
    remaining -= xpForLevel(level);
    level++;
  }
  return { level, intoLevel: remaining, needed: xpForLevel(level) };
}

export function xpForRound(overall: number, personalBest: boolean): number {
  return 10 + Math.round(overall / 5) + (personalBest ? 5 : 0);
}

/** YYYY-MM-DD for a timezone. */
export function localDate(tz: string, d = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
}

/** ISO week key like 2026-W50, used to refill the weekly streak freeze. */
export function isoWeek(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00Z");
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((d.getTime() - yearStart) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

/**
 * Streak update when the daily goal is met today.
 * Premium users get 1 freeze per week that covers a single missed day.
 */
export function nextStreak(opts: {
  streak: number;
  lastGoalDate: string | null;
  today: string;
  premium: boolean;
  freezesLeft: number;
}) {
  const { streak, lastGoalDate, today, premium, freezesLeft } = opts;
  if (lastGoalDate === today) return { streak, usedFreeze: false };
  if (!lastGoalDate) return { streak: 1, usedFreeze: false };
  const gap = daysBetween(lastGoalDate, today);
  if (gap === 1) return { streak: streak + 1, usedFreeze: false };
  if (gap === 2 && premium && freezesLeft > 0) return { streak: streak + 1, usedFreeze: true };
  return { streak: 1, usedFreeze: false };
}

/** Is the streak still alive as of today (for display)? */
export function liveStreak(streak: number, lastGoalDate: string | null, today: string, premium: boolean, freezesLeft: number) {
  if (!lastGoalDate) return 0;
  const gap = daysBetween(lastGoalDate, today);
  if (gap <= 1) return streak;
  if (gap === 2 && premium && freezesLeft > 0) return streak;
  return 0;
}
