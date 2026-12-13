// Delivery metrics computed in code from Whisper word timestamps. No LLM needed.

export interface Word {
  word: string;
  start: number;
  end: number;
}

export interface DeliveryMetrics {
  wordCount: number;
  durationS: number;
  wpm: number;
  fillers: number;
  fillersPerMin: number;
  fillerWords: Record<string, number>;
  longPauses: number;
  hedges: number;
  talkRatio: number; // 0..1
  score: number; // 0..100
}

const FILLERS_SINGLE = new Set(["um", "umm", "uh", "uhh", "er", "erm", "ah", "hmm", "like", "basically", "literally"]);
const FILLERS_DOUBLE = ["you know", "i mean"];
const HEDGES_DOUBLE = ["i think", "kind of", "sort of", "i guess", "i feel"];
const HEDGES_SINGLE = new Set(["maybe", "probably", "perhaps"]);

export const clean = (w: string) => w.toLowerCase().replace(/[^a-z']/g, "");

/** Score 0..100 for a value against a target band, with soft falloff. */
function band(value: number, lo: number, hi: number, falloff: number): number {
  if (value >= lo && value <= hi) return 100;
  const dist = value < lo ? lo - value : value - hi;
  return Math.max(0, Math.round(100 - (dist / falloff) * 100));
}

export function computeMetrics(words: Word[], durationS: number): DeliveryMetrics {
  const toks = words.map((w) => clean(w.word)).filter(Boolean);
  const dur = Math.max(durationS, 1);
  const fillerWords: Record<string, number> = {};
  let fillers = 0;
  let hedges = 0;

  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    const pair = i + 1 < toks.length ? `${t} ${toks[i + 1]}` : "";
    if (FILLERS_SINGLE.has(t)) {
      fillers++;
      fillerWords[t] = (fillerWords[t] ?? 0) + 1;
    }
    if (pair && FILLERS_DOUBLE.includes(pair)) {
      fillers++;
      fillerWords[pair] = (fillerWords[pair] ?? 0) + 1;
    }
    if (HEDGES_SINGLE.has(t)) hedges++;
    if (pair && HEDGES_DOUBLE.includes(pair)) hedges++;
  }

  let longPauses = 0;
  let pauseTotal = 0;
  for (let i = 1; i < words.length; i++) {
    const gap = words[i].start - words[i - 1].end;
    if (gap > 2) {
      longPauses++;
      pauseTotal += gap;
    }
  }

  const spokenSpan = words.length ? words[words.length - 1].end - words[0].start - pauseTotal : 0;
  const talkRatio = Math.max(0, Math.min(1, spokenSpan / dur));
  const minutes = dur / 60;
  const wpm = words.length ? Math.round(toks.length / minutes) : 0;
  const fillersPerMin = +(fillers / minutes).toFixed(1);

  const paceScore = band(wpm, 130, 170, 60);
  const fillerScore = band(fillersPerMin, 0, 3, 6);
  const pauseScore = band(longPauses, 0, 1, 4);
  const hedgeScore = band(hedges, 0, 2, 6);
  const talkScore = band(talkRatio * 100, 80, 100, 50);
  const score = words.length
    ? Math.round(paceScore * 0.25 + fillerScore * 0.3 + pauseScore * 0.15 + hedgeScore * 0.1 + talkScore * 0.2)
    : 0;

  return {
    wordCount: toks.length,
    durationS: +dur.toFixed(1),
    wpm,
    fillers,
    fillersPerMin,
    fillerWords,
    longPauses,
    hedges,
    talkRatio: +talkRatio.toFixed(2),
    score,
  };
}

/** Word Drop: which dropped words were said after they appeared. */
export function wordDropHits(words: Word[], dropped: { word: string; atS: number }[]) {
  return dropped.map((d) => {
    const target = clean(d.word);
    const hit = words.some((w) => w.start >= d.atS - 0.5 && clean(w.word).startsWith(target));
    return { word: d.word, hit };
  });
}
