import { env, getUserId, loadState, json, errorJson } from "@/lib/server";
import { GOALS } from "@/lib/games";

export async function POST(req: Request) {
  const userId = await getUserId();
  const b = (await req.json()) as {
    goal?: string;
    contexts?: string[];
    self_rating?: number;
    pain_points?: string[];
    daily_goal?: number;
    timezone?: string;
  };
  if (!b.goal || !GOALS.some((g) => g.id === b.goal)) return errorJson("Pick a goal");

  const dailyGoal = [1, 3, 5].includes(Number(b.daily_goal)) ? Number(b.daily_goal) : 3;
  const rating = Math.max(1, Math.min(5, Number(b.self_rating) || 3));
  const { DB } = await env();
  await DB.prepare(
    `INSERT INTO profiles (user_id, goal, contexts, self_rating, pain_points, daily_goal, timezone)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET goal = excluded.goal, contexts = excluded.contexts,
       self_rating = excluded.self_rating, pain_points = excluded.pain_points,
       daily_goal = excluded.daily_goal, timezone = excluded.timezone`
  )
    .bind(
      userId,
      b.goal,
      JSON.stringify((b.contexts ?? []).slice(0, 3)),
      rating,
      JSON.stringify((b.pain_points ?? []).slice(0, 3)),
      dailyGoal,
      b.timezone || "UTC"
    )
    .run();

  return json(await loadState(userId));
}
