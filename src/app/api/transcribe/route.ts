import { env, getUserId, json, errorJson } from "@/lib/server";
import { transcribe } from "@/lib/groq";

const MAX_BYTES = 15 * 1024 * 1024;

export async function POST(req: Request) {
  await getUserId();
  const { GROQ_API_KEY } = await env();
  if (!GROQ_API_KEY) return errorJson("GROQ_API_KEY is not set on the server", 500);

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof Blob) || file.size === 0) return errorJson("No audio received");
  if (file.size > MAX_BYTES) return errorJson("Recording too large", 413);

  const type = file.type || "audio/webm";
  const ext = type.includes("mp4") ? "mp4" : type.includes("ogg") ? "ogg" : type.includes("wav") ? "wav" : "webm";

  try {
    // Audio is never stored. Only the text goes back to the client.
    const t = await transcribe(file, GROQ_API_KEY, `audio.${ext}`);
    return json(t);
  } catch (err) {
    console.error(err);
    return errorJson("Could not transcribe that recording. Try again.", 502);
  }
}
