// Game definitions, difficulty tiers and starter prompt banks.

export type GameId = "flip-side" | "word-drop" | "off-the-cuff" | "hot-seat";
export type GoalId = "interviews" | "meetings" | "presentations" | "debate" | "social" | "school";

export const GAME_IDS: GameId[] = ["flip-side", "word-drop", "off-the-cuff", "hot-seat"];

export const GOALS: { id: GoalId; label: string; emoji: string }[] = [
  { id: "interviews", label: "Job interviews", emoji: "💼" },
  { id: "meetings", label: "Work meetings", emoji: "🗣️" },
  { id: "presentations", label: "Presentations", emoji: "🎤" },
  { id: "debate", label: "Debate and arguing a point", emoji: "⚖️" },
  { id: "social", label: "Social confidence", emoji: "🎉" },
  { id: "school", label: "School or class", emoji: "🎓" },
];

export const CONTEXTS = ["Student", "Job seeker", "Manager", "Founder", "Sales", "Teacher", "Creator"];
export const PAIN_POINTS = [
  "Filler words",
  "Rambling",
  "Going blank",
  "Speaking too fast",
  "Nerves",
  "Weak arguments",
];

export interface GameMeta {
  id: GameId;
  name: string;
  tagline: string;
  color: string; // CSS var name from globals.css
  emoji: string;
}

export const GAMES: Record<GameId, GameMeta> = {
  "flip-side": {
    id: "flip-side",
    name: "Flip Side",
    tagline: "Argue for it. Buzzer. Argue against it.",
    color: "var(--color-coral)",
    emoji: "🔄",
  },
  "word-drop": {
    id: "word-drop",
    name: "Word Drop",
    tagline: "Keep talking. Catch every word that drops in.",
    color: "var(--color-violet)",
    emoji: "🎯",
  },
  "off-the-cuff": {
    id: "off-the-cuff",
    name: "Off the Cuff",
    tagline: "One topic. Short prep. Make your point.",
    color: "var(--color-sun)",
    emoji: "⚡",
  },
  "hot-seat": {
    id: "hot-seat",
    name: "Hot Seat",
    tagline: "Three questions. The follow-ups get sharper.",
    color: "var(--color-teal)",
    emoji: "🔥",
  },
};

/** Difficulty tier from level. Free users stay on tier 0. */
export function tierFor(level: number, premium: boolean): number {
  if (!premium) return 0;
  if (level >= 20) return 3;
  if (level >= 10) return 2;
  if (level >= 5) return 1;
  return 0;
}

export interface Timing {
  prepS: number;
  talkS: number; // per side (flip), per answer (hot seat), whole round otherwise
  wordIntervalS?: number;
  questions?: number;
}

export function timingFor(game: GameId, tier: number): Timing {
  const t = Math.max(0, Math.min(3, tier));
  switch (game) {
    case "flip-side":
      return { prepS: [10, 8, 5, 3][t], talkS: [30, 40, 45, 60][t] };
    case "word-drop":
      return { prepS: 5, talkS: [60, 75, 90, 90][t], wordIntervalS: [12, 10, 8, 6][t] };
    case "off-the-cuff":
      return { prepS: [15, 10, 5, 3][t], talkS: [60, 75, 90, 120][t] };
    case "hot-seat":
      return { prepS: 5, talkS: [45, 60, 75, 90][t], questions: 3 };
  }
}

// ---------- Prompt banks (starter set; extend freely) ----------

const FLIP_CLAIMS_LIGHT = [
  "Pineapple belongs on pizza.",
  "Cats make better roommates than people.",
  "Breakfast is the most overrated meal of the day.",
  "Every city should ban cars on Sundays.",
  "Socks with sandals deserve a comeback.",
  "Homework should be illegal.",
  "Cereal is a soup.",
  "Phones should have a 2-hour daily limit built in.",
  "Rainy days beat sunny days.",
  "Everyone should learn to juggle.",
  "Movies were better before streaming.",
  "Group projects do more harm than good.",
  "A hot dog is a sandwich.",
  "Elevators should play heavy metal.",
  "The weekend should be three days long.",
];

const FLIP_CLAIMS_SERIOUS = [
  "Remote work makes teams stronger.",
  "Universities should be free for everyone.",
  "Social media does more harm than good to teenagers.",
  "AI will create more jobs than it removes.",
  "Cities should replace parking lots with parks.",
  "Voting should be mandatory.",
  "Exams are a poor measure of learning.",
  "Companies should publish every salary.",
  "Space exploration is worth the cost.",
  "Tipping culture should end.",
];

const DROP_TOPICS = [
  "Your ideal weekend",
  "The best trip you ever took",
  "A skill everyone should learn",
  "Your favorite meal and why",
  "How you would spend a million dollars",
  "The future of schools",
  "Why mornings matter",
  "A person who inspired you",
  "Life in the year 2050",
  "The perfect city",
];

const DROP_WORDS_EASY = [
  "banana", "rocket", "umbrella", "volcano", "guitar", "pirate", "library", "pizza", "dragon",
  "bicycle", "ocean", "robot", "castle", "garden", "jacket", "thunder", "penguin", "mirror",
  "candle", "ladder", "compass", "museum", "tornado", "cactus", "trumpet", "popcorn",
];

const DROP_WORDS_HARD = [
  "paradox", "algorithm", "nostalgia", "momentum", "skeptical", "blueprint", "catalyst",
  "symphony", "loophole", "gravity", "renaissance", "bureaucracy", "ambiguity", "metaphor",
  "resilience", "inflation", "spectrum", "threshold", "dilemma", "ecosystem",
];

const CUFF_TOPICS: Record<GoalId, string[]> = {
  interviews: [
    "Tell me about a time you solved a hard problem.",
    "What makes a great teammate?",
    "Describe a mistake you learned from.",
    "Where do you see yourself in five years?",
    "Why should someone hire you?",
    "Explain your dream job in one minute.",
  ],
  meetings: [
    "Pitch one change that would make meetings shorter.",
    "Give a quick status update on a project you care about.",
    "Convince your team to try a new tool.",
    "Explain a decision you disagree with, politely.",
    "Summarize the last week of your work.",
    "Propose a team goal for next quarter.",
  ],
  presentations: [
    "Explain how the internet works to a 10-year-old.",
    "Present your favorite invention.",
    "Teach the audience one useful life hack.",
    "Introduce a book everyone should read.",
    "Present the case for learning a new language.",
    "Explain a trend you have noticed lately.",
  ],
  debate: [
    "Should school start later in the day?",
    "Is it better to be a specialist or a generalist?",
    "Should robots pay taxes?",
    "Are video games a sport?",
    "Should cities be car-free?",
    "Is failure necessary for success?",
  ],
  social: [
    "Introduce yourself to a room of strangers.",
    "Tell a funny story from your childhood.",
    "Recommend a place everyone should visit.",
    "Give a toast at a friend's birthday.",
    "Talk about a hobby you love.",
    "Describe your perfect day.",
  ],
  school: [
    "Explain a topic you studied this year.",
    "Argue for a change in your school.",
    "Describe a historical figure you admire.",
    "Explain why science matters.",
    "Talk about your favorite subject.",
    "Give advice to a new student.",
  ],
};

const HOT_SEAT_OPENERS: Record<GoalId, string[]> = {
  interviews: [
    "Walk me through your background in under a minute.",
    "Why do you want this role?",
    "Tell me about a time you handled conflict at work.",
    "What is your biggest strength, with an example?",
    "Describe a project you are proud of.",
  ],
  meetings: [
    "What is the most important thing your team should focus on this month?",
    "A deadline just moved up by a week. What do you do?",
    "Your manager asks why a project is behind. Explain.",
    "What would you cut from your team's workload and why?",
    "Pitch your idea for improving the team process.",
  ],
  presentations: [
    "What is the one thing your audience should remember from your talk?",
    "Someone in the audience says your idea is too expensive. Respond.",
    "How would you explain your work to a stranger?",
    "What problem does your project solve?",
    "Why should the audience care about this topic?",
  ],
  debate: [
    "What is a belief you hold that most people disagree with?",
    "Defend the idea that cities should be car-free.",
    "Should social media have age limits?",
    "Is technology making us smarter or lazier?",
    "Should schools teach money skills?",
  ],
  social: [
    "So, what do you do for fun?",
    "What is the best thing that happened to you this year?",
    "If you could live anywhere, where would it be?",
    "What is a hobby you want to pick up?",
    "Tell me about someone who shaped who you are.",
  ],
  school: [
    "What did you learn this term that surprised you?",
    "Why did you choose your field of study?",
    "Describe a group project and your role in it.",
    "What would you change about how your subject is taught?",
    "What are your plans after graduation?",
  ],
};

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickMany<T>(arr: T[], n: number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}

export interface RoundPrompt {
  prompt: string; // main claim / topic / first question
  words?: string[]; // Word Drop only
}

export function buildPrompt(game: GameId, goal: GoalId, tier: number): RoundPrompt {
  const timing = timingFor(game, tier);
  switch (game) {
    case "flip-side":
      return { prompt: pick(tier >= 2 ? FLIP_CLAIMS_SERIOUS : tier === 1 ? [...FLIP_CLAIMS_LIGHT, ...FLIP_CLAIMS_SERIOUS] : FLIP_CLAIMS_LIGHT) };
    case "word-drop": {
      const count = Math.floor(timing.talkS / (timing.wordIntervalS ?? 12));
      const bank = tier >= 2 ? DROP_WORDS_HARD : tier === 1 ? [...DROP_WORDS_EASY, ...DROP_WORDS_HARD] : DROP_WORDS_EASY;
      return { prompt: pick(DROP_TOPICS), words: pickMany(bank, count) };
    }
    case "off-the-cuff":
      return { prompt: pick(CUFF_TOPICS[goal] ?? CUFF_TOPICS.presentations) };
    case "hot-seat":
      return { prompt: pick(HOT_SEAT_OPENERS[goal] ?? HOT_SEAT_OPENERS.interviews) };
  }
}

export function isGameId(v: string): v is GameId {
  return (GAME_IDS as string[]).includes(v);
}
