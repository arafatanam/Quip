import { env, getUserId, loadState, json, errorJson } from "@/lib/server";
import { buildPrompt, isGameId, tierFor, timingFor } from "@/lib/games";

export async function POST(req: Request) {
  const userId = await getUserId();
  const { game, first } = (await req.json()) as { game?: string; first?: boolean };
  if (!game || !isGameId(game)) return errorJson("Unknown game");

  const state = await loadState(userId);
  if (!state.profile) return errorJson("Finish onboarding first", 409);

  const { DB } = await env();
  const anyDone = await DB.prepare("SELECT 1 FROM rounds WHERE user_id = ? LIMIT 1").bind(userId).first();
  const isFirstEver = first && !anyDone;

  if (!state.premium && !isFirstEver && state.roundsCompleted >= state.freeLimit) {
    return json({ error: "limit", message: "You used today's free rounds." }, 402);
  }

  const tier = tierFor(state.level, state.premium);
  const timing = timingFor(game, tier);
  const p = buildPrompt(game, state.profile.goal, tier);
  const roundId = crypto.randomUUID();

  await DB.batch([
    DB.prepare(
      `INSERT INTO daily_usage (user_id, date, rounds_started) VALUES (?, ?, 1)
       ON CONFLICT(user_id, date) DO UPDATE SET rounds_started = rounds_started + 1`
    ).bind(userId, state.today),
    DB.prepare("INSERT INTO rounds (id, user_id, game, prompt) VALUES (?, ?, ?, ?)").bind(
      roundId,
      userId,
      game,
      JSON.stringify(p)
    ),
  ]);

  return json({ roundId, game, tier, timing, prompt: p.prompt, words: p.words ?? [] });
}
