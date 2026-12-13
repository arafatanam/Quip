// Thin Groq client: speech to text + JSON chat. Runs server-side only.
import type { Word } from "./metrics";

const BASE = "https://api.groq.com/openai/v1";
export const STT_MODEL = "whisper-large-v3-turbo";
export const LLM_MODEL = "llama-3.3-70b-versatile";

// A filler-heavy prompt nudges Whisper to keep disfluencies instead of cleaning them up.
const FILLER_PROMPT = "Umm, so, uh, like, I mean, you know, hmm... I was, uh, basically thinking, like, um, yeah.";

export interface Transcript {
  text: string;
  words: Word[];
  durationS: number;
}

export async function transcribe(audio: Blob, apiKey: string, filename = "audio.webm"): Promise<Transcript> {
  const form = new FormData();
  form.append("file", audio, filename);
  form.append("model", STT_MODEL);
  form.append("language", "en");
  form.append("response_format", "verbose_json");
  form.append("timestamp_granularities[]", "word");
  form.append("timestamp_granularities[]", "segment");
  form.append("prompt", FILLER_PROMPT);
  form.append("temperature", "0");

  const res = await fetch(`${BASE}/audio/transcriptions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });
  if (!res.ok) throw new Error(`Transcription failed (${res.status}): ${await res.text()}`);
  const data = (await res.json()) as {
    text?: string;
    duration?: number;
    words?: { word: string; start: number; end: number }[];
  };
  return {
    text: (data.text ?? "").trim(),
    words: (data.words ?? []).map((w) => ({ word: w.word, start: w.start, end: w.end })),
    durationS: data.duration ?? 0,
  };
}

export async function chatJSON<T>(system: string, user: string, apiKey: string, temperature = 0.4): Promise<T> {
  const res = await fetch(`${BASE}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: LLM_MODEL,
      temperature,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!res.ok) throw new Error(`LLM call failed (${res.status}): ${await res.text()}`);
  const data = (await res.json()) as { choices: { message: { content: string } }[] };
  return JSON.parse(data.choices[0].message.content) as T;
}
