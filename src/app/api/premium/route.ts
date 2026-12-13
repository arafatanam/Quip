import { env, getUserId, loadState, json, errorJson } from "@/lib/server";

// Beta only: unlocks Premium for free. Replace with Stripe Checkout later.
export async function POST() {
  const userId = await getUserId();
  const e = await env();
  if (e.BETA_UNLOCK !== "true") return errorJson("Payments are not live yet", 403);
  await e.DB.prepare("UPDATE users SET premium = 1 WHERE id = ?").bind(userId).run();
  return json(await loadState(userId));
}
