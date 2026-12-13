import { env, getUserId, loadState, json, errorJson } from "@/lib/server";
import { computeMetrics, wordDropHits, type Word } from "@/lib/metrics";
import { judgeRound, type Segment } from "@/lib/judge";
import { isGameId } from "@/lib/games";
import { levelFromXp, nextStreak, xpForRound, isoWeek } from "@/lib/progression";

interface ClipIn {
  label?: string;
  question?: string;
  text: string;
  words: Word[];
  durationS: number;
}

interface Body {
  roundId: string;
  clips: ClipIn[];
  flipAtS?: number; // Flip Side: seconds into the clip when the buzzer flipped sides
  drops?: { word: string; atS: number }[]; // Word Drop: when each word appeared
}

export async function POST(req: Request) {
  const userId = await getUserId();
  const b = (await req.json()) as Body;
  if (!b.roundId || !Array.isArray(b.clips) || b.clips.length === 0) return errorJson("Missing round data");

  const e = await env();
  const { DB } = e;
  const round = await DB.prepare("SELECT * FROM rounds WHERE id = ? AND user_id = ?")
    .bind(b.roundId, userId)
    .first<{ game: string; prompt: string; status: string }>();
  if (!round) return errorJson("Round not found", 404);
  if (round.status === "done") return errorJson("Round already scored", 409);
  if (!isGameId(round.game)) return errorJson("Unknown game");

  const state = await loadState(userId);
  const profile = state.profile;
  if (!profile) return errorJson("Finish onboarding first", 409);
  const promptData = JSON.parse(round.prompt) as { prompt: string; words?: string[] };

  // Merge clips into one timeline for delivery metrics.
  const allWords: Word[] = [];
  let offset = 0;
  for (const c of b.clips) {
    for (const w of c.words ?? []) allWords.push({ word: w.word, start: w.start + offset, end: w.end + offset });
    offset += Math.max(0, Number(c.durationS) || 0);
  }
  const metrics = computeMetrics(allWords, offset);

  // Build judge segments per game.
  let segments: Segment[];
  let extra = "";
  let hits: { word: string; hit: boolean }[] | undefined;

  if (round.game === "flip-side") {
    const words = b.clips[0].words ?? [];
    const flip = Number(b.flipAtS) || 0;
    const join = (ws: Word[]) => ws.map((w) => w.word).join(" ").replace(/\s+/g, " ").trim();
    segments = [
      { label: "For", text: join(words.filter((w) => w.start < flip)) },
      { label: "Against", text: join(words.filter((w) => w.start >= flip)) },
    ];
  } else if (round.game === "word-drop") {
    hits = wordDropHits(b.clips[0].words ?? [], (b.drops ?? []).slice(0, 20));
    segments = [{ label: "Talk", text: b.clips[0].text }];
    extra = `Topic: ${promptData.prompt}. Word hits: ${hits.map((h) => `${h.word}=${h.hit ? "said" : "missed"}`).join(", ")}.`;
  } else if (round.game === "hot-seat") {
    segments = b.clips.slice(0, 3).map((c, i) => ({ label: `Answer ${i + 1}`, question: c.question, text: c.text }));
  } else {
    segments = [{ label: "Talk", text: b.clips[0].text }];
  }

  let judgement;
  try {
    judgement = await judgeRound({
      game: round.game,
      goal: profile.goal,
      prompt: promptData.prompt,
      segments,
      metrics,
      focus: profile.pain_points,
      extra,
      apiKey: e.GROQ_API_KEY,
    });
  } catch (err) {
    console.error(err);
    return errorJson("The judge is busy. Try submitting again.", 502);
  }

  const c = judgement.content;
  const contentAvg = (c.clarity + c.structure + c.persuasion + c.game) / 4;
  const overall = metrics.wordCount < 5 ? Math.min(20, Math.round(contentAvg * 0.2)) : Math.round(contentAvg * 0.6 + metrics.score * 0.4);

  // Personal best + XP.
  const best = await DB.prepare("SELECT MAX(overall) AS best FROM rounds WHERE user_id = ? AND game = ? AND status = 'done'")
    .bind(userId, round.game)
    .first<{ best: number | null }>();
  const personalBest = best?.best != null && overall > best.best;
  const xp = xpForRound(overall, personalBest);
  const before = levelFromXp(state.xpTotal);
  const after = levelFromXp(state.xpTotal + xp);

  // Daily goal + streak.
  const completed = state.roundsCompleted + 1;
  const goalMetNow = completed === profile.daily_goal;
  const prog = await DB.prepare("SELECT streak, best_streak, last_goal_date FROM progress WHERE user_id = ?")
    .bind(userId)
    .first<{ streak: number; best_streak: number; last_goal_date: string | null }>();
  let streak = state.streak;
  let bestStreak = prog?.best_streak ?? 0;
  let freezesLeft = state.freezesLeft;
  let lastGoalDate = prog?.last_goal_date ?? null;
  if (goalMetNow) {
    const s = nextStreak({
      streak: prog?.streak ?? 0,
      lastGoalDate,
      today: state.today,
      premium: state.premium,
      freezesLeft,
    });
    streak = s.streak;
    if (s.usedFreeze) freezesLeft -= 1;
    bestStreak = Math.max(bestStreak, streak);
    lastGoalDate = state.today;
  }

  const transcript = segments.map((s) => `[${s.label}] ${s.question ? `Q: ${s.question} ` : ""}${s.text}`).join("\n");
  const scores = {
    content: c,
    delivery: metrics.score,
    paceScore: Math.max(0, 100 - Math.abs(metrics.wpm - 150)),
    fillerScore: Math.max(0, 100 - metrics.fillersPerMin * 15),
    judgement,
    hits,
  };

  await DB.batch([
    DB.prepare(
      `UPDATE rounds SET transcript = ?, duration_s = ?, metrics_json = ?, scores_json = ?, overall = ?, xp = ?, status = 'done'
       WHERE id = ?`
    ).bind(transcript, metrics.durationS, JSON.stringify(metrics), JSON.stringify(scores), overall, xp, b.roundId),
    DB.prepare(
      `UPDATE progress SET xp_total = xp_total + ?, level = ?, streak = ?, best_streak = ?, last_goal_date = ?,
       freezes_left = ?, freeze_week = ? WHERE user_id = ?`
    ).bind(xp, after.level, streak, bestStreak, lastGoalDate, freezesLeft, isoWeek(state.today), userId),
    DB.prepare(
      `INSERT INTO daily_usage (user_id, date, rounds_completed) VALUES (?, ?, 1)
       ON CONFLICT(user_id, date) DO UPDATE SET rounds_completed = rounds_completed + 1`
    ).bind(userId, state.today),
  ]);

  return json({
    overall,
    content: c,
    metrics,
    judgement,
    hits,
    segments,
    xp,
    personalBest,
    levelUp: after.level > before.level,
    level: after.level,
    intoLevel: after.intoLevel,
    needed: after.needed,
    streak,
    goalMet: goalMetNow,
    roundsCompleted: completed,
    dailyGoal: profile.daily_goal,
    premium: state.premium,
  });
}
