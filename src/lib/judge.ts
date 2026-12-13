// LLM judge: turns transcripts + metrics into scores and coaching feedback.
import { chatJSON } from "./groq";
import type { DeliveryMetrics } from "./metrics";
import type { GameId, GoalId } from "./games";

export interface Segment {
  label: string; // "For", "Against", "Answer 1", "Talk"
  question?: string;
  text: string;
}

export interface Judgement {
  verdict: string;
  content: { clarity: number; structure: number; persuasion: number; game: number };
  strengths: string[];
  fixes: string[];
  rewrite: { original: string; improved: string };
}

const GAME_RULES: Record<GameId, string> = {
  "flip-side":
    "The speaker argued FOR a claim, then a buzzer flipped them to argue AGAINST it. 'game' scores how well they switched sides and how balanced and strong both sides were. 'persuasion' scores argument strength.",
  "word-drop":
    "The speaker talked on a topic while random words dropped in. They had to weave each word in naturally. 'game' scores how natural the word uses were (code already checked which words were said; use the hit list). 'persuasion' scores staying on topic.",
  "off-the-cuff":
    "The speaker got a topic, short prep, then gave a short impromptu talk. Reward the Point, Reason, Example, Point structure. 'game' scores how well they used the time. 'persuasion' scores how convincing and relevant the talk was.",
  "hot-seat":
    "The speaker answered 3 interview-style questions, with follow-ups. Reward direct answers, STAR structure (Situation, Task, Action, Result) for experience questions and concision. 'game' scores how well they handled follow-ups. 'persuasion' scores relevance and confidence.",
};

const SYSTEM = `You are Quip's speaking coach and judge. You are warm, direct and specific.
Score each content dimension 0-100. Be honest: average speakers land 55-70, great ones 85+.
If the transcript is empty or nearly empty, give low scores and say so kindly.
Never invent quotes. The rewrite.original must be a real sentence from the transcript.
Return ONLY JSON with this exact shape:
{"verdict": string (one punchy sentence, max 18 words),
 "content": {"clarity": int, "structure": int, "persuasion": int, "game": int},
 "strengths": [string, string] (each max 20 words, specific),
 "fixes": [string, string] (each max 20 words, actionable),
 "rewrite": {"original": string, "improved": string}}`;

export async function judgeRound(opts: {
  game: GameId;
  goal: GoalId;
  prompt: string;
  segments: Segment[];
  metrics: DeliveryMetrics;
  focus: string[];
  extra?: string;
  apiKey: string;
}): Promise<Judgement> {
  const body = [
    `GAME RULES: ${GAME_RULES[opts.game]}`,
    `SPEAKER GOAL: ${opts.goal}. Focus areas they asked for: ${opts.focus.join(", ") || "none"}.`,
    `PROMPT: ${opts.prompt}`,
    opts.extra ? `EXTRA: ${opts.extra}` : "",
    `DELIVERY METRICS (computed in code, mention them only if useful): ${JSON.stringify({
      wpm: opts.metrics.wpm,
      fillersPerMin: opts.metrics.fillersPerMin,
      longPauses: opts.metrics.longPauses,
      hedges: opts.metrics.hedges,
    })}`,
    "TRANSCRIPT:",
    ...opts.segments.map((s) => `[${s.label}]${s.question ? ` Q: ${s.question}` : ""}\n${s.text || "(silence)"}`),
  ]
    .filter(Boolean)
    .join("\n\n");

  const j = await chatJSON<Judgement>(SYSTEM, body, opts.apiKey, 0.3);
  const clamp = (n: unknown) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));
  return {
    verdict: String(j.verdict ?? "Nice effort. Let's sharpen it."),
    content: {
      clarity: clamp(j.content?.clarity),
      structure: clamp(j.content?.structure),
      persuasion: clamp(j.content?.persuasion),
      game: clamp(j.content?.game),
    },
    strengths: (j.strengths ?? []).slice(0, 2).map(String),
    fixes: (j.fixes ?? []).slice(0, 2).map(String),
    rewrite: { original: String(j.rewrite?.original ?? ""), improved: String(j.rewrite?.improved ?? "") },
  };
}

/** Hot Seat: generate a follow-up question from the answers so far. */
export async function nextHotSeatQuestion(goal: GoalId, qa: { question: string; answer: string }[], apiKey: string) {
  const sys = `You are a sharp but fair interviewer for a speaking practice app. The speaker's goal: ${goal}.
Ask ONE follow-up question that digs into something specific they said, or a gap in their answer.
Max 25 words. Return JSON: {"question": string}`;
  const user = qa.map((x, i) => `Q${i + 1}: ${x.question}\nA${i + 1}: ${x.answer || "(no answer)"}`).join("\n\n");
  const r = await chatJSON<{ question: string }>(sys, user, apiKey, 0.7);
  return String(r.question ?? "Can you give me a specific example of that?");
}
