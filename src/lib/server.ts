// Server helpers: env access, guest identity, state loading.
import "server-only";
import { cookies } from "next/headers";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { levelFromXp, liveStreak, localDate, isoWeek } from "./progression";
import type { GoalId } from "./games";

const COOKIE = "quip_uid";

export async function env(): Promise<CloudflareEnv> {
  const ctx = await getCloudflareContext({ async: true });
  return ctx.env as CloudflareEnv;
}

/** Returns the guest user id, creating the user + cookie on first visit. */
export async function getUserId(): Promise<string> {
  const store = await cookies();
  const { DB } = await env();
  let id = store.get(COOKIE)?.value;
  if (id) {
    const row = await DB.prepare("SELECT id FROM users WHERE id = ?").bind(id).first();
    if (row) return id;
  }
  id = crypto.randomUUID();
  await DB.batch([
    DB.prepare("INSERT INTO users (id) VALUES (?)").bind(id),
    DB.prepare("INSERT INTO progress (user_id) VALUES (?)").bind(id),
  ]);
  store.set(COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: true,
    path: "/",
    maxAge: 60 * 60 * 24 * 400,
  });
  return id;
}

export interface Profile {
  goal: GoalId;
  contexts: string[];
  self_rating: number;
  pain_points: string[];
  daily_goal: number;
  timezone: string;
}

export interface UserState {
  userId: string;
  premium: boolean;
  profile: Profile | null;
  today: string;
  xpTotal: number;
  level: number;
  intoLevel: number;
  needed: number;
  streak: number;
  bestStreak: number;
  freezesLeft: number;
  roundsStarted: number;
  roundsCompleted: number;
  freeLimit: number;
  betaUnlock: boolean;
}

export async function loadState(userId: string): Promise<UserState> {
  const e = await env();
  const { DB } = e;
  const [user, prof, prog] = await Promise.all([
    DB.prepare("SELECT premium FROM users WHERE id = ?").bind(userId).first<{ premium: number }>(),
    DB.prepare("SELECT * FROM profiles WHERE user_id = ?").bind(userId).first<Record<string, unknown>>(),
    DB.prepare("SELECT * FROM progress WHERE user_id = ?").bind(userId).first<{
      xp_total: number;
      streak: number;
      best_streak: number;
      last_goal_date: string | null;
      freezes_left: number;
      freeze_week: string | null;
    }>(),
  ]);

  const profile: Profile | null = prof
    ? {
        goal: prof.goal as GoalId,
        contexts: JSON.parse(String(prof.contexts ?? "[]")),
        self_rating: Number(prof.self_rating),
        pain_points: JSON.parse(String(prof.pain_points ?? "[]")),
        daily_goal: Number(prof.daily_goal),
        timezone: String(prof.timezone),
      }
    : null;

  const tz = profile?.timezone ?? "UTC";
  const today = localDate(tz);
  const usage = await DB.prepare("SELECT rounds_started, rounds_completed FROM daily_usage WHERE user_id = ? AND date = ?")
    .bind(userId, today)
    .first<{ rounds_started: number; rounds_completed: number }>();

  const premium = !!user?.premium;
  const xpTotal = prog?.xp_total ?? 0;
  const lv = levelFromXp(xpTotal);
  // Refill the weekly freeze when a new ISO week starts.
  const week = isoWeek(today);
  const freezesLeft = prog?.freeze_week === week ? prog?.freezes_left ?? 1 : 1;

  return {
    userId,
    premium,
    profile,
    today,
    xpTotal,
    level: lv.level,
    intoLevel: lv.intoLevel,
    needed: lv.needed,
    streak: liveStreak(prog?.streak ?? 0, prog?.last_goal_date ?? null, today, premium, freezesLeft),
    bestStreak: prog?.best_streak ?? 0,
    freezesLeft,
    roundsStarted: usage?.rounds_started ?? 0,
    roundsCompleted: usage?.rounds_completed ?? 0,
    freeLimit: Number(e.FREE_ROUNDS_PER_DAY ?? 3),
    betaUnlock: e.BETA_UNLOCK === "true",
  };
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status });
}

export function errorJson(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}
