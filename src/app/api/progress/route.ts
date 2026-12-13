import { env, getUserId, loadState, json } from "@/lib/server";

export async function GET() {
  const userId = await getUserId();
  const state = await loadState(userId);
  const { DB } = await env();

  const recent = await DB.prepare(
    `SELECT game, overall, scores_json, created_at FROM rounds
     WHERE user_id = ? AND status = 'done' ORDER BY created_at DESC LIMIT 10`
  )
    .bind(userId)
    .all<{ game: string; overall: number; scores_json: string; created_at: string }>();

  const bests = await DB.prepare(
    `SELECT game, MAX(overall) AS best FROM rounds WHERE user_id = ? AND status = 'done' GROUP BY game`
  )
    .bind(userId)
    .all<{ game: string; best: number }>();

  // Skill radar: average of last 10 rounds.
  const rows = recent.results ?? [];
  const sums = { clarity: 0, structure: 0, persuasion: 0, pace: 0, fillers: 0 };
  for (const r of rows) {
    const s = JSON.parse(r.scores_json || "{}");
    sums.clarity += s.content?.clarity ?? 0;
    sums.structure += s.content?.structure ?? 0;
    sums.persuasion += s.content?.persuasion ?? 0;
    sums.pace += s.paceScore ?? 0;
    sums.fillers += s.fillerScore ?? 0;
  }
  const n = rows.length || 1;
  const skills = Object.fromEntries(Object.entries(sums).map(([k, v]) => [k, Math.round(v / n)]));

  return json({
    ...state,
    recent: rows.map((r) => ({ game: r.game, overall: r.overall, at: r.created_at })),
    bests: Object.fromEntries((bests.results ?? []).map((b) => [b.game, b.best])),
    skills: rows.length ? skills : null,
  });
}
