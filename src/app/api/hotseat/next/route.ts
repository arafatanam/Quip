import { env, getUserId, loadState, json, errorJson } from "@/lib/server";
import { nextHotSeatQuestion } from "@/lib/judge";

export async function POST(req: Request) {
  const userId = await getUserId();
  const state = await loadState(userId);
  const { GROQ_API_KEY } = await env();
  const { qa } = (await req.json()) as { qa?: { question: string; answer: string }[] };
  if (!qa?.length) return errorJson("Missing answers");
  try {
    const question = await nextHotSeatQuestion(state.profile?.goal ?? "interviews", qa.slice(0, 3), GROQ_API_KEY);
    return json({ question });
  } catch (err) {
    console.error(err);
    return json({ question: "Can you give me a specific example of that?" });
  }
}
