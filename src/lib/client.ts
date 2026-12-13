// Browser-side API helpers.
"use client";

import type { Word } from "./metrics";

export async function api<T>(path: string, body?: unknown): Promise<{ ok: boolean; status: number; data: T }> {
  const res = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "same-origin",
  });
  const data = (await res.json().catch(() => ({}))) as T;
  return { ok: res.ok, status: res.status, data };
}

export interface Clip {
  text: string;
  words: Word[];
  durationS: number;
  question?: string;
  label?: string;
}

export async function transcribeBlob(blob: Blob, durationS: number): Promise<Clip> {
  const form = new FormData();
  form.append("file", blob, "audio");
  const res = await fetch("/api/transcribe", { method: "POST", body: form, credentials: "same-origin" });
  const data = (await res.json()) as { text?: string; words?: Word[]; error?: string };
  if (!res.ok) throw new Error(data.error || "Transcription failed");
  return { text: data.text ?? "", words: data.words ?? [], durationS };
}
